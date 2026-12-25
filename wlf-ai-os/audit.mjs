import { createHash, randomUUID } from 'node:crypto';
import { AGENT_IDS } from './protocol.mjs';

export const AUDIT_PROTOCOL = 'WLF-AUDIT/1.0';

export const AUDIT_EVENTS = Object.freeze([
  'TASK.PLANNED',
  'TASK.BLOCKED',
  'TASK.DUPLICATE',
  'APPROVAL.REQUESTED',
  'APPROVAL.GRANTED',
  'APPROVAL.REJECTED',
  'EXECUTION.STARTED',
  'EXECUTION.SUCCEEDED',
  'EXECUTION.FAILED',
  'AUDIT.ALERT',
]);

const DECISIONS = new Set([
  'READY', 'BLOCK', 'DUPLICATE', 'WAITING_APPROVAL', 'APPROVED',
  'REJECTED', 'STARTED', 'SUCCEEDED', 'FAILED', 'ALERT',
]);
const REASON_CODES = new Set([
  'within_autonomy_policy',
  'human_approval_required',
  'unknown_action_fail_closed',
  'risk_cannot_be_downgraded',
  'insufficient_evidence',
  'approval_must_come_from_human_owner',
  'invalid_task_envelope',
  'idempotency_key_already_seen',
  'unexpected_task_field',
  'invalid_task_input',
  'unknown_action_or_route',
  'invalid_clock',
  'invalid_evidence_list',
  'invalid_idempotency_ledger',
  'approval_granted',
  'approval_rejected',
  'execution_started',
  'execution_succeeded',
  'execution_failed',
  'manual_audit_alert',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const RECORD_KEYS = Object.freeze([
  'protocol', 'eventId', 'taskId', 'event', 'actor', 'decision',
  'reasonCode', 'occurredAt', 'previousHash', 'recordHash',
]);
const INPUT_KEYS = new Set([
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
});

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

function recordBase(record) {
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

/**
 * Cria um registro de auditoria sem texto livre, payload ou dados de cliente.
 * A persistência deve ser feita por um adaptador privado e autenticado.
 *
 * @param {{eventId?: string, taskId: string, event: string, actor: string, decision: string, reasonCode: string, occurredAt?: string, previousHash?: string | null}} input
 */
export function createAuditRecord(input) {
  if (!isRecord(input)) throw new TypeError('audit_input_must_be_object');
  if (Object.keys(input).some((key) => !INPUT_KEYS.has(key))) {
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

  return Object.freeze({
    ...record,
    recordHash: digest(record),
  });
}

/**
 * Verifica uma cadeia já carregada pelo adaptador de armazenamento.
 * A função não lê nem grava em banco de dados.
 *
 * @param {Array<object>} records
 */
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

    if (Object.keys(record).length !== RECORD_KEYS.length
      || RECORD_KEYS.some((key) => !(key in record))) {
      errors.push('invalid_record_shape:' + index);
      return;
    }

    const base = recordBase(record);
    const expectedHash = digest(base);
    const validFields = record.protocol === AUDIT_PROTOCOL
      && UUID_PATTERN.test(String(record.eventId ?? ''))
      && UUID_PATTERN.test(String(record.taskId ?? ''))
      && AUDIT_EVENTS.includes(record.event)
      && [...AGENT_IDS, 'system'].includes(record.actor)
      && DECISIONS.has(record.decision)
      && EVENT_DECISIONS[record.event] === record.decision
      && REASON_CODES.has(record.reasonCode)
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
