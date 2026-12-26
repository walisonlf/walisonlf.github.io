const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const EVENT_DECISIONS = Object.freeze({
  'EXECUTION.STARTED': 'STARTED',
  'EXECUTION.HEARTBEAT': 'HEARTBEAT',
  'EFFECT.RESERVED': 'RESERVED',
  'EFFECT.COMMITTED': 'COMMITTED',
  'EFFECT.UNKNOWN': 'UNKNOWN',
  'EXECUTION.ABANDONED': 'ABANDONED',
  'EXECUTION.REVIEW_REQUIRED': 'REVIEW_REQUIRED',
  'EXECUTION.SUCCEEDED': 'SUCCEEDED',
  'EXECUTION.FAILED': 'FAILED',
});

const EVENT_REASONS = Object.freeze({
  'EXECUTION.STARTED': 'execution_started',
  'EXECUTION.HEARTBEAT': 'execution_heartbeat',
  'EFFECT.RESERVED': 'effect_reserved',
  'EFFECT.COMMITTED': 'effect_committed',
  'EFFECT.UNKNOWN': 'effect_unknown',
  'EXECUTION.ABANDONED': 'execution_abandoned',
  'EXECUTION.REVIEW_REQUIRED': 'execution_review_required',
  'EXECUTION.SUCCEEDED': 'execution_succeeded',
  'EXECUTION.FAILED': 'execution_failed',
});

const EFFECT_EVENTS = new Set(['EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDateTime(value) {
  return typeof value === 'string'
    && DATE_PATTERN.test(value)
    && Number.isFinite(Date.parse(value));
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Builds a WLF-AUDIT/1.1 record for a lease transition.
 * Attempt, fencing token and effect key (when present) are included in the digest.
 */
export async function createD1AuditRecordV11(input, previousHash, cryptoApi = globalThis.crypto) {
  const allowedKeys = new Set([
    'taskId', 'event', 'actor', 'decision', 'reasonCode', 'occurredAt',
    'attemptId', 'fencingToken', 'effectKey',
  ]);
  if (!isRecord(input) || Object.keys(input).some((key) => !allowedKeys.has(key))) {
    throw new TypeError('invalid_d1_audit_v11_input');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  const record = {
    protocol: 'WLF-AUDIT/1.1',
    eventId: cryptoApi.randomUUID(),
    taskId: input.taskId,
    event: input.event,
    actor: input.actor,
    decision: input.decision,
    reasonCode: input.reasonCode,
    occurredAt: input.occurredAt,
    previousHash,
    attemptId: input.attemptId,
    fencingToken: input.fencingToken,
    effectKey: input.effectKey ?? null,
  };

  const effectEvent = EFFECT_EVENTS.has(record.event);
  if (!UUID_PATTERN.test(String(record.eventId))
    || !UUID_PATTERN.test(String(record.taskId))
    || !UUID_PATTERN.test(String(record.attemptId))
    || !Number.isSafeInteger(record.fencingToken) || record.fencingToken < 1
    || record.actor !== 'system'
    || EVENT_DECISIONS[record.event] !== record.decision
    || EVENT_REASONS[record.event] !== record.reasonCode
    || !isDateTime(record.occurredAt)
    || (previousHash !== null && !HASH_PATTERN.test(String(previousHash)))
    || (effectEvent && !EFFECT_KEY_PATTERN.test(String(record.effectKey ?? '')))
    || (!effectEvent && record.effectKey !== null)) {
    throw new TypeError('invalid_d1_audit_v11_record');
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
    effectKey: record.effectKey,
  };
  const digest = await cryptoApi.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(digestInput)),
  );

  return Object.freeze({ ...record, recordHash: toHex(digest) });
}
