import { createD1AuditRecordV13 } from './d1-audit-record-v13.mjs';
import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const DECISIONS = new Set(['APPLIED', 'NOT_APPLIED', 'UNRESOLVED']);
const EVIDENCE_KINDS = new Set(['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW']);
const INSERT_SQL = `INSERT INTO wlf_ai_audit_events_v13 (
  event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at,
  previous_hash, record_hash, attempt_id, fencing_token, effect_key,
  owner_principal_hash, evidence_hash, evidence_kind, reconciliation_no
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}
function isOwnerAccessConfig(config) {
  return isRecord(config) && typeof config.issuer === 'string'
    && typeof config.audience === 'string' && typeof config.ownerEmail === 'string'
    && isRecord(config.jwks) && Array.isArray(config.jwks.keys);
}

/**
 * Appends an owner attestation about one effect in a REVIEW_REQUIRED task.
 * It never changes the effect ledger, task state, queue state or execution state.
 * @param {object} db Cloudflare D1 database binding.
 * @param {{ownerAccess: {issuer: string, audience: string, ownerEmail: string, jwks: {keys: readonly object[]}}, cryptoApi?: Crypto, clock?: () => Date}} options
 */
export function createD1OwnerEffectReconciliationStorage(db, {
  ownerAccess, cryptoApi = globalThis.crypto, clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (!isOwnerAccessConfig(ownerAccess)) throw new TypeError('owner_access_configuration_required');
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function' || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  return Object.freeze({
    async recordReconciliation(input) {
      const allowedKeys = new Set([
        'taskId', 'attemptId', 'effectKey', 'decision', 'evidenceHash', 'evidenceKind', 'accessToken',
      ]);
      if (!isRecord(input) || Object.keys(input).some((key) => !allowedKeys.has(key))) {
        throw new TypeError('invalid_owner_effect_reconciliation_input');
      }
      if (!UUID_PATTERN.test(String(input.taskId))
        || !UUID_PATTERN.test(String(input.attemptId))
        || !EFFECT_KEY_PATTERN.test(String(input.effectKey))
        || !DECISIONS.has(input.decision)
        || !HASH_PATTERN.test(String(input.evidenceHash))
        || !EVIDENCE_KINDS.has(input.evidenceKind)) {
        throw new TypeError('invalid_owner_effect_reconciliation_fields');
      }
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('invalid_server_clock');
      const occurredAt = now.toISOString();

      let identity;
      try {
        identity = await verifyCloudflareAccessIdentity(input.accessToken, { ...ownerAccess, now, cryptoApi });
      } catch {
        return Object.freeze({ recorded: false, reason: 'owner_access_identity_invalid' });
      }

      const [task, attempt, effect, latest, head] = await Promise.all([
        db.prepare('SELECT task_id, state, recovery_status FROM wlf_ai_tasks WHERE task_id = ? LIMIT 1')
          .bind(input.taskId).first(),
        db.prepare('SELECT attempt_id, task_id, fencing_token, state, recovery_classification ' +
          'FROM wlf_ai_task_attempts WHERE attempt_id = ? AND task_id = ? LIMIT 1')
          .bind(input.attemptId, input.taskId).first(),
        db.prepare('SELECT effect_key, task_id, attempt_id, fencing_token, state, reserved_at, resolved_at ' +
          'FROM wlf_ai_effect_ledger WHERE effect_key = ? AND task_id = ? AND attempt_id = ? LIMIT 1')
          .bind(input.effectKey, input.taskId, input.attemptId).first(),
        db.prepare('SELECT COALESCE(MAX(reconciliation_no), 0) AS max_no ' +
          'FROM wlf_ai_audit_events_v13 WHERE task_id = ? AND attempt_id = ? AND effect_key = ?')
          .bind(input.taskId, input.attemptId, input.effectKey).first(),
        db.prepare('SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 1').first(),
      ]);

      if (!isRecord(task) || task.state !== 'BLOCKED' || task.recovery_status !== 'REVIEW_REQUIRED') {
        return Object.freeze({ recorded: false, reason: 'task_not_review_blocked' });
      }
      if (!isRecord(attempt) || attempt.state !== 'REVIEW_REQUIRED'
        || !['review_effects_present', 'review_ambiguous'].includes(attempt.recovery_classification)
        || !Number.isSafeInteger(attempt.fencing_token)) {
        return Object.freeze({ recorded: false, reason: 'attempt_not_reviewable' });
      }
      if (!isRecord(effect) || effect.task_id !== input.taskId || effect.attempt_id !== input.attemptId
        || effect.fencing_token !== attempt.fencing_token
        || !['RESERVED', 'COMMITTED', 'UNKNOWN'].includes(effect.state)) {
        return Object.freeze({ recorded: false, reason: 'effect_not_found_for_attempt' });
      }
      if (effect.state === 'COMMITTED' && input.decision !== 'APPLIED') {
        return Object.freeze({ recorded: false, reason: 'committed_effect_cannot_be_reclassified' });
      }
      if (!isRecord(latest) || !Number.isSafeInteger(latest.max_no) || latest.max_no < 0
        || !isRecord(head) || !Number.isSafeInteger(head.version)) {
        throw new Error('owner_effect_reconciliation_storage_unavailable');
      }
      const previousHash = head.head_hash ?? null;
      if (previousHash !== null && !HASH_PATTERN.test(String(previousHash))) throw new Error('audit_head_invalid');
      const reconciliationNo = latest.max_no + 1;
      if (!Number.isSafeInteger(reconciliationNo)) {
        return Object.freeze({ recorded: false, reason: 'reconciliation_sequence_exhausted' });
      }
      const record = await createD1AuditRecordV13({
        taskId: input.taskId, attemptId: input.attemptId, fencingToken: attempt.fencing_token,
        effectKey: input.effectKey, ownerPrincipalHash: identity.ownerPrincipalHash,
        evidenceHash: input.evidenceHash, evidenceKind: input.evidenceKind,
        decision: input.decision, reconciliationNo, occurredAt,
      }, previousHash, cryptoApi);

      try {
        const results = await db.batch([db.prepare(INSERT_SQL).bind(
          record.eventId, record.protocol, record.taskId, record.event, record.actor,
          record.decision, record.reasonCode, record.occurredAt, record.previousHash,
          record.recordHash, record.attemptId, record.fencingToken, record.effectKey,
          record.ownerPrincipalHash, record.evidenceHash, record.evidenceKind, record.reconciliationNo,
        )]);
        if (!Array.isArray(results) || results.length !== 1 || !isRecord(results[0])
          || results[0].success !== true) {
          return Object.freeze({ recorded: false, reason: 'effect_reconciliation_conflict' });
        }
      } catch {
        return Object.freeze({ recorded: false, reason: 'effect_reconciliation_conflict' });
      }

      const digest = await cryptoApi.subtle.digest('SHA-256', new TextEncoder().encode(input.effectKey));
      const effectKeyHash = Array.from(new Uint8Array(digest),
        (byte) => byte.toString(16).padStart(2, '0')).join('');
      return Object.freeze({
        recorded: true, taskId: input.taskId, attemptId: input.attemptId,
        fencingToken: attempt.fencing_token, reconciliationNo, decision: input.decision,
        evidenceKind: input.evidenceKind, evidenceHash: input.evidenceHash, effectKeyHash,
        state: 'BLOCKED', recoveryStatus: 'REVIEW_REQUIRED', manualReviewRequired: true,
        requeueAuthorized: false, executionStarted: false, sideEffects: false,
        auditHash: record.recordHash,
      });
    },
  });
}
