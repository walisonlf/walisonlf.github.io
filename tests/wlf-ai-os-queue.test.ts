import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueTask } from '../wlf-ai-os/queue.mjs';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';

function memoryQueueStorage({ failAudit = false } = {}) {
  const tasks = new Map();
  const auditRecords = [];

  return {
    tasks,
    auditRecords,
    async transaction(callback) {
      const taskSnapshot = new Map(tasks);
      const auditSnapshot = [...auditRecords];
      const tx = {
        async insertTaskIfAbsent(task) {
          if (tasks.has(task.idempotencyKey)) return false;
          tasks.set(task.idempotencyKey, structuredClone(task));
          return true;
        },
        async appendAudit(input) {
          if (failAudit) throw new Error('simulated_storage_failure');
          const previousHash = auditRecords.at(-1)?.recordHash ?? null;
          const record = createAuditRecord({ ...input, previousHash });
          auditRecords.push(record);
          return record;
        },
      };

      try {
        return await callback(tx);
      } catch (error) {
        tasks.clear();
        for (const [key, value] of taskSnapshot) tasks.set(key, value);
        auditRecords.splice(0, auditRecords.length, ...auditSnapshot);
        throw error;
      }
    },
  };
}

function validQueueTask(overrides = {}) {
  return {
    action: 'collect_public_sources',
    idempotencyKey: 'radar:collect:daily:20261224',
    payloadRef: 'wlf://radar/jobs/collect-daily',
    ...overrides,
  };
}

test('queue: persists a low-risk task and audit event atomically', async () => {
  const storage = memoryQueueStorage();
  const result = await enqueueTask(validQueueTask(), storage, {
    now: Date.parse('2026-12-24T12:00:00.000Z'),
  });

  assert.equal(result.state, 'QUEUED');
  assert.equal(result.executionStarted, false);
  assert.equal(storage.tasks.size, 1);
  assert.equal(storage.auditRecords.length, 1);
  assert.equal(storage.auditRecords[0].event, 'TASK.PLANNED');
  assert.equal(verifyAuditChain(storage.auditRecords).valid, true);
});

test('queue: keeps externally risky tasks waiting for human approval', async () => {
  const storage = memoryQueueStorage();
  const result = await enqueueTask(validQueueTask({
    action: 'publish_content',
    idempotencyKey: 'marketing:publish:post:0001',
    payloadRef: 'wlf://marketing/posts/0001',
    evidence: [{
      type: 'url',
      ref: 'https://www.gov.br/receitafederal/pt-br',
      observedAt: '2026-12-24T12:00:00.000Z',
    }],
  }), storage, { now: Date.parse('2026-12-24T12:00:00.000Z') });

  assert.equal(result.state, 'WAITING_APPROVAL');
  assert.equal(result.requiresApproval, true);
  assert.equal(result.executionStarted, false);
  assert.equal([...storage.tasks.values()][0].approvalStatus, 'pending');
  assert.equal(storage.auditRecords[0].event, 'APPROVAL.REQUESTED');
  assert.equal(verifyAuditChain(storage.auditRecords).valid, true);
});

test('queue: rejects duplicate idempotency keys', async () => {
  const storage = memoryQueueStorage();
  const input = validQueueTask();
  const options = { now: Date.parse('2026-12-24T12:00:00.000Z') };

  assert.equal((await enqueueTask(input, storage, options)).state, 'QUEUED');
  assert.equal((await enqueueTask(input, storage, options)).state, 'DUPLICATE');
  assert.equal(storage.tasks.size, 1);
  assert.equal(storage.auditRecords.length, 1);
});

test('queue: rolls back the task if audit append fails', async () => {
  const storage = memoryQueueStorage({ failAudit: true });
  const result = await enqueueTask(validQueueTask(), storage, {
    now: Date.parse('2026-12-24T12:00:00.000Z'),
  });

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'queue_transaction_failed');
  assert.equal(result.executionStarted, false);
  assert.equal(storage.tasks.size, 0);
  assert.equal(storage.auditRecords.length, 0);
});

test('queue: fails closed for incomplete adapters and unexpected input fields', async () => {
  const invalidStorage = { transaction: async () => null };
  const invalidAdapter = await enqueueTask(validQueueTask(), invalidStorage, {
    now: Date.parse('2026-12-24T12:00:00.000Z'),
  });
  const extraInput = await enqueueTask(validQueueTask({
    customerDocument: '12345678900',
  }), memoryQueueStorage(), { now: Date.parse('2026-12-24T12:00:00.000Z') });

  assert.equal(invalidAdapter.state, 'BLOCKED');
  assert.equal(invalidAdapter.reason, 'queue_transaction_failed');
  assert.equal(extraInput.state, 'BLOCKED');
  assert.equal(extraInput.reason, 'unexpected_task_field');
});

test('queue: rejects an invalid clock before touching storage', async () => {
  let transactions = 0;
  const storage = {
    async transaction() {
      transactions += 1;
      return null;
    },
  };
  const result = await enqueueTask(validQueueTask(), storage, { now: Number.NaN });

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'invalid_queue_clock');
  assert.equal(transactions, 0);
});
