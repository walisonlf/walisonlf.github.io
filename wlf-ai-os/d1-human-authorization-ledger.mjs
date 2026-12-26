import { verifyCloudflareAccessIdentity } from './cloudflare-access-identity.mjs';
import { evaluateHumanAuthorizationGrant } from './human-authorization-grant.mjs';

const HASH_PATTERN = /^[a-f0-9]{64}$/;
const GRANT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{15,127}$/;
const MAX_EVENTS = 10_000;
const MAX_GRANT_LIFETIME_MS = 15 * 60 * 1000;
const GRANT_FIELDS = Object.freeze([
  'grantId', 'operation', 'decision', 'revoked', 'nonce', 'ownerIdentity',
  'reviewerIdentity', 'independentReviewActorIdentity',
  'authorizationEvidenceHash', 'issuedAtMs', 'expiresAtMs', 'subject',
]);
const SUBJECT_FIELDS = Object.freeze([
  'taskId', 'attemptId', 'fencingToken', 'effectKeyHash',
  'ownerAttestationEventId', 'ownerAttestationRecordHash',
  'independentReviewEventId', 'independentReviewRecordHash',
  'decision', 'evidenceHash',
]);
const RECORD_FIELDS = Object.freeze([
  'protocol', 'eventId', 'grantId', 'event', 'operation', 'decision',
  'effectDecision', 'nonceHash', 'subjectHash', 'taskId', 'attemptId',
  'fencingToken', 'effectKeyHash', 'authorizationEvidenceHash',
  'ownerEventId', 'ownerRecordHash', 'reviewEventId', 'reviewRecordHash',
  'ownerPrincipalHash', 'reviewerPrincipalHash', 'actorPrincipalHash',
  'issuedAtMs', 'expiresAtMs', 'occurredAtMs', 'previousHash',
]);
const SELECT_EVENTS_SQL = `SELECT sequence_no, event_id, protocol, grant_id, event,
  operation, decision, effect_decision, nonce_hash, subject_hash, task_id, attempt_id, fencing_token, effect_key_hash,
  authorization_evidence_hash, owner_event_id, owner_record_hash,
  review_event_id, review_record_hash, owner_principal_hash,
  reviewer_principal_hash, actor_principal_hash, issued_at_ms, expires_at_ms,
  occurred_at_ms, previous_hash, record_hash
  FROM wlf_ai_authorization_events_v1 ORDER BY sequence_no LIMIT ?`;
const COUNT_SQL =
  'SELECT COUNT(*) AS total_events FROM wlf_ai_authorization_events_v1';
const HEAD_SQL =
  'SELECT head_hash, version FROM wlf_ai_authorization_chain_head WHERE singleton = 1 LIMIT 2';
const SOURCE_SQL = `SELECT
  task.task_id, task.state AS task_state, task.recovery_status,
  attempt.attempt_id, attempt.fencing_token, attempt.state AS attempt_state,
  attempt.recovery_classification,
  effect.effect_key, effect.state AS effect_state,
  owner.event_id AS owner_event_id, owner.record_hash AS owner_record_hash,
  owner.decision AS effect_decision, owner.owner_principal_hash,
  owner.reconciliation_no,
  review.event_id AS review_event_id, review.record_hash AS review_record_hash,
  review.decision AS review_decision, review.actor AS review_actor,
  review.owner_principal_hash AS review_owner_principal_hash,
  review.reviewer_principal_hash, review.evidence_hash
  FROM wlf_ai_audit_events_v13 AS owner
  JOIN wlf_ai_audit_events_v14 AS review
    ON review.target_event_id = owner.event_id
    AND review.target_record_hash = owner.record_hash
  JOIN wlf_ai_tasks AS task ON task.task_id = owner.task_id
  JOIN wlf_ai_task_attempts AS attempt
    ON attempt.task_id = task.task_id
    AND attempt.attempt_id = owner.attempt_id
    AND attempt.fencing_token = owner.fencing_token
  JOIN wlf_ai_effect_ledger AS effect
    ON effect.task_id = task.task_id
    AND effect.attempt_id = attempt.attempt_id
    AND effect.fencing_token = attempt.fencing_token
    AND effect.effect_key = owner.effect_key
  WHERE owner.event_id = ? AND owner.record_hash = ?
    AND review.event_id = ? AND review.record_hash = ?
    AND task.task_id = ? AND attempt.attempt_id = ?
    AND attempt.fencing_token = ?
    AND owner.event = 'EFFECT.OWNER_RECONCILED'
    AND owner.protocol = 'WLF-AUDIT/1.3'
    AND review.event = 'EFFECT.INDEPENDENTLY_REVIEWED'
    AND review.protocol = 'WLF-AUDIT/1.4'
    AND owner.reconciliation_no = (
      SELECT MAX(latest.reconciliation_no)
      FROM wlf_ai_audit_events_v13 AS latest
      WHERE latest.task_id = owner.task_id
        AND latest.attempt_id = owner.attempt_id
        AND latest.fencing_token = owner.fencing_token
        AND latest.effect_key = owner.effect_key
    )
  LIMIT 2`;
