import { createHash, randomUUID } from 'node:crypto';
import { AGENT_IDS } from './protocol.mjs';

export const AUDIT_PROTOCOL = 'WLF-AUDIT/1.0';
export const AUDIT_PROTOCOL_V11 = 'WLF-AUDIT/1.1';
export const AUDIT_PROTOCOL_V12 = 'WLF-AUDIT/1.2';
export const AUDIT_PROTOCOL_V13 = 'WLF-AUDIT/1.3';
export const AUDIT_PROTOCOL_V14 = 'WLF-AUDIT/1.4';

export const AUDIT_EVENTS = Object.freeze([
  'TASK.PLANNED', 'TASK.BLOCKED', 'TASK.DUPLICATE',
  'APPROVAL.REQUESTED', 'APPROVAL.GRANTED', 'APPROVAL.REJECTED',
  'EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED', 'AUDIT.ALERT',
]);

export const AUDIT_V11_EVENTS = Object.freeze([
  'EXECUTION.STARTED', 'EXECUTION.HEARTBEAT',
  'EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN',
  'EXECUTION.ABANDONED', 'EXECUTION.REVIEW_REQUIRED',
  'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED',
]);

export const AUDIT_V12_EVENTS = Object.freeze([
  'EXECUTION.OWNER_REQUEUE_APPROVED',
]);
export const AUDIT_V13_EVENTS = Object.freeze(['EFFECT.OWNER_RECONCILED']);
export const AUDIT_V14_EVENTS = Object.freeze(['EFFECT.INDEPENDENTLY_REVIEWED']);

const DECISIONS = new Set([
  'READY', 'BLOCK', 'DUPLICATE', 'WAITING_APPROVAL', 'APPROVED',
  'REJECTED', 'STARTED', 'SUCCEEDED', 'FAILED', 'ALERT',
  'HEARTBEAT', 'RESERVED', 'COMMITTED', 'UNKNOWN', 'ABANDONED', 'REVIEW_REQUIRED',
  'REQUEUE_APPROVED', 'APPLIED', 'NOT_APPLIED', 'UNRESOLVED', 'CONFIRMED', 'CHALLENGED',
]);
const REASON_CODES = new Set([
  'within_autonomy_policy', 'human_approval_required',
  'unknown_action_fail_closed', 'risk_cannot_be_downgraded',
  'insufficient_evidence', 'approval_must_come_from_human_owner',
  'invalid_task_envelope', 'idempotency_key_already_seen',
  'unexpected_task_field', 'invalid_task_input', 'unknown_action_or_route',
  'invalid_clock', 'invalid_evidence_list', 'invalid_idempotency_ledger',
  'approval_granted', 'approval_rejected', 'execution_started',
  'execution_succeeded', 'execution_failed', 'manual_audit_alert',
  'execution_heartbeat', 'effect_reserved', 'effect_committed', 'effect_unknown',
  'execution_abandoned', 'execution_review_required', 'owner_requeue_approved',
  'owner_effect_applied', 'owner_effect_not_applied', 'owner_effect_unresolved',
  'effect_review_confirmed', 'effect_review_challenged',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const RECORD_KEYS_V10 = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision',
  'reasonCode', 'occurredAt', 'previousHash', 'recordHash',
]);
const RECORD_KEYS_V11 = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision',
  'reasonCode', 'occurredAt', 'previousHash', 'attemptId',
  'fencingToken', 'effectKey', 'recordHash',
]);
const RECORD_KEYS_V12 = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision',
  'reasonCode', 'occurredAt', 'previousHash', 'attemptId',
  'fencingToken', 'nextFencingToken', 'ownerPrincipalHash', 'effectCount', 'recordHash',
]);
const RECORD_KEYS_V13 = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision', 'reasonCode',
  'occurredAt', 'previousHash', 'attemptId', 'fencingToken', 'effectKey',
  'ownerPrincipalHash', 'evidenceHash', 'evidenceKind', 'reconciliationNo', 'recordHash',
]);
const RECORD_KEYS_V14 = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision', 'reasonCode',
  'occurredAt', 'previousHash', 'attemptId', 'fencingToken', 'effectKey',
  'targetEventId', 'targetRecordHash', 'ownerPrincipalHash', 'reviewerPrincipalHash',
  'evidenceHash', 'evidenceKind', 'recordHash',
]);
const INPUT_KEYS_V10 = new Set([
  'eventId', 'taskId', 'event', 'actor', 'decision',
  'reasonCode', 'occurredAt', 'previousHash',
]);

