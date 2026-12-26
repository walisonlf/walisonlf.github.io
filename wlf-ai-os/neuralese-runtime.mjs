import { verifyAuditChain } from './audit.mjs';

const MAX_HISTORY_RECORDS = 10_000;
/** @typedef {{taskId: string, state: string, approvalStatus: string, recoveryStatus: string, execution: Readonly<{status: string, startedAt: string | null, endedAt: string | null}>, executionObserved: boolean, reviewRequired: boolean, firstEventAt: string, lastEvent: string, lastEventAt: string, eventCount: number}} TaskSnapshot */
/** @type {readonly string[]} */
const NO_ERRORS = Object.freeze([]);
/** @type {readonly TaskSnapshot[]} */
const NO_TASKS = Object.freeze([]);

const INITIAL_STATES = Object.freeze({
  'TASK.PLANNED': 'READY',
  'TASK.BLOCKED': 'BLOCKED',
  'TASK.DUPLICATE': 'DUPLICATE',
  'APPROVAL.REQUESTED': 'WAITING_APPROVAL',
});

const EVENT_ACTORS = Object.freeze({
  'TASK.PLANNED': Object.freeze(['central']),
  'TASK.BLOCKED': Object.freeze(['central', 'audit']),
  'TASK.DUPLICATE': Object.freeze(['central']),
  'APPROVAL.REQUESTED': Object.freeze(['central']),
  'APPROVAL.GRANTED': Object.freeze(['owner']),
  'APPROVAL.REJECTED': Object.freeze(['owner']),
  'EXECUTION.STARTED': Object.freeze(['system']),
  'EXECUTION.HEARTBEAT': Object.freeze(['system']),
  'EFFECT.RESERVED': Object.freeze(['system']),
  'EFFECT.COMMITTED': Object.freeze(['system']),
  'EFFECT.UNKNOWN': Object.freeze(['system']),
  'EXECUTION.ABANDONED': Object.freeze(['system']),
  'EXECUTION.REVIEW_REQUIRED': Object.freeze(['system']),
  'EXECUTION.SUCCEEDED': Object.freeze(['system']),
  'EXECUTION.FAILED': Object.freeze(['system']),
  'EXECUTION.OWNER_REQUEUE_APPROVED': Object.freeze(['owner']),
  'EFFECT.OWNER_RECONCILED': Object.freeze(['owner']),
  'EFFECT.INDEPENDENTLY_REVIEWED': Object.freeze(['reviewer']),
  'AUDIT.ALERT': Object.freeze(['audit', 'system']),
});

const TRANSITIONS = Object.freeze({
  'APPROVAL.GRANTED': Object.freeze({ from: 'WAITING_APPROVAL', to: 'READY' }),
  'APPROVAL.REJECTED': Object.freeze({ from: 'WAITING_APPROVAL', to: 'BLOCKED' }),
  'EXECUTION.STARTED': Object.freeze({ from: 'READY', to: 'RUNNING' }),
  'EXECUTION.SUCCEEDED': Object.freeze({ from: 'RUNNING', to: 'SUCCEEDED' }),
  'EXECUTION.FAILED': Object.freeze({ from: 'RUNNING', to: 'FAILED' }),
  'EXECUTION.ABANDONED': Object.freeze({ from: 'RUNNING', to: 'BLOCKED' }),
  'EXECUTION.REVIEW_REQUIRED': Object.freeze({ from: 'RUNNING', to: 'BLOCKED' }),
  'EXECUTION.OWNER_REQUEUE_APPROVED': Object.freeze({ from: 'BLOCKED', to: 'READY' }),
});

