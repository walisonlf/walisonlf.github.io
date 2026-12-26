const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function isDateTime(value) {
  return typeof value === 'string'
    && DATE_PATTERN.test(value)
    && Number.isFinite(Date.parse(value));
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Creates the immutable WLF-AUDIT/1.2 owner-requeue event. The owner identity
 * is a digest produced only after Cloudflare Access JWT signature/claim checks.
 */
export async function createD1AuditRecordV12(input, previousHash, cryptoApi = globalThis.crypto) {
  const allowedKeys = new Set([
    'taskId', 'attemptId', 'fencingToken', 'nextFencingToken',
    'ownerPrincipalHash', 'effectCount', 'occurredAt',
  ]);
  if (input === null || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).some((key) => !allowedKeys.has(key))) {
    throw new TypeError('invalid_d1_audit_v12_input');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  const record = {
    protocol: 'WLF-AUDIT/1.2',
    eventId: cryptoApi.randomUUID(),
    taskId: input.taskId,
    event: 'EXECUTION.OWNER_REQUEUE_APPROVED',
    actor: 'owner',
    decision: 'REQUEUE_APPROVED',
    reasonCode: 'owner_requeue_approved',
    occurredAt: input.occurredAt,
    previousHash,
    attemptId: input.attemptId,
    fencingToken: input.fencingToken,
    nextFencingToken: input.nextFencingToken,
    ownerPrincipalHash: input.ownerPrincipalHash,
    effectCount: input.effectCount,
  };

  if (!UUID_PATTERN.test(String(record.eventId))
    || !UUID_PATTERN.test(String(record.taskId))
    || !UUID_PATTERN.test(String(record.attemptId))
    || !Number.isSafeInteger(record.fencingToken) || record.fencingToken < 1
    || !Number.isSafeInteger(record.nextFencingToken)
    || record.nextFencingToken !== record.fencingToken + 1
    || !HASH_PATTERN.test(String(record.ownerPrincipalHash))
    || record.effectCount !== 0
    || !isDateTime(record.occurredAt)
    || (previousHash !== null && !HASH_PATTERN.test(String(previousHash)))) {
    throw new TypeError('invalid_d1_audit_v12_record');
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
    attemptId: record.attemptId,
    fencingToken: record.fencingToken,
    nextFencingToken: record.nextFencingToken,
    ownerPrincipalHash: record.ownerPrincipalHash,
    effectCount: record.effectCount,
  };
  const digest = await cryptoApi.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(digestInput)),
  );
  return Object.freeze({ ...record, recordHash: toHex(digest) });
}
