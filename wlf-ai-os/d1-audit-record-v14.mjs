const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]{1,3})?Z$/;
const REASONS = Object.freeze({
  CONFIRMED: 'effect_review_confirmed',
  CHALLENGED: 'effect_review_challenged',
});

function isDateTime(value) {
  return typeof value === 'string' && DATE_PATTERN.test(value) && Number.isFinite(Date.parse(value));
}
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Builds a WLF-AUDIT/1.4 independent reviewer attestation. */
export async function createD1AuditRecordV14(input, previousHash, cryptoApi = globalThis.crypto) {
  const allowedKeys = new Set([
    'taskId', 'attemptId', 'fencingToken', 'effectKey', 'targetEventId',
    'targetRecordHash', 'ownerPrincipalHash', 'reviewerPrincipalHash',
    'evidenceHash', 'evidenceKind', 'decision', 'occurredAt',
  ]);
  if (input === null || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).some((key) => !allowedKeys.has(key))) {
    throw new TypeError('invalid_d1_audit_v14_input');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  const record = {
    protocol: 'WLF-AUDIT/1.4',
    eventId: cryptoApi.randomUUID(),
    taskId: input.taskId,
    event: 'EFFECT.INDEPENDENTLY_REVIEWED',
    actor: 'reviewer',
    decision: input.decision,
    reasonCode: REASONS[input.decision],
    occurredAt: input.occurredAt,
    previousHash,
    attemptId: input.attemptId,
    fencingToken: input.fencingToken,
    effectKey: input.effectKey,
    targetEventId: input.targetEventId,
    targetRecordHash: input.targetRecordHash,
    ownerPrincipalHash: input.ownerPrincipalHash,
    reviewerPrincipalHash: input.reviewerPrincipalHash,
    evidenceHash: input.evidenceHash,
    evidenceKind: input.evidenceKind,
  };

  if (!UUID_PATTERN.test(String(record.eventId))
    || !UUID_PATTERN.test(String(record.taskId))
    || !UUID_PATTERN.test(String(record.attemptId))
    || !UUID_PATTERN.test(String(record.targetEventId))
    || !Number.isSafeInteger(record.fencingToken) || record.fencingToken < 1
    || typeof record.effectKey !== 'string' || !EFFECT_KEY_PATTERN.test(record.effectKey)
    || !HASH_PATTERN.test(String(record.targetRecordHash))
    || !HASH_PATTERN.test(String(record.ownerPrincipalHash))
    || !HASH_PATTERN.test(String(record.reviewerPrincipalHash))
    || record.ownerPrincipalHash === record.reviewerPrincipalHash
    || !HASH_PATTERN.test(String(record.evidenceHash))
    || !['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW'].includes(record.evidenceKind)
    || !Object.prototype.hasOwnProperty.call(REASONS, record.decision)
    || !isDateTime(record.occurredAt)
    || (previousHash !== null && !HASH_PATTERN.test(String(previousHash)))) {
    throw new TypeError('invalid_d1_audit_v14_record');
  }

  const digestInput = {
    protocol: record.protocol, eventId: record.eventId, taskId: record.taskId,
    event: record.event, actor: record.actor, decision: record.decision,
    reasonCode: record.reasonCode, occurredAt: record.occurredAt,
    previousHash: record.previousHash, attemptId: record.attemptId,
    fencingToken: record.fencingToken, effectKey: record.effectKey,
    targetEventId: record.targetEventId, targetRecordHash: record.targetRecordHash,
    ownerPrincipalHash: record.ownerPrincipalHash,
    reviewerPrincipalHash: record.reviewerPrincipalHash,
    evidenceHash: record.evidenceHash, evidenceKind: record.evidenceKind,
  };
  const digest = await cryptoApi.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(digestInput)));
  return Object.freeze({ ...record, recordHash: toHex(digest) });
}
