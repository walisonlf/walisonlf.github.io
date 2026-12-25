import { resolveOwnerPrincipal } from './auth.mjs';
import { planAuthorizedApprovalTransition } from './approval.mjs';
import { createD1AuditRecord } from './d1-queue-storage.mjs';

const TASK_SELECT_SQL = `
  SELECT
    task_id AS taskId,
    action,
    risk,
    state,
    requires_approval AS requiresApproval,
    approval_status AS approvalStatus,
    expires_at AS expiresAt,
    json_array_length(evidence_json) AS evidenceCount
  FROM wlf_ai_tasks
  WHERE task_id = ?
  LIMIT 1
`;

const APPROVAL_INSERT_SQL = `
  INSERT INTO wlf_ai_approvals (
    approval_id, task_id, decision, actor, reason_code, occurred_at
  )
  SELECT ?, task_id, ?, ?, ?, ?
  FROM wlf_ai_tasks
  WHERE task_id = ?
    AND state = 'WAITING_APPROVAL'
    AND approval_status = 'pending'
    AND requires_approval = 1
    AND expires_at > ?
  ON CONFLICT(task_id) DO NOTHING
`;

const AUDIT_INSERT_IF_PENDING_SQL = `
  INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision,
    reason_code, occurred_at, previous_hash, record_hash
  )
  SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
  WHERE EXISTS (
    SELECT 1 FROM wlf_ai_approvals
    WHERE approval_id = ? AND task_id = ? AND decision = ? AND actor = 'owner'
  )
  AND EXISTS (
    SELECT 1 FROM wlf_ai_tasks
    WHERE task_id = ?
      AND state = 'WAITING_APPROVAL'
      AND approval_status = 'pending'
      AND requires_approval = 1
      AND expires_at > ?
  )
`;

const TASK_UPDATE_SQL = `
  UPDATE wlf_ai_tasks
  SET state = ?, approval_status = ?
  WHERE task_id = ?
    AND state = 'WAITING_APPROVAL'
    AND approval_status = 'pending'
    AND requires_approval = 1
    AND expires_at > ?
    AND EXISTS (
      SELECT 1 FROM wlf_ai_approvals
      WHERE approval_id = ? AND task_id = ? AND decision = ? AND actor = 'owner'
    )
    AND EXISTS (
      SELECT 1 FROM wlf_ai_audit_events
      WHERE task_id = ? AND event = ? AND actor = ?
        AND decision = ? AND reason_code = ? AND occurred_at = ?
    )
`;

const AUDIT_HEAD_SELECT_SQL = `
  SELECT head_hash, version
  FROM wlf_ai_audit_chain_head
  WHERE singleton = 1
  LIMIT 1
`;

const APPROVAL_CONFIRM_SQL = `
  SELECT approval_id AS approvalId, decision, actor
  FROM wlf_ai_approvals
  WHERE task_id = ? AND approval_id = ?
  LIMIT 1
`;

const AUDIT_CONFIRM_SQL = `
  SELECT event_id AS eventId, event, decision, record_hash AS recordHash
  FROM wlf_ai_audit_events
  WHERE event_id = ? AND task_id = ?
  LIMIT 1
`;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function blocked(reason) {
  return Object.freeze({ state: 'BLOCKED', reason, executionStarted: false });
}

/**
 * D1 approval adapter. The Access identity is verified before task lookup.
 * The approval row, conditional task transition and hash-linked audit event
 * are committed in one D1 batch. No task executor is invoked.
 *
 * @param {object} db Cloudflare D1Database binding.
 * @param {{maxAuditRetries?: number, cryptoApi?: Crypto}} [options]
 */
