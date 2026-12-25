import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuditRecord } from '../wlf-ai-os/audit.mjs';
import { inspectD1NeuraleseRuntime } from '../wlf-ai-os/d1-neuralese-runtime.mjs';

const TASK_A = '3d594650-4f31-4a8a-87b5-b7fe8a6b8171';
const TASK_B = '4d594650-4f31-4a8a-87b5-b7fe8a6b8172';

type AuditRecord = ReturnType<typeof createAuditRecord>;
type D1Query = { sql: string; values: unknown[] };

function makeRecords() {
  const events = [
    { taskId: TASK_A, event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required' },
    { taskId: TASK_B, event: 'APPROVAL.REQUESTED', actor: 'central', decision: 'WAITING_APPROVAL', reasonCode: 'human_approval_required' },
    { taskId: TASK_A, event: 'APPROVAL.GRANTED', actor: 'owner', decision: 'APPROVED', reasonCode: 'approval_granted' },
    { taskId: TASK_B, event: 'APPROVAL.REJECTED', actor: 'owner', decision: 'REJECTED', reasonCode: 'approval_rejected' },
  ];
  let previousHash: string | null = null;
  return events.map((event, index) => {
    const record = createAuditRecord({
      ...event,
      occurredAt: new Date(Date.parse('2026-12-25T12:00:00.000Z') + index * 1000).toISOString(),
      previousHash,
    });
    previousHash = record.recordHash;
    return record;
  });
}

function toD1Row(record: AuditRecord): Record<string, unknown> {
  return {
    protocol: record.protocol,
    event_id: record.eventId,
    task_id: record.taskId,
    event: record.event,
    actor: record.actor,
    decision: record.decision,
    reason_code: record.reasonCode,
    occurred_at: record.occurredAt,
    previous_hash: record.previousHash,
    record_hash: record.recordHash,
  };
}

function fakeD1({
  records = makeRecords(),
  totalRecords,
  batchError,
  headMissing = false,
}: {
  records?: readonly AuditRecord[];
  totalRecords?: number;
  batchError?: Error;
  headMissing?: boolean;
} = {}) {
  const queries: D1Query[] = [];
  const rows = records.map(toD1Row);
  const head = headMissing ? null : {
    head_hash: records.at(-1)?.recordHash ?? null,
    version: records.length,
  };
  return {
    queries,
    prepare(sql: string) {
      return {
        sql,
        values: [] as unknown[],
        bind(...values: unknown[]) {
          return { sql, values };
        },
      };
    },
    async batch(statements: D1Query[]) {
      queries.push(...statements);
      if (batchError) throw batchError;
      const eventLimit = Number(statements[1]?.values?.[0] ?? 0);
      return [
        { success: true, results: head ? [head] : [] },
        { success: true, results: rows.slice(0, eventLimit) },
        { success: true, results: [{ total_records: totalRecords ?? records.length }] },
      ];
    },
  };
}

test('D1 Neuralese runtime: interpreta decisões persistidas em snapshots por tarefa', async () => {
  const db = fakeD1();
  const result = await inspectD1NeuraleseRuntime(db);

  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.executionStarted, false);
  assert.equal(result.source, 'd1_read_only_snapshot');
  assert.equal(result.totalRecords, 4);
  assert.equal(result.taskCount, 2);
  assert.deepEqual(result.tasks.map((task) => [task.taskId, task.state, task.approvalStatus]), [
    [TASK_A, 'READY', 'approved'],
    [TASK_B, 'BLOCKED', 'rejected'],
  ]);
  assert.equal(result.audit?.headHashMatches, true);
  assert.equal(result.runtime?.executionStarted, false);
  assert.equal(Object.isFrozen(result.tasks), true);
  assert.equal(Object.isFrozen(result.tasks[0]), true);
  assert.equal(db.queries.length, 3);
  assert.ok(db.queries.every((query) => /^\s*SELECT\b/i.test(query.sql)));
});

test('D1 Neuralese runtime: trata cabeça persistida ausente como indisponível, não como cadeia adulterada', async () => {
  const result = await inspectD1NeuraleseRuntime(fakeD1({ headMissing: true }));

  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.equal(result.audit?.status, 'unavailable');
  assert.ok(result.errors.includes('audit_head_unavailable'));
  assert.deepEqual(result.tasks, []);
});

test('D1 Neuralese runtime: recusa cadeia adulterada sem expor estados parciais', async () => {
  const records = makeRecords();
  const tampered = records.map((record, index) => index === 0
    ? { ...record, reasonCode: 'manual_audit_alert' }
    : record);
  const result = await inspectD1NeuraleseRuntime(fakeD1({ records: tampered }));

  assert.equal(result.status, 'invalid');
  assert.equal(result.valid, false);
  assert.equal(result.audit?.valid, false);
  assert.equal(result.taskCount, null);
  assert.deepEqual(result.tasks, []);
  assert.ok(result.errors.includes('record_hash_mismatch:0'));
});

test('D1 Neuralese runtime: rejeita transição impossível mesmo com cadeia íntegra', async () => {
  const first = createAuditRecord({
    taskId: TASK_A,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: '2026-12-25T12:00:00.000Z',
  });
  const second = createAuditRecord({
    taskId: TASK_A,
    event: 'APPROVAL.GRANTED',
    actor: 'owner',
    decision: 'APPROVED',
    reasonCode: 'approval_granted',
    occurredAt: '2026-12-25T12:00:01.000Z',
    previousHash: first.recordHash,
  });
  const result = await inspectD1NeuraleseRuntime(fakeD1({ records: [first, second] }));

  assert.equal(result.audit?.valid, true);
  assert.equal(result.status, 'invalid');
  assert.equal(result.valid, false);
  assert.equal(result.runtime?.valid, false);
  assert.deepEqual(result.tasks, []);
  assert.ok(result.errors[0]?.startsWith('invalid_task_state_transition:'));
});

test('D1 Neuralese runtime: não interpreta histórico truncado ou com contagem divergente', async () => {
  const records = makeRecords();
  const truncated = await inspectD1NeuraleseRuntime(fakeD1({ records, totalRecords: 20 }), { maxRecords: 2 });
  const incomplete = await inspectD1NeuraleseRuntime(fakeD1({ records, totalRecords: 3 }));

  assert.equal(truncated.status, 'unavailable');
  assert.equal(truncated.valid, false);
  assert.deepEqual(truncated.tasks, []);
  assert.ok(truncated.errors.includes('audit_snapshot_limit_exceeded'));

  assert.equal(incomplete.status, 'unavailable');
  assert.equal(incomplete.valid, false);
  assert.deepEqual(incomplete.tasks, []);
  assert.ok(incomplete.errors.includes('audit_snapshot_incomplete'));
});

test('D1 Neuralese runtime: oculta falhas internas de armazenamento', async () => {
  const result = await inspectD1NeuraleseRuntime(fakeD1({ batchError: new Error('database-secret-detail') }));

  assert.equal(result.status, 'unavailable');
  assert.equal(result.valid, false);
  assert.equal(result.readOnly, true);
  assert.equal(result.executionStarted, false);
  assert.deepEqual(result.errors, ['audit_snapshot_read_failed']);
  assert.equal(JSON.stringify(result).includes('database-secret-detail'), false);
});
