import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuditRecord } from '../wlf-ai-os/audit.mjs';
import { interpretNeuraleseHistory } from '../wlf-ai-os/neuralese-runtime.mjs';

const TASK_A = '3d594650-4f31-4a8a-87b5-b7fe8a6b8171';
const TASK_B = '4d594650-4f31-4a8a-87b5-b7fe8a6b8172';

function chain(events: Array<{taskId?: string; event: string; actor: string; decision: string; reasonCode: string; at?: string}>) {
  let previousHash: string | null = null;
  return events.map((event, index) => {
    const record = createAuditRecord({
      taskId: event.taskId ?? TASK_A,
      event: event.event,
      actor: event.actor,
      decision: event.decision,
      reasonCode: event.reasonCode,
      occurredAt: event.at ?? new Date(Date.parse('2026-12-25T12:00:00.000Z') + index * 1000).toISOString(),
      previousHash,
    });
    previousHash = record.recordHash;
    return record;
  });
}

test('runtime: TASK.PLANNED produz READY sem alegar execução observada', () => {
  const records = chain([{
    event: 'TASK.PLANNED', actor: 'central', decision: 'READY',
    reasonCode: 'within_autonomy_policy',
  }]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.executionStarted, false);
  assert.equal(result.taskCount, 1);
  assert.equal(result.tasks[0]!.state, 'READY');
  assert.equal(result.tasks[0]!.execution.status, 'not_observed');
  assert.equal(result.executionObservedCount, 0);
  assert.equal(Object.isFrozen(result.tasks[0]), true);
});