const INSERT_SQL = `INSERT INTO wlf_ai_authorization_events_v1 (
  event_id, protocol, grant_id, event, operation, decision, effect_decision,
  nonce_hash, subject_hash, task_id, attempt_id, fencing_token, effect_key_hash,
  authorization_evidence_hash, owner_event_id, owner_record_hash, review_event_id, review_record_hash,
  owner_principal_hash, reviewer_principal_hash, actor_principal_hash,
  issued_at_ms, expires_at_ms, occurred_at_ms, previous_hash, record_hash
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function exactKeys(value, expected) {
  if (!isRecord(value)) return false;
  const actual = Object.keys(value).sort();
  const allowed = [...expected].sort();
  return actual.length === allowed.length
    && actual.every((key, index) => key === allowed[index]);
}
function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}
function assertOwnerAccessConfig(config) {
  if (!isRecord(config) || typeof config.issuer !== 'string'
    || typeof config.audience !== 'string' || typeof config.ownerEmail !== 'string'
    || !isRecord(config.jwks) || !Array.isArray(config.jwks.keys)) {
    throw new TypeError('owner_access_configuration_required');
  }
}
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
}
async function sha256(value, cryptoApi) {
  return toHex(await cryptoApi.subtle.digest(
    'SHA-256', new TextEncoder().encode(value),
  ));
}
function canonicalSubject(subject) {
  const result = {};
  for (const field of SUBJECT_FIELDS) result[field] = subject[field];
  return result;
}
function rowsFrom(result) {
  if (!isRecord(result) || result.success !== true || !Array.isArray(result.results)) {
    throw new Error('authorization_ledger_read_failed');
  }
  return result.results;
}
function mapEventRow(row) {
  return Object.freeze({
    sequenceNo: row.sequence_no,
    eventId: row.event_id,
    protocol: row.protocol,
    grantId: row.grant_id,
    event: row.event,
    operation: row.operation,
    decision: row.decision,
    effectDecision: row.effect_decision,
    nonceHash: row.nonce_hash,
    subjectHash: row.subject_hash,
    taskId: row.task_id,
    attemptId: row.attempt_id,
    fencingToken: row.fencing_token,
    effectKeyHash: row.effect_key_hash,
    authorizationEvidenceHash: row.authorization_evidence_hash,
    ownerEventId: row.owner_event_id,
    ownerRecordHash: row.owner_record_hash,
    reviewEventId: row.review_event_id,
    reviewRecordHash: row.review_record_hash,
    ownerPrincipalHash: row.owner_principal_hash,
    reviewerPrincipalHash: row.reviewer_principal_hash,
    actorPrincipalHash: row.actor_principal_hash,
    issuedAtMs: row.issued_at_ms,
    expiresAtMs: row.expires_at_ms,
    occurredAtMs: row.occurred_at_ms,
    previousHash: row.previous_hash,
    recordHash: row.record_hash,
  });
}
function digestRecord(record) {
  const value = {};
  for (const field of RECORD_FIELDS) value[field] = record[field];
  return JSON.stringify(value);
}
async function createEventRecord(fields, previousHash, cryptoApi) {
  const record = {
    protocol: 'WLF-AUTH/1.0',
    eventId: cryptoApi.randomUUID(),
    ...fields,
    previousHash,
  };
  const recordHash = await sha256(digestRecord(record), cryptoApi);
  return Object.freeze({ ...record, recordHash });
}
function sameGrantBinding(left, right) {
  return [
    'grantId', 'operation', 'decision', 'effectDecision', 'nonceHash',
    'subjectHash', 'taskId', 'attemptId', 'fencingToken', 'effectKeyHash',
    'authorizationEvidenceHash', 'ownerEventId',
    'ownerRecordHash', 'reviewEventId', 'reviewRecordHash',
    'ownerPrincipalHash', 'reviewerPrincipalHash', 'actorPrincipalHash',
    'issuedAtMs', 'expiresAtMs',
  ].every((field) => left[field] === right[field]);
}
function failClosed(status, reasonCode, extra = {}) {
  return Object.freeze({
    status,
    reasonCode,
    blocked: true,
    manualReviewRequired: true,
    authorizationDecisionPersisted: false,
    executionPermitted: false,
    requeueEligible: false,
    sideEffects: false,
    automaticRetry: false,
    ...extra,
  });
}

/** Verifies event hashes, sequence, state transitions and the durable chain head. */
export async function verifyHumanAuthorizationLedgerSnapshot(
  events, head, totalEvents, cryptoApi = globalThis.crypto,
) {
  const errors = [];
  if (!Array.isArray(events) || !Number.isSafeInteger(totalEvents)
    || totalEvents < 0 || events.length !== totalEvents || totalEvents > MAX_EVENTS) {
    errors.push('authorization_ledger_snapshot_incomplete');
  }
  if (!isRecord(head) || !Number.isSafeInteger(head.version) || head.version < 0
    || (head.head_hash !== null && !HASH_PATTERN.test(String(head.head_hash)))) {
    errors.push('authorization_ledger_head_invalid');
  }
  if (errors.length) return Object.freeze({
    status: 'invalid', valid: false, eventCount: Array.isArray(events) ? events.length : null,
    errors: Object.freeze(errors),
  });

  const issuedByGrant = new Map();
  const eventIds = new Set();
  const nonceHashes = new Set();
  const reviewIds = new Set();
  const terminalByGrant = new Set();
  let previousHash = null;
  let previousTime = -1;

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (!isRecord(event) || event.sequenceNo !== index + 1
      || event.protocol !== 'WLF-AUTH/1.0'
      || !['AUTHORIZATION.GRANT_ISSUED', 'AUTHORIZATION.GRANT_CONSUMED',
        'AUTHORIZATION.GRANT_REVOKED'].includes(event.event)
      || typeof event.eventId !== 'string' || event.eventId.length === 0
      || typeof event.grantId !== 'string' || !GRANT_ID_PATTERN.test(event.grantId)
      || event.operation !== 'RECOVERY_REQUEUE' || event.decision !== 'APPROVE'
      || event.effectDecision !== 'NOT_APPLIED'
      || !HASH_PATTERN.test(String(event.nonceHash))
      || !HASH_PATTERN.test(String(event.subjectHash))
      || !HASH_PATTERN.test(String(event.authorizationEvidenceHash))
      || typeof event.taskId !== 'string' || event.taskId.length === 0
      || typeof event.attemptId !== 'string' || event.attemptId.length === 0
      || !Number.isSafeInteger(event.fencingToken) || event.fencingToken < 1
      || !HASH_PATTERN.test(String(event.effectKeyHash))
      || !HASH_PATTERN.test(String(event.ownerRecordHash))
      || !HASH_PATTERN.test(String(event.reviewRecordHash))
      || !HASH_PATTERN.test(String(event.ownerPrincipalHash))
      || !HASH_PATTERN.test(String(event.reviewerPrincipalHash))
      || !HASH_PATTERN.test(String(event.actorPrincipalHash))
      || event.ownerPrincipalHash === event.reviewerPrincipalHash
      || event.actorPrincipalHash !== event.ownerPrincipalHash
      || !Number.isSafeInteger(event.issuedAtMs)
      || !Number.isSafeInteger(event.expiresAtMs)
      || event.expiresAtMs <= event.issuedAtMs
      || event.expiresAtMs - event.issuedAtMs > MAX_GRANT_LIFETIME_MS
      || !Number.isSafeInteger(event.occurredAtMs)
      || event.occurredAtMs < event.issuedAtMs
      || event.occurredAtMs < previousTime
      || event.previousHash !== previousHash
      || !HASH_PATTERN.test(String(event.recordHash))) {
      errors.push('authorization_ledger_record_invalid:' + index);
      break;
    }

    const subjectDigest = await sha256(JSON.stringify({
      taskId: event.taskId,
      attemptId: event.attemptId,
      fencingToken: event.fencingToken,
      effectKeyHash: event.effectKeyHash,
      ownerAttestationEventId: event.ownerEventId,
      ownerAttestationRecordHash: event.ownerRecordHash,
      independentReviewEventId: event.reviewEventId,
      independentReviewRecordHash: event.reviewRecordHash,
      decision: event.effectDecision,
      evidenceHash: event.authorizationEvidenceHash,
    }), cryptoApi);
    if (subjectDigest !== event.subjectHash) {
      errors.push('authorization_ledger_subject_hash_mismatch:' + index);
      break;
    }
    if (eventIds.has(event.eventId)) {
      errors.push('authorization_ledger_duplicate_event_id:' + index);
      break;
    }
    eventIds.add(event.eventId);
    const computedHash = await sha256(digestRecord(event), cryptoApi);
    if (computedHash !== event.recordHash) {
      errors.push('authorization_ledger_record_hash_mismatch:' + index);
      break;
    }

    if (event.event === 'AUTHORIZATION.GRANT_ISSUED') {
      if (issuedByGrant.has(event.grantId) || nonceHashes.has(event.nonceHash)
        || reviewIds.has(event.reviewEventId) || event.occurredAtMs !== event.issuedAtMs) {
        errors.push('authorization_ledger_duplicate_issue:' + index);
        break;
      }
      issuedByGrant.set(event.grantId, event);
      nonceHashes.add(event.nonceHash);
      reviewIds.add(event.reviewEventId);
    } else {
      const issued = issuedByGrant.get(event.grantId);
      if (!issued || !sameGrantBinding(issued, event)
        || terminalByGrant.has(event.grantId)
        || (event.event === 'AUTHORIZATION.GRANT_CONSUMED'
          && event.occurredAtMs >= event.expiresAtMs)) {
        errors.push('authorization_ledger_transition_invalid:' + index);
        break;
      }
      terminalByGrant.add(event.grantId);
    }

    previousHash = event.recordHash;
    previousTime = event.occurredAtMs;
  }

  if (head.version !== totalEvents) errors.push('authorization_ledger_head_version_mismatch');
  const expectedHead = events.length ? events[events.length - 1].recordHash : null;
  if (head.head_hash !== expectedHead) errors.push('authorization_ledger_head_hash_mismatch');

  return Object.freeze({
    status: errors.length === 0 ? 'valid' : 'invalid',
    valid: errors.length === 0,
    eventCount: events.length,
    headVersion: head.version,
    headHashMatches: head.head_hash === expectedHead,
    errors: Object.freeze(errors),
  });
}

/** Read-only, full-snapshot inspector. Missing or truncated history is never accepted. */
export async function inspectD1HumanAuthorizationLedger(db, {
  maxEvents = MAX_EVENTS, cryptoApi = globalThis.crypto,
} = {}) {
  assertDb(db);
  if (!Number.isSafeInteger(maxEvents) || maxEvents < 1 || maxEvents > MAX_EVENTS) {
    throw new TypeError('invalid_authorization_ledger_limit');
  }
  let batch;
  try {
    batch = await db.batch([
      db.prepare(HEAD_SQL),
      db.prepare(SELECT_EVENTS_SQL).bind(maxEvents + 1),
      db.prepare(COUNT_SQL),
    ]);
  } catch {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      errors: Object.freeze(['authorization_ledger_read_failed']),
      events: Object.freeze([]), head: null,
    });
  }

  let headRows;
  let eventRows;
  let countRows;
  try {
    if (!Array.isArray(batch) || batch.length !== 3) throw new Error('invalid_batch');
    [headRows, eventRows, countRows] = batch.map(rowsFrom);
  } catch {
    return Object.freeze({
      status: 'unavailable', valid: false, readOnly: true, blocked: true,
      errors: Object.freeze(['authorization_ledger_snapshot_invalid']),
      events: Object.freeze([]), head: null,
    });
  }

  if (headRows.length !== 1 || countRows.length !== 1
    || !isRecord(countRows[0]) || !Number.isSafeInteger(countRows[0].total_events)
    || eventRows.length > maxEvents || countRows[0].total_events > maxEvents) {
    return Object.freeze({
      status: 'truncated', valid: false, readOnly: true, blocked: true,
      errors: Object.freeze(['authorization_ledger_snapshot_limit_or_count_invalid']),
      events: Object.freeze([]), head: null,
    });
  }

  const events = eventRows.map(mapEventRow);
  const head = headRows[0];
  const verification = await verifyHumanAuthorizationLedgerSnapshot(
    events, head, countRows[0].total_events, cryptoApi,
  );
  return Object.freeze({
    status: verification.valid ? 'valid' : 'invalid',
    valid: verification.valid,
    readOnly: true,
    blocked: !verification.valid,
    eventCount: verification.eventCount,
    head: Object.freeze({ head_hash: head.head_hash, version: head.version }),
    errors: verification.errors,
    events: Object.freeze(events),
  });
}

function insertStatement(db, record) {
  return db.prepare(INSERT_SQL).bind(
    record.eventId, record.protocol, record.grantId, record.event,
    record.operation, record.decision, record.effectDecision,
    record.nonceHash, record.subjectHash, record.taskId, record.attemptId,
    record.fencingToken, record.effectKeyHash, record.authorizationEvidenceHash,
    record.ownerEventId, record.ownerRecordHash, record.reviewEventId,
    record.reviewRecordHash, record.ownerPrincipalHash,
    record.reviewerPrincipalHash, record.actorPrincipalHash,
    record.issuedAtMs, record.expiresAtMs, record.occurredAtMs,
    record.previousHash, record.recordHash,
  );
}
async function appendRecord(db, record) {
  try {
    const result = await db.batch([insertStatement(db, record)]);
    return Array.isArray(result) && result.length === 1
      && isRecord(result[0]) && result[0].success === true;
  } catch {
    return false;
  }
}
function activeGrant(events, grantId) {
  const issued = events.find((item) => item.event === 'AUTHORIZATION.GRANT_ISSUED'
    && item.grantId === grantId);
  const terminal = events.find((item) => item.grantId === grantId
    && item.event !== 'AUTHORIZATION.GRANT_ISSUED');
  return { issued, terminal };
}

/**
 * Creates a local D1 adapter for durable authorization decisions.
 * The evidence verifier is configured by trusted server code, never per request.
 * No route, executor, queue mutation, effect mutation or retry is exposed.
 * @param {object} db Cloudflare D1-compatible binding.
 * @param {{
 *   ownerAccess: {issuer: string, audience: string, ownerEmail: string, jwks: {keys: readonly object[]}},
 *   evidenceGateVerifier: (input: {db: object, expectedSubject: object, now: Date}) => Promise<object> | object,
 *   cryptoApi?: Crypto,
 *   clock?: () => Date
 * }} options
 */
export function createD1HumanAuthorizationLedgerStorage(db, {
  ownerAccess, evidenceGateVerifier, cryptoApi = globalThis.crypto, clock = () => new Date(),
} = {}) {
  assertDb(db);
  assertOwnerAccessConfig(ownerAccess);
  if (typeof evidenceGateVerifier !== 'function') {
    throw new TypeError('trusted_evidence_gate_verifier_required');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  async function verifyOwner(accessToken, now) {
    try {
      return await verifyCloudflareAccessIdentity(accessToken, {
        ...ownerAccess, now, cryptoApi,
      });
    } catch {
      return null;
    }
  }
  async function currentTime() {
    const now = clock();
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
      throw new TypeError('invalid_server_clock');
    }
    return now;
  }

  return Object.freeze({
    async issueGrant(input) {
      const allowed = ['grant', 'expectedSubject', 'accessToken'];
      if (!exactKeys(input, allowed) || !exactKeys(input.grant, GRANT_FIELDS)
        || !GRANT_ID_PATTERN.test(String(input.grant?.grantId ?? ''))
        || !exactKeys(input.expectedSubject, SUBJECT_FIELDS)) {
        return failClosed('INVALID_GRANT_INPUT', 'authorization_grant_input_schema_invalid');
      }
      const now = await currentTime();
      const identity = await verifyOwner(input.accessToken, now);
      if (!identity) {
        return failClosed('IDENTITY_INVALID', 'owner_access_identity_invalid');
      }

      const subject = input.expectedSubject;
      const [source, ledger] = await Promise.all([
        db.prepare(SOURCE_SQL).bind(
          subject.ownerAttestationEventId, subject.ownerAttestationRecordHash,
          subject.independentReviewEventId, subject.independentReviewRecordHash,
          subject.taskId, subject.attemptId, subject.fencingToken,
        ).first(),
        inspectD1HumanAuthorizationLedger(db, { cryptoApi }),
      ]);
      if (!ledger.valid) {
        return failClosed('AUTHORIZATION_LEDGER_UNAVAILABLE',
          'authorization_ledger_integrity_not_verified');
      }
      if (!isRecord(source) || source.task_state !== 'BLOCKED'
        || source.recovery_status !== 'REVIEW_REQUIRED'
        || source.attempt_state !== 'REVIEW_REQUIRED'
        || !['review_effects_present', 'review_ambiguous'].includes(source.recovery_classification)
        || !['RESERVED', 'UNKNOWN'].includes(source.effect_state)
        || source.effect_decision !== 'NOT_APPLIED'
        || source.review_decision !== 'CONFIRMED'
        || source.review_actor !== 'reviewer'
        || source.owner_principal_hash !== source.review_owner_principal_hash
        || source.owner_principal_hash === source.reviewer_principal_hash
        || source.owner_principal_hash !== identity.ownerPrincipalHash
        || source.reviewer_principal_hash !== input.grant.reviewerIdentity
        || source.owner_principal_hash !== input.grant.ownerIdentity
        || input.grant.reviewerIdentity !== input.grant.independentReviewActorIdentity
        || source.evidence_hash !== subject.evidenceHash
        || source.effect_decision !== subject.decision) {
        return failClosed('SOURCE_BINDING_INVALID',
          'authorization_source_or_independent_review_binding_invalid');
      }

      const effectKeyHash = await sha256(source.effect_key, cryptoApi);
      const derivedSubject = {
        taskId: source.task_id,
        attemptId: source.attempt_id,
        fencingToken: source.fencing_token,
        effectKeyHash,
        ownerAttestationEventId: source.owner_event_id,
        ownerAttestationRecordHash: source.owner_record_hash,
        independentReviewEventId: source.review_event_id,
        independentReviewRecordHash: source.review_record_hash,
        decision: source.effect_decision,
        evidenceHash: source.evidence_hash,
      };
      if (SUBJECT_FIELDS.some((field) => derivedSubject[field] !== subject[field])) {
        return failClosed('SUBJECT_MISMATCH', 'authorization_subject_not_bound_to_current_database_evidence');
      }

      const nonceHash = await sha256(input.grant.nonce, cryptoApi);
      const existingIssue = ledger.events.some((event) =>
        event.event === 'AUTHORIZATION.GRANT_ISSUED'
        && (event.grantId === input.grant.grantId || event.nonceHash === nonceHash
          || event.reviewEventId === subject.independentReviewEventId));
      if (existingIssue) {
        return failClosed('GRANT_REPLAY_DETECTED', 'grant_id_nonce_or_review_already_issued');
      }
      const consumedGrantIds = ledger.events
        .filter((event) => event.event === 'AUTHORIZATION.GRANT_CONSUMED')
        .map((event) => event.grantId);
      const consumedNonces = ledger.events.some((event) =>
        event.event === 'AUTHORIZATION.GRANT_CONSUMED' && event.nonceHash === nonceHash)
        ? [input.grant.nonce] : [];

      let evidenceGate;
      try {
        evidenceGate = await evidenceGateVerifier({
          db,
          expectedSubject: Object.freeze({ ...derivedSubject }),
          now: new Date(now.getTime()),
        });
      } catch {
        return failClosed('EVIDENCE_GATE_UNAVAILABLE',
          'trusted_recovery_evidence_verification_failed');
      }
      if (!isRecord(evidenceGate)) {
        return failClosed('EVIDENCE_GATE_UNAVAILABLE',
          'trusted_recovery_evidence_verifier_returned_invalid_result');
      }
      const validation = evaluateHumanAuthorizationGrant({
        grant: input.grant,
        expectedSubject: derivedSubject,
        evidenceGate,
        nowMs: now.getTime(),
        consumedGrantIds,
        consumedNonces,
      });
      if (validation.status !== 'HUMAN_AUTHORIZATION_VALIDATED') return validation;
      if (input.grant.issuedAtMs !== now.getTime()
        || input.grant.expiresAtMs <= now.getTime()
        || input.grant.expiresAtMs - input.grant.issuedAtMs > MAX_GRANT_LIFETIME_MS
        || (ledger.events.length > 0
          && now.getTime() < ledger.events[ledger.events.length - 1].occurredAtMs)) {
        return failClosed('GRANT_EXPIRED_OR_INVALID_TIME', 'grant_must_use_current_server_time_and_valid_expiry');
      }

      const record = await createEventRecord({
        grantId: input.grant.grantId,
        event: 'AUTHORIZATION.GRANT_ISSUED',
        operation: 'RECOVERY_REQUEUE',
        decision: 'APPROVE',
        effectDecision: 'NOT_APPLIED',
        nonceHash,
        subjectHash: await sha256(JSON.stringify(canonicalSubject(derivedSubject)), cryptoApi),
        taskId: derivedSubject.taskId,
        attemptId: derivedSubject.attemptId,
        fencingToken: derivedSubject.fencingToken,
        effectKeyHash: derivedSubject.effectKeyHash,
        authorizationEvidenceHash: input.grant.authorizationEvidenceHash,
        ownerEventId: source.owner_event_id,
        ownerRecordHash: source.owner_record_hash,
        reviewEventId: source.review_event_id,
        reviewRecordHash: source.review_record_hash,
        ownerPrincipalHash: source.owner_principal_hash,
        reviewerPrincipalHash: source.reviewer_principal_hash,
        actorPrincipalHash: identity.ownerPrincipalHash,
        issuedAtMs: input.grant.issuedAtMs,
        expiresAtMs: input.grant.expiresAtMs,
        occurredAtMs: input.grant.issuedAtMs,
      }, ledger.head.head_hash, cryptoApi);

      if (!await appendRecord(db, record)) {
        return failClosed('AUTHORIZATION_LEDGER_CONFLICT',
          'authorization_grant_append_conflict_or_transition_rejected');
      }
      return Object.freeze({
        status: 'HUMAN_AUTHORIZATION_PERSISTED',
        reasonCode: 'authorization_persisted_but_not_executable',
        grantId: record.grantId,
        expiresAtMs: record.expiresAtMs,
        eventId: record.eventId,
        recordHash: record.recordHash,
        blocked: true,
        manualReviewRequired: true,
        authorizationDecisionValidated: true,
        authorizationDecisionPersisted: true,
        executionPermitted: false,
        requeueEligible: false,
        sideEffects: false,
        automaticRetry: false,
      });
    },

    async consumeGrant(input) {
      return finalizeGrant(input, 'AUTHORIZATION.GRANT_CONSUMED');
    },

    async revokeGrant(input) {
      return finalizeGrant(input, 'AUTHORIZATION.GRANT_REVOKED');
    },
  });

  async function finalizeGrant(input, eventType) {
    if (!exactKeys(input, ['grantId', 'expectedSubject', 'accessToken'])
      || typeof input.grantId !== 'string' || !exactKeys(input.expectedSubject, SUBJECT_FIELDS)) {
      return failClosed('INVALID_GRANT_INPUT', 'authorization_terminal_input_schema_invalid');
    }
    const now = await currentTime();
    const identity = await verifyOwner(input.accessToken, now);
    if (!identity) return failClosed('IDENTITY_INVALID', 'owner_access_identity_invalid');
    const ledger = await inspectD1HumanAuthorizationLedger(db, { cryptoApi });
    if (!ledger.valid) {
      return failClosed('AUTHORIZATION_LEDGER_UNAVAILABLE',
        'authorization_ledger_integrity_not_verified');
    }
    const { issued, terminal } = activeGrant(ledger.events, input.grantId);
    if (!issued || terminal) {
      return failClosed('GRANT_NOT_ACTIVE', 'grant_missing_consumed_or_revoked');
    }
    if (issued.ownerPrincipalHash !== identity.ownerPrincipalHash) {
      return failClosed('IDENTITY_INVALID', 'grant_owner_identity_mismatch');
    }
    const expectedSubjectHash = await sha256(
      JSON.stringify(canonicalSubject(input.expectedSubject)), cryptoApi,
    );
    if (issued.subjectHash !== expectedSubjectHash) {
      return failClosed('SUBJECT_MISMATCH', 'authorization_subject_hash_mismatch');
    }
    if (ledger.events.length > 0
      && now.getTime() < ledger.events[ledger.events.length - 1].occurredAtMs) {
      return failClosed('AUTHORIZATION_LEDGER_CLOCK_INVALID', 'authorization_ledger_clock_regression');
    }
    if (eventType === 'AUTHORIZATION.GRANT_CONSUMED' && now.getTime() >= issued.expiresAtMs) {
      return failClosed('GRANT_EXPIRED', 'grant_expired_before_consumption');
    }

    const fields = {};
    for (const field of RECORD_FIELDS) {
      if (field !== 'protocol' && field !== 'eventId'
        && field !== 'event' && field !== 'previousHash') fields[field] = issued[field];
    }
    fields.event = eventType;
    fields.actorPrincipalHash = identity.ownerPrincipalHash;
    fields.occurredAtMs = now.getTime();
    const record = await createEventRecord(fields, ledger.head.head_hash, cryptoApi);
    if (!await appendRecord(db, record)) {
      return failClosed('AUTHORIZATION_LEDGER_CONFLICT',
        'authorization_terminal_transition_conflict_or_already_finalized');
    }
    return Object.freeze({
      status: eventType === 'AUTHORIZATION.GRANT_CONSUMED'
        ? 'HUMAN_AUTHORIZATION_CONSUMED' : 'HUMAN_AUTHORIZATION_REVOKED',
      reasonCode: eventType === 'AUTHORIZATION.GRANT_CONSUMED'
        ? 'authorization_consumed_without_execution' : 'authorization_revoked_without_execution',
      grantId: record.grantId,
      eventId: record.eventId,
      recordHash: record.recordHash,
      blocked: true,
      manualReviewRequired: true,
      authorizationDecisionPersisted: true,
      executionPermitted: false,
      requeueEligible: false,
      sideEffects: false,
      automaticRetry: false,
    });
  }
}
