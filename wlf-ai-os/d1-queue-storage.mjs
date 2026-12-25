const TASK_SELECT_SQL = \`
  SELECT task_id
  FROM wlf_ai_tasks
  WHERE idempotency_key = ?
  LIMIT 1
\`;

const AUDIT_HEAD_SELECT_SQL = \`
  SELECT head_hash, version
  FROM wlf_ai_audit_chain_head
  WHERE singleton = 1
  LIMIT 1
\`;

const TASK_INSERT_SQL = \`
  INSERT INTO wlf_ai_tasks (
    task_id, action, agent, risk, state, requires_approval,
    approval_status, idempotency_key, payload_ref, evidence_json,
    created_at, expires_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
\`;

const AUDIT_INSERT_SQL = \`
  INSERT INTO wlf_ai_audit_events (
    event_id, protocol, task_id, event, actor, decision,
    reason_code, occurred_at, previous_hash, record_hash
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
\`;

const AUDIT_PROTOCOL = 'WLF-AUDIT/1.0';
const AUDIT_EVENTS = new Set([
  'TASK.PLANNED', 'TASK.BLOCKED', 'TASK.DUPLICATE', 'APPROVAL.REQUESTED',
  'APPROVAL.GRANTED', 'APPROVAL.REJECTED', 'EXECUTION.STARTED',
  'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED', 'AUDIT.ALERT',
]);
const AUDIT_ACTORS = new Set([
  'central', 'fiscal', 'radar', 'sales', 'service', 'marketing',
  'product', 'finance', 'audit', 'owner', 'system',
]);
const AUDIT_DECISIONS = new Set([
  'READY', 'BLOCK', 'DUPLICATE', 'WAITING_APPROVAL', 'APPROVED',
  'REJECTED', 'STARTED', 'SUCCEEDED', 'FAILED', 'ALERT',
]);
const AUDIT_REASONS = new Set([
  'within_autonomy_policy', 'human_approval_required',
  'unknown_action_fail_closed', 'risk_cannot_be_downgraded',
  'insufficient_evidence', 'approval_must_come_from_human_owner',
  'invalid_task_envelope', 'idempotency_key_already_seen',
  'unexpected_task_field', 'invalid_task_input', 'unknown_action_or_route',
  'invalid_clock', 'invalid_evidence_list', 'invalid_idempotency_ledger',
  'approval_granted', 'approval_rejected', 'execution_started',
  'execution_succeeded', 'execution_failed', 'manual_audit_alert',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidDateTime(value) {
  return typeof value === 'string'
    && DATE_PATTERN.test(value)
    && Number.isFinite(Date.parse(value));
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function createD1AuditRecord(input, previousHash, cryptoApi) {
  const allowedKeys = new Set([
    'taskId', 'event', 'actor', 'decision', 'reasonCode', 'occurredAt',
  ]);
  if (!isRecord(input) || Object.keys(input).some((key) => !allowedKeys.has(key))) {
    throw new TypeError('invalid_d1_audit_input');
  }

  const record = {
    protocol: AUDIT_PROTOCOL,
    eventId: cryptoApi.randomUUID(),
    taskId: input.taskId,
    event: input.event,
    actor: input.actor,
    decision: input.decision,
    reasonCode: input.reasonCode,
    occurredAt: input.occurredAt,
    previousHash,
  };

  const eventDecisions = {
    'TASK.PLANNED': 'READY',
    'TASK.BLOCKED': 'BLOCK',
    'TASK.DUPLICATE': 'DUPLICATE',
    'APPROVAL.REQUESTED': 'WAITING_APPROVAL',
    'APPROVAL.GRANTED': 'APPROVED',
    'APPROVAL.REJECTED': 'REJECTED',
    'EXECUTION.STARTED': 'STARTED',
    'EXECUTION.SUCCEEDED': 'SUCCEEDED',
    'EXECUTION.FAILED': 'FAILED',
    'AUDIT.ALERT': 'ALERT',
  };

  if (!UUID_PATTERN.test(String(record.eventId))
    || !UUID_PATTERN.test(String(record.taskId))
    || !AUDIT_EVENTS.has(record.event)
    || !AUDIT_ACTORS.has(record.actor)
    || !AUDIT_DECISIONS.has(record.decision)
    || eventDecisions[record.event] !== record.decision
    || !AUDIT_REASONS.has(record.reasonCode)
    || !isValidDateTime(record.occurredAt)
    || (previousHash !== null && !HASH_PATTERN.test(String(previousHash)))) {
    throw new TypeError('invalid_d1_audit_record');
  }

  const digestInput = {
    protocol: record.protocol,
    eventId: record.eventId,
    taskId: record.taskId,
    event: record.event,
    actor: record.actor,
    decision: record.decision,
    reasonCode: record.reasonCode,
    occurredAt: record.occurredAt,
    previousHash: record.previousHash,
  };
  const digest = await cryptoApi.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(digestInput)),
  );

  return Object.freeze({ ...record, recordHash: toHex(digest) });
}

/**
 * Creates a Cloudflare D1 storage adapter for enqueueTask().
 *
 * All writes are buffered and committed in one D1 batch. A SQLite trigger
 * validates the audit-chain predecessor during that batch. If another writer
 * advanced the chain after the adapter read its head, D1 rolls back the task
 * and audit insert; the adapter reloads the head and retries.
 *
 * This adapter stores only task metadata and opaque payload references.
 * It does not expose endpoints, authenticate users or execute tasks.
 *
 * @param {object} db Cloudflare D1Database binding.
 * @param {{maxAuditRetries?: number, cryptoApi?: Crypto}} [options]
 */
export function createD1QueueStorage(db, {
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

  async function findTask(idempotencyKey) {
    return db.prepare(TASK_SELECT_SQL).bind(idempotencyKey).first();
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
    async transaction(callback) {
      if (typeof callback !== 'function') throw new TypeError('invalid_d1_transaction_callback');

      for (let attempt = 0; attempt < maxAuditRetries; attempt += 1) {
        let pendingTask = null;
        let auditSnapshot = null;
        let auditRecord = null;

        const tx = {
          async insertTaskIfAbsent(task) {
            if (pendingTask !== null) throw new Error('d1_adapter_supports_one_task_per_transaction');
            if (!isRecord(task) || typeof task.idempotencyKey !== 'string') {
              throw new TypeError('invalid_d1_task_record');
            }
            const existing = await findTask(task.idempotencyKey);
            if (existing) return false;
            pendingTask = task;
            return true;
          },

          async appendAudit(input) {
            if (pendingTask === null || auditRecord !== null) {
              throw new Error('d1_audit_requires_one_pending_task');
            }
            auditSnapshot = await readAuditHead();
            auditRecord = await createD1AuditRecord(input, auditSnapshot.headHash, cryptoApi);
            return auditRecord;
          },
        };

        const callbackResult = await callback(tx);
        if (pendingTask === null) return callbackResult;
        if (auditRecord === null || auditSnapshot === null) {
          throw new Error('d1_task_requires_audit_record');
        }

        const statements = [
          db.prepare(TASK_INSERT_SQL).bind(
            pendingTask.taskId,
            pendingTask.action,
            pendingTask.agent,
            pendingTask.risk,
            pendingTask.state,
            pendingTask.requiresApproval ? 1 : 0,
            pendingTask.approvalStatus,
            pendingTask.idempotencyKey,
            pendingTask.payloadRef,
            JSON.stringify(pendingTask.evidence),
            pendingTask.createdAt,
            pendingTask.expiresAt,
          ),
          db.prepare(AUDIT_INSERT_SQL).bind(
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
          ),
        ];

        try {
          const results = await db.batch(statements);
          if (!Array.isArray(results) || results.length !== statements.length
            || results.some((result) => !isRecord(result) || result.success !== true)) {
            throw new Error('d1_batch_not_successful');
          }
          return callbackResult;
        } catch (error) {
          const existing = await findTask(pendingTask.idempotencyKey);
          if (existing) {
            return Object.freeze({
              state: 'DUPLICATE',
              reason: 'idempotency_key_already_seen',
              executionStarted: false,
            });
          }

          const currentHead = await readAuditHead();
          if (currentHead.version !== auditSnapshot.version
            || currentHead.headHash !== auditSnapshot.headHash) {
            continue;
          }
          throw error;
        }
      }

      throw new Error('d1_audit_chain_retry_exhausted');
    },
  });
}