export function createD1ApprovalStorage(db, {
  maxAuditRetries = 3,
  cryptoApi = globalThis.crypto,
} = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
  if (!Number.isSafeInteger(maxAuditRetries) || maxAuditRetries < 1 || maxAuditRetries > 5) {
    throw new TypeError('invalid_audit_retry_limit');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  async function readAuditHead() {
    const head = await db.prepare(AUDIT_HEAD_SELECT_SQL).first();
    if (!isRecord(head) || !Number.isSafeInteger(Number(head.version))) {
      throw new Error('wlf_queue_schema_not_initialized');
    }
    const headHash = head.head_hash ?? null;
    if (headHash !== null && !HASH_PATTERN.test(String(headHash))) {
      throw new Error('wlf_audit_head_invalid');
    }
    return { version: Number(head.version), headHash };
  }

  return Object.freeze({
    /**
     * @param {{taskId: string, decision: 'approve' | 'reject'}} input
     * @param {{getIdentity?: () => Promise<{email?: string}>} | undefined} access Must be ctx.access.
     * @param {{ownerEmail?: string, now?: number | Date}} [context]
     */
    async decideTask(input, access, { ownerEmail, now = Date.now() } = {}) {
      if (!isRecord(input)
        || Object.keys(input).some((key) => !['taskId', 'decision'].includes(key))
        || !UUID_PATTERN.test(String(input.taskId ?? ''))
        || (input.decision !== 'approve' && input.decision !== 'reject')) {
        return blocked('invalid_approval_request');
      }

      const principal = await resolveOwnerPrincipal(access, ownerEmail);
      if (!principal) return blocked('approval_must_come_from_human_owner');

      const timestamp = now instanceof Date ? now.getTime() : Number(now);
      if (!Number.isFinite(timestamp) || !Number.isFinite(new Date(timestamp).getTime())) {
        return blocked('invalid_approval_clock');
      }
      const occurredAt = new Date(timestamp).toISOString();

      let row;
      try {
        row = await db.prepare(TASK_SELECT_SQL).bind(input.taskId).first();
      } catch {
        return blocked('approval_storage_unavailable');
      }
      if (!isRecord(row)) return blocked('approval_task_not_found');

      const task = {
        taskId: row.taskId,
        action: row.action,
        risk: row.risk,
        state: row.state,
        requiresApproval: row.requiresApproval === true || row.requiresApproval === 1,
        approvalStatus: row.approvalStatus,
        expiresAt: row.expiresAt,
        evidenceCount: Number(row.evidenceCount),
      };
      const plan = planAuthorizedApprovalTransition(
        { task, decision: input.decision },
        principal,
        { now: timestamp },
      );
      if (!isRecord(plan) || !isRecord(plan.audit)) return plan;

      for (let attempt = 0; attempt < maxAuditRetries; attempt += 1) {
        let auditSnapshot;
        try {
          auditSnapshot = await readAuditHead();
          const approvalId = cryptoApi.randomUUID();
          const auditRecord = await createD1AuditRecord(
            plan.audit,
            auditSnapshot.headHash,
            cryptoApi,
          );
          // Append the immutable approval event before changing task state.
          // Migration 0004 requires the matching event to exist for every transition.
          const statements = [
            db.prepare(APPROVAL_INSERT_SQL).bind(
              approvalId,
              plan.audit.decision,
              plan.audit.actor,
              plan.audit.reasonCode,
              occurredAt,
              task.taskId,
              occurredAt,
            ),
            db.prepare(AUDIT_INSERT_IF_PENDING_SQL).bind(
              auditRecord.eventId,
              auditRecord.protocol,
              auditRecord.taskId,
              auditRecord.event,
              auditRecord.actor,
              auditRecord.decision,
              auditRecord.reasonCode,
              auditRecord.occurredAt,
              auditRecord.previousHash,
              auditRecord.recordHash,
              approvalId,
              task.taskId,
              plan.audit.decision,
              task.taskId,
              occurredAt,
            ),
            db.prepare(TASK_UPDATE_SQL).bind(
              plan.state,
              plan.approvalStatus,
              task.taskId,
              occurredAt,
              approvalId,
              task.taskId,
              plan.audit.decision,
              task.taskId,
              plan.audit.event,
              plan.audit.actor,
              plan.audit.decision,
              plan.audit.reasonCode,
              occurredAt,
            ),
          ];

          const results = await db.batch(statements);
          if (!Array.isArray(results) || results.length !== statements.length
            || results.some((result) => !isRecord(result) || result.success !== true)) {
            throw new Error('d1_approval_batch_not_successful');
          }

          const [persistedTask, persistedApproval, persistedAudit] = await Promise.all([
            db.prepare(TASK_SELECT_SQL).bind(task.taskId).first(),
            db.prepare(APPROVAL_CONFIRM_SQL).bind(task.taskId, approvalId).first(),
            db.prepare(AUDIT_CONFIRM_SQL).bind(auditRecord.eventId, task.taskId).first(),
          ]);

          const applied = isRecord(persistedTask)
            && persistedTask.state === plan.state
            && persistedTask.approvalStatus === plan.approvalStatus
            && isRecord(persistedApproval)
            && persistedApproval.approvalId === approvalId
            && persistedApproval.decision === plan.audit.decision
            && persistedApproval.actor === 'owner'
            && isRecord(persistedAudit)
            && persistedAudit.eventId === auditRecord.eventId
            && persistedAudit.event === plan.audit.event
            && persistedAudit.decision === plan.audit.decision
            && persistedAudit.recordHash === auditRecord.recordHash;

          if (applied) {
            return Object.freeze({
              state: plan.state,
              approvalStatus: plan.approvalStatus,
              taskId: task.taskId,
              auditHash: auditRecord.recordHash,
              executionStarted: false,
            });
          }

          return Object.freeze({
            state: 'NOT_APPLIED',
            reason: 'approval_no_longer_pending_or_already_decided',
            executionStarted: false,
          });
        } catch {
          if (auditSnapshot) {
            try {
              const currentHead = await readAuditHead();
              if (currentHead.version !== auditSnapshot.version
                || currentHead.headHash !== auditSnapshot.headHash) {
                continue;
              }
            } catch {
              return blocked('approval_storage_unavailable');
            }
          }
          return blocked('approval_transaction_failed');
        }
      }

      return blocked('approval_audit_retry_exhausted');
    },
  });
}
