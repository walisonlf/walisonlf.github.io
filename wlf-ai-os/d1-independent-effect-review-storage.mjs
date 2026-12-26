import { createD1AuditRecordV14 } from './d1-audit-record-v14.mjs';
import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const DECISIONS = new Set(['CONFIRMED', 'CHALLENGED']);
const EVIDENCE_KINDS = new Set(['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW']);
const INSERT_SQL = `INSERT INTO wlf_ai_audit_events_v14 (
  event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at,
  previous_hash, record_hash, attempt_id, fencing_token, effect_key,
  target_event_id, target_record_hash, owner_principal_hash,
  reviewer_principal_hash, evidence_hash, evidence_kind
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}
function isReviewerAccessConfig(config) {
  return isRecord(config) && typeof config.issuer === 'string'
    && typeof config.audience === 'string' && typeof config.ownerEmail === 'string'
    && isRecord(config.jwks) && Array.isArray(config.jwks.keys);
}

/**
 * Appends a second-person review of the latest owner attestation for one effect.
 * It never changes task, attempt, lease, queue, execution or technical effect state.
 * @param {object} db Cloudflare D1 binding.
 * @param {{reviewerAccess: {issuer: string, audience: string, ownerEmail: string, jwks: {keys: readonly object[]}}, cryptoApi?: Crypto, clock?: () => Date}} options
 */
export function createD1IndependentEffectReviewStorage(db, {
  reviewerAccess, cryptoApi = globalThis.crypto, clock = () => new Date(),
} = {}) {
  assertDb(db);
  if (!isReviewerAccessConfig(reviewerAccess)) {
    throw new TypeError('reviewer_access_configuration_required');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  return Object.freeze({
    async reviewEffect(input) {
      const allowedKeys = new Set([
        'taskId', 'attemptId', 'effectKey', 'targetEventId', 'targetRecordHash',
        'decision', 'evidenceHash', 'evidenceKind', 'accessToken',
      ]);
      if (!isRecord(input) || Object.keys(input).some((key) => !allowedKeys.has(key))) {
        throw new TypeError('invalid_independent_effect_review_input');
      }
      if (!UUID_PATTERN.test(String(input.taskId))
        || !UUID_PATTERN.test(String(input.attemptId))
        || !UUID_PATTERN.test(String(input.targetEventId))
        || !EFFECT_KEY_PATTERN.test(String(input.effectKey))
        || !HASH_PATTERN.test(String(input.targetRecordHash))
        || !DECISIONS.has(input.decision)
        || !HASH_PATTERN.test(String(input.evidenceHash))
        || !EVIDENCE_KINDS.has(input.evidenceKind)) {
        throw new TypeError('invalid_independent_effect_review_fields');
      }
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
        throw new TypeError('invalid_server_clock');
      }
      const occurredAt = now.toISOString();

      let identity;
      try {
        identity = await verifyCloudflareAccessIdentity(input.accessToken, {
          ...reviewerAccess, now, cryptoApi,
        });
      } catch {
        return Object.freeze({ recorded: false, reason: 'reviewer_access_identity_invalid' });
      }

      const [task, attempt, effect, target, latest, head] = await Promise.all([
        db.prepare('SELECT task_id, state, recovery_status FROM wlf_ai_tasks WHERE task_id = ? LIMIT 1')
          .bind(input.taskId).first(),
        db.prepare('SELECT attempt_id, task_id, fencing_token, state, recovery_classification ' +
          'FROM wlf_ai_task_attempts WHERE attempt_id = ? AND task_id = ? LIMIT 1')
          .bind(input.attemptId, input.taskId).first(),
        db.prepare('SELECT effect_key, task_id, attempt_id, fencing_token, state ' +
          'FROM wlf_ai_effect_ledger WHERE effect_key = ? AND task_id = ? AND attempt_id = ? LIMIT 1')
          .bind(input.effectKey, input.taskId, input.attemptId).first(),
        db.prepare('SELECT event_id, protocol, task_id, event, attempt_id, fencing_token, effect_key, ' +
          'record_hash, owner_principal_hash, occurred_at, reconciliation_no ' +
          'FROM wlf_ai_audit_events_v13 WHERE event_id = ? AND task_id = ? LIMIT 1')
          .bind(input.targetEventId, input.taskId).first(),
        db.prepare('SELECT event_id, record_hash FROM wlf_ai_audit_events_v13 ' +
          'WHERE task_id = ? AND attempt_id = ? AND effect_key = ? ' +
          'ORDER BY reconciliation_no DESC LIMIT 1')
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
      if (!isRecord(target) || target.protocol !== 'WLF-AUDIT/1.3'
        || target.event !== 'EFFECT.OWNER_RECONCILED'
        || target.attempt_id !== input.attemptId
        || target.fencing_token !== attempt.fencing_token
        || target.effect_key !== input.effectKey
        || target.record_hash !== input.targetRecordHash
        || !HASH_PATTERN.test(String(target.owner_principal_hash))
        || !Number.isSafeInteger(target.reconciliation_no)) {
        return Object.freeze({ recorded: false, reason: 'owner_reconciliation_not_found' });
      }
      if (!isRecord(latest) || latest.event_id !== target.event_id
        || latest.record_hash !== target.record_hash) {
        return Object.freeze({ recorded: false, reason: 'target_reconciliation_not_latest' });
      }
      if (target.owner_principal_hash === identity.ownerPrincipalHash) {
        return Object.freeze({ recorded: false, reason: 'reviewer_must_be_independent' });
      }
      if (!isRecord(head) || !Number.isSafeInteger(head.version)
        || (head.head_hash !== null && !HASH_PATTERN.test(String(head.head_hash)))) {
        throw new Error('independent_effect_review_storage_unavailable');
      }

      const record = await createD1AuditRecordV14({
        taskId: input.taskId,
        attemptId: input.attemptId,
        fencingToken: attempt.fencing_token,
        effectKey: input.effectKey,
        targetEventId: target.event_id,
        targetRecordHash: target.record_hash,
        ownerPrincipalHash: target.owner_principal_hash,
        reviewerPrincipalHash: identity.ownerPrincipalHash,
        evidenceHash: input.evidenceHash,
        evidenceKind: input.evidenceKind,
        decision: input.decision,
        occurredAt,
      }, head.head_hash ?? null, cryptoApi);

      try {
        const results = await db.batch([db.prepare(INSERT_SQL).bind(
          record.eventId, record.protocol, record.taskId, record.event, record.actor,
          record.decision, record.reasonCode, record.occurredAt, record.previousHash,
          record.recordHash, record.attemptId, record.fencingToken, record.effectKey,
          record.targetEventId, record.targetRecordHash, record.ownerPrincipalHash,
          record.reviewerPrincipalHash, record.evidenceHash, record.evidenceKind,
        )]);
        if (!Array.isArray(results) || results.length !== 1 || !isRecord(results[0])
          || results[0].success !== true) {
          return Object.freeze({ recorded: false, reason: 'independent_effect_review_conflict' });
        }
      } catch {
        return Object.freeze({ recorded: false, reason: 'independent_effect_review_conflict' });
      }

      const effectKeyHash = Array.from(new Uint8Array(await cryptoApi.subtle.digest(
        'SHA-256', new TextEncoder().encode(input.effectKey),
      )), (byte) => byte.toString(16).padStart(2, '0')).join('');
      return Object.freeze({
        recorded: true,
        taskId: input.taskId,
        attemptId: input.attemptId,
        fencingToken: attempt.fencing_token,
        effectKeyHash,
        targetEventId: target.event_id,
        decision: input.decision,
        evidenceKind: input.evidenceKind,
        evidenceHash: input.evidenceHash,
        state: 'BLOCKED',
        recoveryStatus: 'REVIEW_REQUIRED',
        reviewerIsIndependent: true,
        requeueAuthorized: false,
        executionStarted: false,
        sideEffects: false,
        auditHash: record.recordHash,
      });
    },
  });
}
