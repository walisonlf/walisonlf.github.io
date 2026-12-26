import { createD1AuditRecordV12 } from './d1-audit-record-v12.mjs';
import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;

const INSERT_SQL = `INSERT INTO wlf_ai_audit_events_v12 (
  event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at,
  previous_hash, record_hash, attempt_id, fencing_token, next_fencing_token,
  owner_principal_hash, effect_count
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}

function assertClock(now) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('invalid_server_clock');
  }
  return now.toISOString();
}

function isOwnerAccessConfig(config) {
  return isRecord(config)
    && typeof config.issuer === 'string'
    && typeof config.audience === 'string'
    && typeof config.ownerEmail === 'string'
    && isRecord(config.jwks)
    && Array.isArray(config.jwks.keys);
}

/**
 * @param {object} db Cloudflare D1 database binding.
 * @param {{ownerAccess: object, cryptoApi?: Crypto, clock?: () => Date}} [options]
 * Owner-only recovery adapter. It accepts a signed Cloudflare Access token,
 * never an actor/email supplied by the caller. The only permitted transition
 * is BLOCKED/RECOVERABLE_NO_EFFECTS -> READY/NONE with zero historical effects.
 * REVIEW_REQUIRED is deliberately non-requeueable in this phase.
 */
export function createD1OwnerRecoveryStorage(db, {
  ownerAccess,
  cryptoApi = globalThis.crypto,
  clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (!isOwnerAccessConfig(ownerAccess)) {
    throw new TypeError('owner_access_configuration_required');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  return Object.freeze({
    async requeueTask({ taskId, decision, accessToken }) {
      if (!UUID_PATTERN.test(String(taskId))) throw new TypeError('invalid_task_id');
      const now = clock();
      const occurredAt = assertClock(now);
      if (decision !== 'APPROVE_REQUEUE') {
        return Object.freeze({ requeued: false, reason: 'explicit_owner_decision_required' });
      }

      let identity;
      try {
        identity = await verifyCloudflareAccessIdentity(accessToken, {
          ...ownerAccess,
          now,
          cryptoApi,
        });
      } catch {
        return Object.freeze({ requeued: false, reason: 'owner_access_identity_invalid' });
      }

      const task = await db.prepare(
        'SELECT task_id, state, recovery_status, approval_status, requires_approval, risk, expires_at ' +
        'FROM wlf_ai_tasks WHERE task_id = ? LIMIT 1',
      ).bind(taskId).first();
      if (!isRecord(task)) return Object.freeze({ requeued: false, reason: 'task_not_found' });
      if (task.recovery_status === 'REVIEW_REQUIRED') {
        return Object.freeze({ requeued: false, reason: 'recovery_review_required' });
      }
      if (task.state !== 'BLOCKED' || task.recovery_status !== 'RECOVERABLE_NO_EFFECTS') {
        return Object.freeze({ requeued: false, reason: 'task_not_owner_requeueable' });
      }
      if (typeof task.expires_at !== 'string' || task.expires_at <= occurredAt) {
        return Object.freeze({ requeued: false, reason: 'task_expired' });
      }

      const eligible = task.requires_approval === 0
        ? task.approval_status === 'not_required' && ['R0', 'R1'].includes(task.risk)
        : task.requires_approval === 1 && task.approval_status === 'approved';
      if (!eligible) {
        return Object.freeze({ requeued: false, reason: 'task_not_claim_eligible' });
      }

      const attempt = await db.prepare(
        'SELECT attempt_id, fencing_token, state, recovery_classification ' +
        'FROM wlf_ai_task_attempts WHERE task_id = ? ' +
        'ORDER BY fencing_token DESC LIMIT 1',
      ).bind(taskId).first();
      if (!isRecord(attempt)
        || attempt.state !== 'ABANDONED'
        || attempt.recovery_classification !== 'recoverable_no_effects') {
        return Object.freeze({ requeued: false, reason: 'latest_attempt_not_recoverable' });
      }

      const [effectRow, maxTokenRow, head] = await Promise.all([
        db.prepare(
          'SELECT COUNT(*) AS effect_count FROM wlf_ai_effect_ledger WHERE task_id = ?',
        ).bind(taskId).first(),
        db.prepare(
          'SELECT COALESCE(MAX(fencing_token), 0) AS max_token ' +
          'FROM wlf_ai_task_attempts WHERE task_id = ?',
        ).bind(taskId).first(),
        db.prepare(
          'SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 1',
        ).first(),
      ]);
      const effectCount = Number(effectRow?.effect_count ?? -1);
      const currentFencingToken = Number(maxTokenRow?.max_token ?? 0);
      if (effectCount !== 0) {
        return Object.freeze({ requeued: false, reason: 'effect_history_present' });
      }
      if (!Number.isSafeInteger(currentFencingToken)
        || currentFencingToken !== Number(attempt.fencing_token)
        || currentFencingToken < 1) {
        return Object.freeze({ requeued: false, reason: 'fencing_state_conflict' });
      }
      if (!isRecord(head) || !Number.isSafeInteger(Number(head.version))) {
        throw new Error('wlf_owner_recovery_audit_schema_not_initialized');
      }
      const previousHash = head.head_hash ?? null;
      if (previousHash !== null && !HASH_PATTERN.test(String(previousHash))) {
        throw new Error('wlf_audit_head_invalid');
      }

      const nextFencingToken = currentFencingToken + 1;
      if (!Number.isSafeInteger(nextFencingToken)) {
        return Object.freeze({ requeued: false, reason: 'fencing_token_exhausted' });
      }

      const auditRecord = await createD1AuditRecordV12({
        taskId,
        attemptId: attempt.attempt_id,
        fencingToken: currentFencingToken,
        nextFencingToken,
        ownerPrincipalHash: identity.ownerPrincipalHash,
        effectCount,
        occurredAt,
      }, previousHash, cryptoApi);

      const statement = db.prepare(INSERT_SQL).bind(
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
        auditRecord.attemptId,
        auditRecord.fencingToken,
        auditRecord.nextFencingToken,
        auditRecord.ownerPrincipalHash,
        auditRecord.effectCount,
      );

      try {
        const results = await db.batch([statement]);
        if (!Array.isArray(results) || results.length !== 1
          || !isRecord(results[0]) || results[0].success !== true) {
          throw new Error('d1_owner_recovery_batch_not_successful');
        }
      } catch {
        return Object.freeze({ requeued: false, reason: 'owner_recovery_conflict' });
      }

      return Object.freeze({
        requeued: true,
        taskId,
        state: 'READY',
        recoveryStatus: 'NONE',
        priorAttemptId: attempt.attempt_id,
        priorFencingToken: currentFencingToken,
        nextFencingToken,
        ownerPrincipalHash: identity.ownerPrincipalHash,
        auditHash: auditRecord.recordHash,
        automaticExecution: false,
      });
    },
  });
}