function invalid(errors) {
  return Object.freeze({
    status: 'invalid',
    valid: false,
    readOnly: true,
    executionStarted: false,
    taskCount: null,
    tasks: NO_TASKS,
    errors: Object.freeze([...new Set(errors)]),
  });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function createTaskState(record) {
  const isApproval = record.event === 'APPROVAL.REQUESTED';
  return {
    taskId: record.taskId,
    state: INITIAL_STATES[record.event],
    approvalStatus: isApproval ? 'pending'
      : (record.event === 'TASK.PLANNED' ? 'not_required' : 'unknown'),
    recoveryStatus: 'NONE',
    execution: {
      status: 'not_observed',
      startedAt: null,
      endedAt: null,
    },
    reviewRequired: false,
    firstEventAt: record.occurredAt,
    lastEvent: record.event,
    lastEventAt: record.occurredAt,
    eventCount: 1,
  };
}

function applyRecord(task, record) {
  const allowedActors = Object.prototype.hasOwnProperty.call(EVENT_ACTORS, record.event)
    ? EVENT_ACTORS[record.event]
    : null;
  if (!allowedActors || !allowedActors.includes(record.actor)) return 'unauthorized_event_actor';

  if (Date.parse(record.occurredAt) < Date.parse(task.lastEventAt)) {
    return 'task_event_time_regression';
  }

  if (['EXECUTION.HEARTBEAT', 'EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN'].includes(record.event)) {
    if (task.state !== 'RUNNING') return 'lease_event_without_running_task';
  } else if (record.event === 'AUDIT.ALERT') {
    if (task.reviewRequired) return 'duplicate_audit_alert';
    task.reviewRequired = true;
    task.state = 'REVIEW_REQUIRED';
    task.recoveryStatus = 'REVIEW_REQUIRED';
  } else if (record.event === 'EFFECT.OWNER_RECONCILED') {
    if (task.state !== 'BLOCKED' || task.recoveryStatus !== 'REVIEW_REQUIRED' || !task.reviewRequired) {
      return 'owner_effect_reconciliation_without_review_task';
    }
  } else if (record.event === 'EFFECT.INDEPENDENTLY_REVIEWED') {
    if (task.state !== 'BLOCKED' || task.recoveryStatus !== 'REVIEW_REQUIRED' || !task.reviewRequired) {
      return 'independent_effect_review_without_review_task';
    }
  } else {
    const transition = Object.prototype.hasOwnProperty.call(TRANSITIONS, record.event)
      ? TRANSITIONS[record.event]
      : null;
    if (!transition || task.state !== transition.from) return 'invalid_task_state_transition';

    task.state = transition.to;
    if (record.event === 'APPROVAL.GRANTED') task.approvalStatus = 'approved';
    if (record.event === 'APPROVAL.REJECTED') task.approvalStatus = 'rejected';
    if (record.event === 'EXECUTION.STARTED') {
      task.execution.status = 'running';
      task.execution.startedAt = record.occurredAt;
    }
    if (record.event === 'EXECUTION.SUCCEEDED') {
      task.execution.status = 'succeeded';
      task.execution.endedAt = record.occurredAt;
    }
    if (record.event === 'EXECUTION.FAILED') {
      task.execution.status = 'failed';
      task.execution.endedAt = record.occurredAt;
    }
    if (record.event === 'EXECUTION.ABANDONED') {
      task.recoveryStatus = 'RECOVERABLE_NO_EFFECTS';
      task.execution.status = 'abandoned';
      task.execution.endedAt = record.occurredAt;
    }
    if (record.event === 'EXECUTION.REVIEW_REQUIRED') {
      task.recoveryStatus = 'REVIEW_REQUIRED';
      task.reviewRequired = true;
      task.execution.status = 'review_required';
      task.execution.endedAt = record.occurredAt;
    }
    if (record.event === 'EXECUTION.OWNER_REQUEUE_APPROVED') {
      if (task.recoveryStatus !== 'RECOVERABLE_NO_EFFECTS' || task.reviewRequired) {
        return 'owner_requeue_without_recoverable_task';
      }
      task.recoveryStatus = 'NONE';
      task.reviewRequired = false;
      task.execution.status = 'requeued';
    }
  }

  task.lastEvent = record.event;
  task.lastEventAt = record.occurredAt;
  task.eventCount += 1;
  return null;
}

function snapshotTask(task) {
  return Object.freeze({
    taskId: task.taskId,
    state: task.state,
    approvalStatus: task.approvalStatus,
    recoveryStatus: task.recoveryStatus,
    execution: Object.freeze({ ...task.execution }),
    executionObserved: task.execution.status !== 'not_observed',
    reviewRequired: task.reviewRequired,
    firstEventAt: task.firstEventAt,
    lastEvent: task.lastEvent,
    lastEventAt: task.lastEventAt,
    eventCount: task.eventCount,
  });
}

/**
 * Interpreta uma cadeia global WLF-AUDIT já carregada, produzindo snapshots
 * determinísticos por tarefa. Não consulta armazenamento, não grava dados e
 * não executa tarefas. Eventos EXECUTION.* são apenas estados observados.
 *
 * A entrada deve estar na ordem original da cadeia SHA-256.
 */
export function interpretNeuraleseHistory(records) {
  if (!Array.isArray(records)) return invalid(['history_not_array']);
  if (records.length > MAX_HISTORY_RECORDS) return invalid(['history_too_large']);

  const audit = verifyAuditChain(records);
  if (!audit.valid) return invalid(audit.errors.map((error) => 'audit_chain:' + error));

  const states = new Map();

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    if (!isRecord(record)) return invalid(['invalid_record:' + index]);

    if (Object.prototype.hasOwnProperty.call(INITIAL_STATES, record.event)) {
      if (states.has(record.taskId)) return invalid(['duplicate_task_initial_event:' + index]);
      const allowedActors = EVENT_ACTORS[record.event];
      if (!allowedActors.includes(record.actor)) return invalid(['unauthorized_event_actor:' + index]);
      states.set(record.taskId, createTaskState(record));
      continue;
    }

    const task = states.get(record.taskId);
    if (!task) return invalid(['task_event_without_initial_state:' + index]);

    const error = applyRecord(task, record);
    if (error) return invalid([error + ':' + index]);
  }

  const tasks = Object.freeze([...states.values()].map(snapshotTask));
  return Object.freeze({
    status: 'valid',
    valid: true,
    readOnly: true,
    executionStarted: false,
    taskCount: tasks.length,
    executionObservedCount: tasks.filter((task) => task.executionObserved).length,
    reviewRequiredCount: tasks.filter((task) => task.reviewRequired).length,
    tasks,
    errors: NO_ERRORS,
  });
}
