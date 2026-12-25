import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueTask } from '../wlf-ai-os/queue.mjs';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';

type QueueTaskRecord = {
  taskId: string;
  action: string;
  agent: string;
  risk: string;
  state: string;
  requiresApproval: boolean;
  approvalStatus: string;
  idempotencyKey: string;
  payloadRef: string;
  evidence: Array<{ type: string; ref: string; observedAt: string; sha256?: string }>;
  createdAt: string;
  expiresAt: string;
};

type AuditInput = {
  taskId: string;
  event: string;
  actor: string;
  decision: string;
  reasonCode: string;
  occurredAt: string;
};

type AuditRecord = ReturnType<typeof createAuditRecord>;

function memoryQueueStorage({ failAudit = false }: { failAudit?: boolean } = {}) {
  const tasks = new Map<string, QueueTaskRecord>();
  const auditRecords: AuditRecord[] = [];

  return {
    tasks,
    auditRecords,
    async transaction(callback: (tx: {
      insertTaskIfAbsent(task: QueueTaskRecord): Promise<boolean>;
      appendAudit(input: AuditInput): Promise<AuditRecord>;
    }) => Promise<unknown>) {
      const taskSnapshot = new Map<string, QueueTaskRecord>(tasks);
      const auditSnapshot: AuditRecord[] = [...auditRecords];
      const tx = {
        async insertTaskIfAbsent(task: QueueTaskRecord): Promise<boolean> {
          if (tasks.has(task.idempotencyKey)) return false;
          tasks.set(task.idempotencyKey, structuredClone(task));
          return true;
        },
        async appendAudit(input: AuditInput): Promise<AuditRecord> {
          if (failAudit) throw new Error('simulated_storage_failure');
          const previousHash = auditRecords.at(-1)?.recordHash ?? null;
          const record = createAuditRecord({ ...input, previousHash });
          auditRecords.push(record);
          return record;
        },
      };

      try {
        return await callback(tx);
      } catch {
        tasks.clear();
        for (const [key, value] of taskSnapshot) tasks.set(key, value);
        auditRecords.splice(0, auditRecords.length, ...auditSnapshot);
        throw new Error('simulated_transaction_rollback');
      }
    },
  };
}

function validQueueTask(overrides: Record<string, unknown> = {}) {
  return {
    action: 'collect_public_sources',
    idempotencyKey: 'radar:collect:daily:20261224',
    payloadRef: 'wlf://radar/jobs/collect-daily',
    ...overrides,
  };
}

test('queue: persists a low-risk task and audit event atomically', async () => {
  const storage = memoryQueueStorage();
  const now = Date.now();
  const result = await enqueueTask(validQueueTask(), storage, { now });

  assert.equal(result.state, 'QUEUED');
  assert.equal(result.executionStarted, false);
  assert.equal(storage.tasks.size, 1);
  assert.equal(storage.auditRecords.length, 1);
  const plannedAudit = storage.auditRecords.at(0);
  assert.ok(plannedAudit);
  assert.equal(plannedAudit.event, 'TASK.PLANNED');
  assert.equal(verifyAuditChain(storage.auditRecords).valid, true);
});

test('queue: keeps externally risky tasks waiting for human approval', async () => {
  const storage = memoryQueueStorage();
  const now = Date.now();
  const result = await enqueueTask(validQueueTask({
    action: 'publish_content',
    idempotencyKey: 'marketing:publish:post:0001',
    payloadRef: 'wlf://marketing/posts/0001',
    evidence: [{
      type: 'url',
      ref: 'https://www.gov.br/receitafederal/pt-br',
      observedAt: new Date(now).toISOString(),
    }],
  }), storage, { now });

  assert.equal(result.state, 'WAITING_APPROVAL');
  assert.equal(result.requiresApproval, true);
  assert.equal(result.executionStarted, false);
  const pendingTask = [...storage.tasks.values()].at(0);
  const approvalAudit = storage.auditRecords.at(0);
  assert.ok(pendingTask);
  assert.ok(approvalAudit);
  assert.equal(pendingTask.approvalStatus, 'pending');
  assert.equal(approvalAudit.event, 'APPROVAL.REQUESTED');
  assert.equal(verifyAuditChain(storage.auditRecords).valid, true);
});

test('queue: rejects duplicate idempotency keys', async () => {
  const storage = memoryQueueStorage();
  const input = validQueueTask();
  const options = { now: Date.now() };

  assert.equal((await enqueueTask(input, storage, options)).state, 'QUEUED');
  assert.equal((await enqueueTask(input, storage, options)).state, 'DUPLICATE');
  assert.equal(storage.tasks.size, 1);
  assert.equal(storage.auditRecords.length, 1);
});

test('queue: rolls back the task if audit append fails', async () => {
  const storage = memoryQueueStorage({ failAudit: true });
  const result = await enqueueTask(validQueueTask(), storage, { now: Date.now() });

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'queue_transaction_failed');
  assert.equal(result.executionStarted, false);
  assert.equal(storage.tasks.size, 0);
  assert.equal(storage.auditRecords.length, 0);
});

test('queue: fails closed for incomplete adapters and unexpected input fields', async () => {
  const invalidStorage = { transaction: async () => null };
  const invalidAdapter = await enqueueTask(validQueueTask(), invalidStorage, { now: Date.now() });
  const extraInput = await enqueueTask(validQueueTask({
    customerDocument: '12345678900',
  }), memoryQueueStorage(), { now: Date.now() });

  assert.equal(invalidAdapter.state, 'BLOCKED');
  assert.equal(invalidAdapter.reason, 'invalid_queue_transaction_result');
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
