const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const NONCE_PATTERN = /^[a-f0-9]{32,}$/i;
const SUBJECT_FIELDS = Object.freeze([
  'taskId',
  'attemptId',
  'fencingToken',
  'effectKeyHash',
  'ownerAttestationEventId',
  'ownerAttestationRecordHash',
  'independentReviewEventId',
  'independentReviewRecordHash',
  'decision',
  'evidenceHash',
]);
const MAX_GRANT_LIFETIME_MS = 15 * 60 * 1000;
const GRANT_FIELDS = Object.freeze(['grantId', 'operation', 'decision', 'revoked', 'nonce', 'ownerIdentity', 'reviewerIdentity', 'independentReviewActorIdentity', 'authorizationEvidenceHash', 'issuedAtMs', 'expiresAtMs', 'subject']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function blocked(status, reasonCode) {
  return Object.freeze({
    status,
    reasonCode,
    blocked: true,
    manualReviewRequired: true,
    authorizationDecisionValidated: false,
    executionPermitted: false,
    requeueEligible: false,
    sideEffects: false,
    automaticRetry: false,
  });
}

function exactSubject(actual, expected) {
  if (!isRecord(actual) || !isRecord(expected)) return false;
  const actualKeys = Object.keys(actual).sort();
  const expectedActualKeys = [...SUBJECT_FIELDS].sort();
  const expectedKeys = Object.keys(expected).sort();
  if (actualKeys.length !== expectedActualKeys.length
    || actualKeys.some((key, index) => key !== expectedActualKeys[index])
    || expectedKeys.length !== expectedActualKeys.length
    || expectedKeys.some((key, index) => key !== expectedActualKeys[index])) return false;
  return SUBJECT_FIELDS.every((field) => actual[field] === expected[field]);
}

/**
 * Validates a narrowly scoped, short-lived human authorization decision.
 *
 * Replay observations must come from a trusted append-only ledger. This pure
 * evaluator does not persist, consume, revoke, or execute anything. A valid
 * result is a policy validation only, not a durable authorization record.
 *
 * @param {object} input
 * @param {object} input.grant Explicit human grant record.
 * @param {object} input.expectedSubject Exact subject from the verified dossier.
 * @param {object} input.evidenceGate Result of evaluateRecoveryEvidenceGate.
 * @param {number} input.nowMs Deterministic current time in Unix milliseconds.
 * @param {Array<string>} input.consumedGrantIds Trusted previously consumed grant IDs.
 * @param {Array<string>} input.consumedNonces Trusted previously consumed nonces.
 */
export function evaluateHumanAuthorizationGrant({
  grant,
  expectedSubject,
  evidenceGate,
  nowMs,
  consumedGrantIds,
  consumedNonces,
} = {}) {
  if (!isRecord(grant) || !isRecord(expectedSubject) || !isRecord(evidenceGate)
    || !Number.isSafeInteger(nowMs) || !Array.isArray(consumedGrantIds)
    || !Array.isArray(consumedNonces)) {
    return blocked('INVALID_GRANT_INPUT', 'authorization_grant_input_or_replay_context_invalid');
  }

  if (evidenceGate.status !== 'VERIFIED_AWAITING_OWNER_AUTHORIZATION'
    || evidenceGate.blocked !== true
    || evidenceGate.ownerAuthorizationRequired !== true
    || evidenceGate.requeueEligible !== false
    || evidenceGate.executionStarted !== false
    || evidenceGate.sideEffects !== false
    || evidenceGate.automaticRetry !== false) {
    return blocked('EVIDENCE_GATE_NOT_READY', 'verified_evidence_gate_is_not_in_authorization_state');
  }

  const grantKeys = Object.keys(grant).sort();
  const expectedGrantKeys = [...GRANT_FIELDS].sort();
  if (grantKeys.length !== expectedGrantKeys.length
    || grantKeys.some((key, index) => key !== expectedGrantKeys[index])
    || grant.operation !== 'RECOVERY_REQUEUE'
    || grant.decision !== 'APPROVE'
    || grant.revoked !== false
    || typeof grant.grantId !== 'string' || grant.grantId.length < 16
    || !NONCE_PATTERN.test(String(grant.nonce))
    || !exactSubject(grant.subject, expectedSubject)) {
    return blocked('GRANT_INVALID_OR_MISMATCHED', 'grant_scope_identity_decision_or_subject_invalid');
  }

  if (typeof grant.ownerIdentity !== 'string' || grant.ownerIdentity.trim() === ''
    || typeof grant.reviewerIdentity !== 'string' || grant.reviewerIdentity.trim() === ''
    || grant.ownerIdentity === grant.reviewerIdentity
    || grant.reviewerIdentity !== grant.independentReviewActorIdentity) {
    return blocked('IDENTITY_SEPARATION_FAILED', 'owner_and_independent_reviewer_must_be_distinct_and_bound');
  }

  if (!HASH_PATTERN.test(String(grant.authorizationEvidenceHash))
    || grant.authorizationEvidenceHash !== expectedSubject.evidenceHash) {
    return blocked('AUTHORIZATION_EVIDENCE_MISMATCH', 'authorization_evidence_digest_mismatch');
  }

  if (!Number.isSafeInteger(grant.issuedAtMs) || !Number.isSafeInteger(grant.expiresAtMs)
    || grant.issuedAtMs > nowMs || grant.expiresAtMs <= nowMs
    || grant.expiresAtMs <= grant.issuedAtMs
    || grant.expiresAtMs - grant.issuedAtMs > MAX_GRANT_LIFETIME_MS) {
    return blocked('GRANT_EXPIRED_OR_INVALID_TIME', 'grant_time_window_invalid_or_expired');
  }

  if (consumedGrantIds.includes(grant.grantId) || consumedNonces.includes(grant.nonce)) {
    return blocked('GRANT_REPLAY_DETECTED', 'grant_id_or_nonce_already_consumed');
  }

  return Object.freeze({
    status: 'HUMAN_AUTHORIZATION_VALIDATED',
    grantId: grant.grantId,
    operation: grant.operation,
    expiresAtMs: grant.expiresAtMs,
    subject: Object.freeze({ ...grant.subject }),
    blocked: true,
    manualReviewRequired: true,
    authorizationDecisionValidated: true,
    executionPermitted: false,
    requeueEligible: false,
    sideEffects: false,
    automaticRetry: false,
    reasonCode: 'authorization_validated_but_not_persisted_or_executable',
  });
}
