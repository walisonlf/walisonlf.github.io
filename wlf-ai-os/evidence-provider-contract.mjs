const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,79}$/;
const SIGNATURE_PATTERN = /^[A-Za-z0-9_-]{40,1024}$/;
const DECISIONS = new Set(['APPLIED', 'NOT_APPLIED', 'UNKNOWN']);
const ENVELOPE_KEYS = new Set(['protocol', 'providerId', 'evidenceId', 'issuedAt', 'expiresAt', 'subject', 'signatureAlgorithm', 'signature']);
const SUBJECT_KEYS = new Set([
  'taskId', 'attemptId', 'fencingToken', 'effectKeyHash',
  'ownerAttestationEventId', 'ownerAttestationRecordHash',
  'independentReviewEventId', 'independentReviewRecordHash',
  'decision', 'evidenceHash',
]);

export const EVIDENCE_PROVIDER_PROTOCOL = 'WLF-EVIDENCE/1.0';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function isIsoDate(value) {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}
function hasExactKeys(value, keys) {
  return isRecord(value) && Object.keys(value).length === keys.size
    && Object.keys(value).every((key) => keys.has(key));
}

/** Stable JSON payload with fixed property order; verify signatures over these exact UTF-8 bytes. */
export function buildEvidenceProviderSigningPayload(envelope) {
  if (!isRecord(envelope) || !isRecord(envelope.subject)) {
    throw new TypeError('invalid_evidence_provider_envelope');
  }
  const subject = {};
  for (const key of [
    'taskId', 'attemptId', 'fencingToken', 'effectKeyHash',
    'ownerAttestationEventId', 'ownerAttestationRecordHash',
    'independentReviewEventId', 'independentReviewRecordHash',
    'decision', 'evidenceHash',
  ]) subject[key] = envelope.subject[key];
  return JSON.stringify({
    protocol: envelope.protocol,
    providerId: envelope.providerId,
    evidenceId: envelope.evidenceId,
    issuedAt: envelope.issuedAt,
    expiresAt: envelope.expiresAt,
    subject,
    signatureAlgorithm: envelope.signatureAlgorithm,
  });
}

/**
 * Validates a signed evidence envelope without network access or persistence.
 * A caller-supplied verification flag is never accepted: verifySignature is
 * the only trust boundary and must use provider material pinned by the host.
 * No signature or raw provider payload is stored by this function.
 */
/**
 * @param {object} envelope
 * @param {object} [options]
 * @param {string[]} [options.allowedProviderIds]
 * @param {(input: {providerId: string, algorithm: string, payload: string, signature: string}) => boolean | Promise<boolean>} [options.verifySignature]
 * @param {() => Date} [options.clock]
 * @param {number} [options.maxClockSkewMs]
 * @param {number} [options.maxLifetimeMs]
 */
export async function normalizeEvidenceProviderEnvelope(envelope, {
  allowedProviderIds = [],
  verifySignature,
  clock = () => new Date(),
  maxClockSkewMs = 60_000,
  maxLifetimeMs = 15 * 60_000,
} = {}) {
  const reject = (reason) => Object.freeze({ valid: false, reason });
  if (!hasExactKeys(envelope, ENVELOPE_KEYS)
    || !hasExactKeys(envelope.subject, SUBJECT_KEYS)
    || envelope.protocol !== EVIDENCE_PROVIDER_PROTOCOL
    || typeof envelope.providerId !== 'string'
    || !PROVIDER_ID_PATTERN.test(envelope.providerId)
    || !Array.isArray(allowedProviderIds)
    || !allowedProviderIds.includes(envelope.providerId)
    || !UUID_PATTERN.test(String(envelope.evidenceId))
    || envelope.signatureAlgorithm !== 'Ed25519'
    || typeof envelope.signature !== 'string'
    || !SIGNATURE_PATTERN.test(envelope.signature)
    || typeof verifySignature !== 'function'
    || !Number.isSafeInteger(maxClockSkewMs) || maxClockSkewMs < 0
    || !Number.isSafeInteger(maxLifetimeMs) || maxLifetimeMs < 1) {
    return reject('invalid_or_untrusted_provider_envelope');
  }
  const subject = envelope.subject;
  if (!UUID_PATTERN.test(String(subject.taskId))
    || !UUID_PATTERN.test(String(subject.attemptId))
    || !Number.isSafeInteger(subject.fencingToken) || subject.fencingToken < 1
    || !HASH_PATTERN.test(String(subject.effectKeyHash))
    || !UUID_PATTERN.test(String(subject.ownerAttestationEventId))
    || !HASH_PATTERN.test(String(subject.ownerAttestationRecordHash))
    || !UUID_PATTERN.test(String(subject.independentReviewEventId))
    || !HASH_PATTERN.test(String(subject.independentReviewRecordHash))
    || !DECISIONS.has(subject.decision)
    || !HASH_PATTERN.test(String(subject.evidenceHash))) {
    return reject('invalid_provider_subject_binding');
  }
  if (!isIsoDate(envelope.issuedAt) || !isIsoDate(envelope.expiresAt)) {
    return reject('invalid_provider_evidence_timestamps');
  }
  const now = clock();
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    return reject('invalid_verification_clock');
  }
  const issuedAt = Date.parse(envelope.issuedAt);
  const expiresAt = Date.parse(envelope.expiresAt);
  if (issuedAt > now.getTime() + maxClockSkewMs
    || expiresAt <= now.getTime()
    || expiresAt <= issuedAt
    || expiresAt - issuedAt > maxLifetimeMs) {
    return reject('provider_evidence_expired_or_outside_time_window');
  }
  const payload = buildEvidenceProviderSigningPayload(envelope);
  let signatureValid = false;
  try {
    signatureValid = await verifySignature(Object.freeze({
      providerId: envelope.providerId,
      algorithm: envelope.signatureAlgorithm,
      payload,
      signature: envelope.signature,
    })) === true;
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) return reject('provider_signature_invalid');

  const normalizedSubject = Object.freeze({
    taskId: subject.taskId,
    attemptId: subject.attemptId,
    fencingToken: subject.fencingToken,
    effectKeyHash: subject.effectKeyHash,
    ownerAttestationEventId: subject.ownerAttestationEventId,
    ownerAttestationRecordHash: subject.ownerAttestationRecordHash,
    independentReviewEventId: subject.independentReviewEventId,
    independentReviewRecordHash: subject.independentReviewRecordHash,
    decision: subject.decision,
    evidenceHash: subject.evidenceHash,
  });
  return Object.freeze({
    valid: true,
    evidence: Object.freeze({
      protocol: EVIDENCE_PROVIDER_PROTOCOL,
      providerId: envelope.providerId,
      evidenceId: envelope.evidenceId,
      idempotencyKey: envelope.providerId + ':' + envelope.evidenceId,
      issuedAt: envelope.issuedAt,
      expiresAt: envelope.expiresAt,
      subject: normalizedSubject,
    }),
  });
}