const EVENT_DECISIONS = Object.freeze({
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
  'EXECUTION.HEARTBEAT': 'HEARTBEAT',
  'EFFECT.RESERVED': 'RESERVED',
  'EFFECT.COMMITTED': 'COMMITTED',
  'EFFECT.UNKNOWN': 'UNKNOWN',
  'EXECUTION.ABANDONED': 'ABANDONED',
  'EXECUTION.REVIEW_REQUIRED': 'REVIEW_REQUIRED',
  'EXECUTION.OWNER_REQUEUE_APPROVED': 'REQUEUE_APPROVED',
});
const EVENT_REASONS_V11 = Object.freeze({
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
const EVENT_REASONS_V12 = Object.freeze({
  'EXECUTION.OWNER_REQUEUE_APPROVED': 'owner_requeue_approved',
});
const EVENT_REASONS_V13 = Object.freeze({
  'EFFECT.OWNER_RECONCILED': Object.freeze({
    APPLIED: 'owner_effect_applied',
    NOT_APPLIED: 'owner_effect_not_applied',
    UNRESOLVED: 'owner_effect_unresolved',
  }),
});
const EVENT_REASONS_V14 = Object.freeze({
  'EFFECT.INDEPENDENTLY_REVIEWED': Object.freeze({
    CONFIRMED: 'effect_review_confirmed',
    CHALLENGED: 'effect_review_challenged',
  }),
});
const EFFECT_EVENTS = new Set(['EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN']);

function recordBaseV12(record) {
  return {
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
}

function recordBaseV13(record) {
  return {
    protocol: record.protocol, eventId: record.eventId, taskId: record.taskId,
    event: record.event, actor: record.actor, decision: record.decision,
    reasonCode: record.reasonCode, occurredAt: record.occurredAt,
    previousHash: record.previousHash, attemptId: record.attemptId,
    fencingToken: record.fencingToken, effectKey: record.effectKey,
    ownerPrincipalHash: record.ownerPrincipalHash, evidenceHash: record.evidenceHash,
    evidenceKind: record.evidenceKind, reconciliationNo: record.reconciliationNo,
  };
}

function recordBaseV14(record) {
  return {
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
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDateTime(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function digest(recordBase) {
  return createHash('sha256').update(JSON.stringify(recordBase), 'utf8').digest('hex');
}

function recordBaseV10(record) {
  return {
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
}

function recordBaseV11(record) {
  return {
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
}

/** Creates a legacy WLF-AUDIT/1.0 record without free text or client data. */
export function createAuditRecord(input) {
  if (!isRecord(input)) throw new TypeError('audit_input_must_be_object');
  if (Object.keys(input).some((key) => !INPUT_KEYS_V10.has(key))) {
    throw new TypeError('audit_input_contains_unexpected_field');
  }

  const occurredAt = input.occurredAt ?? new Date().toISOString();
  const previousHash = input.previousHash ?? null;
  const record = {
    protocol: AUDIT_PROTOCOL,
    eventId: input.eventId ?? randomUUID(),
    taskId: input.taskId,
    event: input.event,
    actor: input.actor,
    decision: input.decision,
    reasonCode: input.reasonCode,
    occurredAt,
    previousHash,
  };

  if (!UUID_PATTERN.test(String(record.eventId))) throw new TypeError('invalid_audit_event_id');
  if (!UUID_PATTERN.test(String(record.taskId))) throw new TypeError('invalid_audit_task_id');
  if (!AUDIT_EVENTS.includes(record.event)) throw new TypeError('invalid_audit_event');
  if (![...AGENT_IDS, 'system'].includes(record.actor)) throw new TypeError('invalid_audit_actor');
  if (!DECISIONS.has(record.decision)) throw new TypeError('invalid_audit_decision');
  if (EVENT_DECISIONS[record.event] !== record.decision) throw new TypeError('audit_event_decision_mismatch');
  if (!REASON_CODES.has(record.reasonCode)) throw new TypeError('invalid_audit_reason_code');
  if (!isDateTime(record.occurredAt)) throw new TypeError('invalid_audit_timestamp');
  if (record.previousHash !== null && !HASH_PATTERN.test(String(record.previousHash))) {
    throw new TypeError('invalid_previous_audit_hash');
  }

  return Object.freeze({ ...record, recordHash: digest(recordBaseV10(record)) });
}

/** Verifies a mixed, append-only WLF-AUDIT/1.0 + 1.1 + 1.2 chain. */
export function verifyAuditChain(records) {
  const errors = [];
  if (!Array.isArray(records)) return { valid: false, errors: ['audit_chain_not_array'] };

  const seen = new Set();
  let expectedPreviousHash = null;

  records.forEach((record, index) => {
    if (!isRecord(record)) {
      errors.push('invalid_record:' + index);
      return;
    }

    const isV10 = record.protocol === AUDIT_PROTOCOL;
    const isV11 = record.protocol === AUDIT_PROTOCOL_V11;
    const isV12 = record.protocol === AUDIT_PROTOCOL_V12;
    const isV13 = record.protocol === AUDIT_PROTOCOL_V13;
    const isV14 = record.protocol === AUDIT_PROTOCOL_V14;
    const expectedKeys = isV10 ? RECORD_KEYS_V10
      : isV11 ? RECORD_KEYS_V11
        : isV12 ? RECORD_KEYS_V12
          : isV13 ? RECORD_KEYS_V13
            : isV14 ? RECORD_KEYS_V14 : null;
    if (!expectedKeys || Object.keys(record).length !== expectedKeys.length
      || expectedKeys.some((key) => !(key in record))) {
      errors.push('invalid_record_shape:' + index);
      return;
    }

    const base = isV10 ? recordBaseV10(record)
      : isV11 ? recordBaseV11(record)
        : isV12 ? recordBaseV12(record)
          : isV13 ? recordBaseV13(record) : recordBaseV14(record);
    const expectedHash = digest(base);
    const allowedEvents = isV10 ? AUDIT_EVENTS
      : isV11 ? AUDIT_V11_EVENTS
        : isV12 ? AUDIT_V12_EVENTS
          : isV13 ? AUDIT_V13_EVENTS : AUDIT_V14_EVENTS;
    const metadataValid = isV10
      || (isV11
        && UUID_PATTERN.test(String(record.attemptId ?? ''))
        && Number.isSafeInteger(record.fencingToken) && record.fencingToken >= 1
        && (EFFECT_EVENTS.has(record.event)
          ? typeof record.effectKey === 'string' && EFFECT_KEY_PATTERN.test(record.effectKey)
          : record.effectKey === null))
      || (isV12
        && UUID_PATTERN.test(String(record.attemptId ?? ''))
        && Number.isSafeInteger(record.fencingToken) && record.fencingToken >= 1
        && Number.isSafeInteger(record.nextFencingToken)
        && record.nextFencingToken === record.fencingToken + 1
        && HASH_PATTERN.test(String(record.ownerPrincipalHash ?? ''))
        && record.effectCount === 0)
      || (isV13
        && UUID_PATTERN.test(String(record.attemptId ?? ''))
        && Number.isSafeInteger(record.fencingToken) && record.fencingToken >= 1
        && EFFECT_KEY_PATTERN.test(String(record.effectKey ?? ''))
        && HASH_PATTERN.test(String(record.ownerPrincipalHash ?? ''))
        && HASH_PATTERN.test(String(record.evidenceHash ?? ''))
        && ['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW'].includes(record.evidenceKind)
        && Number.isSafeInteger(record.reconciliationNo) && record.reconciliationNo >= 1)
      || (isV14
        && UUID_PATTERN.test(String(record.attemptId ?? ''))
        && Number.isSafeInteger(record.fencingToken) && record.fencingToken >= 1
        && EFFECT_KEY_PATTERN.test(String(record.effectKey ?? ''))
        && UUID_PATTERN.test(String(record.targetEventId ?? ''))
        && HASH_PATTERN.test(String(record.targetRecordHash ?? ''))
        && HASH_PATTERN.test(String(record.ownerPrincipalHash ?? ''))
        && HASH_PATTERN.test(String(record.reviewerPrincipalHash ?? ''))
        && record.ownerPrincipalHash !== record.reviewerPrincipalHash
        && HASH_PATTERN.test(String(record.evidenceHash ?? ''))
        && ['PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW'].includes(record.evidenceKind));
    const validFields = (isV10 || isV11 || isV12 || isV13 || isV14)
      && UUID_PATTERN.test(String(record.eventId ?? ''))
      && UUID_PATTERN.test(String(record.taskId ?? ''))
      && allowedEvents.includes(record.event)
      && ((isV10 && [...AGENT_IDS, 'system'].includes(record.actor))
        || (isV11 && record.actor === 'system')
        || (isV12 && record.actor === 'owner')
        || (isV13 && record.actor === 'owner')
        || (isV14 && record.actor === 'reviewer'))
      && DECISIONS.has(record.decision)
      && ((isV13
        ? Object.prototype.hasOwnProperty.call(EVENT_REASONS_V13[record.event] ?? {}, record.decision)
        : isV14
          ? Object.prototype.hasOwnProperty.call(EVENT_REASONS_V14[record.event] ?? {}, record.decision)
          : EVENT_DECISIONS[record.event] === record.decision))
      && REASON_CODES.has(record.reasonCode)
      && (isV10
        || (isV11 && EVENT_REASONS_V11[record.event] === record.reasonCode)
        || (isV12 && EVENT_REASONS_V12[record.event] === record.reasonCode)
        || (isV13 && EVENT_REASONS_V13[record.event]?.[record.decision] === record.reasonCode)
        || (isV14 && EVENT_REASONS_V14[record.event]?.[record.decision] === record.reasonCode))
      && metadataValid
      && isDateTime(record.occurredAt)
      && (record.previousHash === null || HASH_PATTERN.test(String(record.previousHash)))
      && HASH_PATTERN.test(String(record.recordHash));

    if (!validFields) errors.push('invalid_record_fields:' + index);
    if (seen.has(record.eventId)) errors.push('duplicate_event_id:' + index);
    if (record.previousHash !== expectedPreviousHash) errors.push('broken_previous_hash:' + index);
    if (record.recordHash !== expectedHash) errors.push('record_hash_mismatch:' + index);

    seen.add(record.eventId);
    expectedPreviousHash = record.recordHash;
  });

  return { valid: errors.length === 0, errors };
}
