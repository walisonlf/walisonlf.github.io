import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueNeuraleseTask } from '../wlf-ai-os/neuralese-queue.mjs';

const SOURCE = `NEURALESE/1
TASK publish_content
IDEMPOTENCY neuralese:queue:0001
PAYLOAD wlf://marketing/drafts/weekly
RISK R2
PRIORITY P2
EVIDENCE url https://example.test/source AT 2026-12-25T12:00:00.000Z
END
`;

function memoryStorage({ fail = false }: { fail?: boolean } = {}) {
  const tasks = new Map<string, Record<string, unknown>>();
  const auditEvents: Record<string, unknown>[] = [];
  let transactionCount = 0;

  const storage = {
    tasks,
    auditEvents,
    get transactionCount() { return transactionCount; },
    async transaction(callback: (tx: {
      insertTaskIfAbsent: (task: Record<string, unknown>) => Promise<boolean>;
      appendAudit: (event: Record<string, unknown>) => Promise<Record<string, unknown>>;
    }) => Promise<unknown>) {
      transactionCount += 1;
      if (fail) throw new Error('storage_unavailable');
      return callback({
        async insertTaskIfAbsent(task) {
          const key = String(task.idempotencyKey);
          if (tasks.has(key)) return false;
          tasks.set(key, task);
          return true;
        },
        async appendAudit(event) {
          const record = { ...event, recordHash: 'a'.repeat(64) };
          auditEvents.push(record);
          return record;
        },
      });
    },
  };
  return storage;
}

test('Neuralese queue: interpreta NEURALESE/1 e persiste somente a tarefa tipada', async () => {
  const storage = memoryStorage();
  const result = await enqueueNeuraleseTask(SOURCE, storage, {
    now: Date.parse('2026-12-25T12:00:00.000Z'),
  });

  assert.equal(result.state, 'WAITING_APPROVAL');
  assert.equal(result.languageVersion, 'NEURALESE/1');
  assert.equal(result.sourceValid, true);
  assert.equal(result.executionStarted, false);
  assert.equal(storage.tasks.size, 1);
  const task = [...storage.tasks.values()][0]!;
  assert.equal(task.action, 'publish_content');
  assert.equal(task.risk, 'R2');
  assert.equal(task.state, 'WAITING_APPROVAL');
  assert.equal(task.payloadRef, 'wlf://marketing/drafts/weekly');
  assert.equal(storage.auditEvents.length, 1);
  assert.equal(storage.auditEvents[0]?.event, 'APPROVAL.REQUESTED');
  assert.equal(storage.auditEvents[0]?.actor, 'central');
  assert.equal(storage.auditEvents[0]?.reasonCode, 'human_approval_required');
  assert.equal(JSON.stringify(task).includes('NEURALESE/1'), false);
});

test('Neuralese queue: bloqueia instruções desconhecidas sem tocar no storage', async () => {
  const storage = memoryStorage();
  const invalid = SOURCE.replace('END', 'EXECUTE shell\nEND');
  const result = await enqueueNeuraleseTask(invalid, storage);

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'invalid_neuralese_source');
  assert.equal(result.sourceValid, false);
  assert.ok(result.errors.includes('unknown_or_malformed_statement'));
  assert.equal(result.executionStarted, false);
  assert.equal(storage.transactionCount, 0);
  assert.equal(storage.tasks.size, 0);
  assert.equal(storage.auditEvents.length, 0);
});

test('Neuralese queue: aplica a política WLF-NX depois de validar a gramática', async () => {
  const storage = memoryStorage();
  const unsupportedAction = SOURCE.replace('TASK publish_content', 'TASK execute_shell');
  const result = await enqueueNeuraleseTask(unsupportedAction, storage);

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'unknown_action_or_route');
  assert.equal(result.sourceValid, true);
  assert.equal(result.executionStarted, false);
  assert.equal(storage.transactionCount, 0);
});

test('Neuralese queue: mantém idempotência persistente sem duplicar auditoria', async () => {
  const storage = memoryStorage();
  const first = await enqueueNeuraleseTask(SOURCE, storage);
  const second = await enqueueNeuraleseTask(SOURCE, storage);

  assert.equal(first.state, 'WAITING_APPROVAL');
  assert.equal(second.state, 'DUPLICATE');
  assert.equal(second.languageVersion, 'NEURALESE/1');
  assert.equal(storage.tasks.size, 1);
  assert.equal(storage.auditEvents.length, 1);
});

test('Neuralese queue: falha fechada quando a transação de storage falha', async () => {
  const result = await enqueueNeuraleseTask(SOURCE, memoryStorage({ fail: true }));

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'queue_transaction_failed');
  assert.equal(result.sourceValid, true);
  assert.equal(result.executionStarted, false);
});