test('runtime: aprovação humana válida move WAITING_APPROVAL para READY', () => {
  const records = chain([
    { event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required' },
    { event: 'APPROVAL.GRANTED', actor: 'owner', decision: 'APPROVED', reasonCode: 'approval_granted' },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.equal(result.tasks[0]!.state, 'READY');
  assert.equal(result.tasks[0]!.approvalStatus, 'approved');
  assert.equal(result.tasks[0]!.eventCount, 2);
  assert.equal(result.executionStarted, false);
});

test('runtime: rejeição humana move WAITING_APPROVAL para BLOCKED', () => {
  const records = chain([
    { event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required' },
    { event: 'APPROVAL.REJECTED', actor: 'owner', decision: 'REJECTED', reasonCode: 'approval_rejected' },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.equal(result.tasks[0]!.state, 'BLOCKED');
  assert.equal(result.tasks[0]!.approvalStatus, 'rejected');
});

test('runtime: eventos de execução só são interpretados após READY e com ator system', () => {
  const records = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
    { event: 'EXECUTION.STARTED', actor: 'system', decision: 'STARTED', reasonCode: 'execution_started' },
    { event: 'EXECUTION.SUCCEEDED', actor: 'system', decision: 'SUCCEEDED', reasonCode: 'execution_succeeded' },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.equal(result.tasks[0]!.state, 'SUCCEEDED');
  assert.equal(result.tasks[0]!.execution.status, 'succeeded');
  assert.equal(result.tasks[0]!.executionObserved, true);
  assert.equal(result.executionObservedCount, 1);
  assert.equal(result.executionStarted, false);
});

test('runtime: bloqueio e duplicidade são estados iniciais terminais', () => {
  const records = chain([
    { event: 'TASK.BLOCKED', actor: 'audit', decision: 'BLOCK', reasonCode: 'unknown_action_fail_closed', taskId: TASK_A },
    { event: 'TASK.DUPLICATE', actor: 'central', decision: 'DUPLICATE', reasonCode: 'idempotency_key_already_seen', taskId: TASK_B },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.deepEqual(result.tasks.map((task) => task.state), ['BLOCKED', 'DUPLICATE']);
  assert.equal(result.executionObservedCount, 0);
});

test('runtime: falha de execução registrada só é aceita após STARTED', () => {
  const records = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
    { event: 'EXECUTION.STARTED', actor: 'system', decision: 'STARTED', reasonCode: 'execution_started' },
    { event: 'EXECUTION.FAILED', actor: 'system', decision: 'FAILED', reasonCode: 'execution_failed' },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, true);
  assert.equal(result.tasks[0]!.state, 'FAILED');
  assert.equal(result.tasks[0]!.execution.status, 'failed');
  assert.equal(result.executionObservedCount, 1);
});

test('runtime: AUDIT.ALERT suspende transições e exige revisão', () => {
  const records = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
    { event: 'AUDIT.ALERT', actor: 'audit', decision: 'ALERT', reasonCode: 'manual_audit_alert' },
    { event: 'EXECUTION.STARTED', actor: 'system', decision: 'STARTED', reasonCode: 'execution_started' },
  ]);
  const result = interpretNeuraleseHistory(records);

  assert.equal(result.valid, false);
  assert.equal(result.tasks.length, 0);
  assert.ok(result.errors[0].startsWith('invalid_task_state_transition:'));
});

test('runtime: eventos fora de ordem ou ator não autorizado falham de forma fechada', () => {
  const approvalBeforeRequest = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
    { event: 'APPROVAL.GRANTED', actor: 'owner', decision: 'APPROVED', reasonCode: 'approval_granted' },
  ]);
  assert.equal(interpretNeuraleseHistory(approvalBeforeRequest).valid, false);

  const approvalByAgent = chain([
    { event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required' },
    { event: 'APPROVAL.GRANTED', actor: 'marketing', decision: 'APPROVED', reasonCode: 'approval_granted' },
  ]);
  assert.equal(interpretNeuraleseHistory(approvalByAgent).valid, false);
});

test('runtime: estado não pode ser criado duas vezes para a mesma tarefa', () => {
  const records = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
    { taskId: TASK_A, event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
  ]);
  const result = interpretNeuraleseHistory(records);
  assert.equal(result.valid, false);
  assert.ok(result.errors[0].startsWith('duplicate_task_initial_event:'));
});

test('runtime: preserva estados de tarefas distintas na ordem da cadeia', () => {
  const records = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy', taskId: TASK_A },
    { event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required', taskId: TASK_B },
  ]);
  const result = interpretNeuraleseHistory(records);
  assert.equal(result.valid, true);
  assert.deepEqual(result.tasks.map((task) => task.taskId), [TASK_A, TASK_B]);
  assert.deepEqual(result.tasks.map((task) => task.state), ['READY', 'WAITING_APPROVAL']);
});

test('runtime: rejeita regressão temporal por tarefa', () => {
  const records = chain([
    { event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required', at: '2026-12-25T12:00:02.000Z' },
    { event: 'APPROVAL.GRANTED', actor: 'owner', decision: 'APPROVED', reasonCode: 'approval_granted', at: '2026-12-25T12:00:01.000Z' },
  ]);
  const result = interpretNeuraleseHistory(records);
  assert.equal(result.valid, false);
  assert.ok(result.errors[0].startsWith('task_event_time_regression:'));
});

test('runtime: cadeia adulterada, entrada inválida e histórico excessivo são rejeitados', () => {
  assert.equal(interpretNeuraleseHistory(null).valid, false);
  assert.ok(interpretNeuraleseHistory([]).valid);

  const valid = chain([
    { event: 'TASK.PLANNED', actor: 'central', decision: 'READY', reasonCode: 'within_autonomy_policy' },
  ]);
  const tampered = [{ ...valid[0], reasonCode: 'manual_audit_alert' }];
  assert.equal(interpretNeuraleseHistory(tampered).valid, false);
  assert.ok(interpretNeuraleseHistory(tampered).errors[0].startsWith('audit_chain:'));
  assert.ok(interpretNeuraleseHistory(Array(10_001).fill(null)).errors.includes('history_too_large'));
});
