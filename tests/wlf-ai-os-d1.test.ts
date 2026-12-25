import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueTask } from '../wlf-ai-os/queue.mjs';
import { createD1QueueStorage } from '../wlf-ai-os/d1-queue-storage.mjs';
import { verifyAuditChain } from '../wlf-ai-os/audit.mjs';

type SqlValue = string | number | null;

type FakeTask = {
  taskId: string;
  action: string;
  agent: string;
  risk: string;
  state: string;
  requiresApproval: number;
  approvalStatus: string;
  idempotencyKey: string;
  payloadRef: string;
  evidence: unknown[];
  createdAt: string;
  expiresAt: string;
};

type FakeAuditRecord = {
  protocol: string;
  eventId: string;
  taskId: string;
  event: string;
  actor: string;
  decision: string;
  reasonCode: string;
  occurredAt: string;
  previousHash: string | null;
  recordHash: string;
};

class FakeD1Statement {
  db: FakeD1Database;
  sql: string;
  values: SqlValue[];

  constructor(db: FakeD1Database, sql: string, values: SqlValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }

  bind(...values: SqlValue[]): FakeD1Statement {
    return new FakeD1Statement(this.db, this.sql, values);
  }

  first(): Promise<Record<string, unknown> | null> {
    return this.db.first(this);
  }
}

class FakeD1Database {
  tasks: Map<string, FakeTask> = new Map();
  auditRecords: FakeAuditRecord[] = [];
  headHash: string | null = null;
  version = 0;
  failAudit = false;
  batchTail: Promise<void> = Promise.resolve();

  prepare(sql: string): FakeD1Statement {
    return new FakeD1Statement(this, sql);
  }

  async first(statement: FakeD1Statement): Promise<Record<string, unknown> | null> {
    if (statement.sql.includes('FROM wlf_ai_tasks')) {
      const idempotencyKey = String(statement.values[0]);
      const task = this.tasks.get(idempotencyKey);
      return task ? { task_id: task.taskId } : null;
    }
    if (statement.sql.includes('FROM wlf_ai_audit_chain_head')) {
      return { head_hash: this.headHash, version: this.version };
    }
    throw new Error('unexpected_fake_select');
  }

  async batch(statements: FakeD1Statement[]): Promise<Array<{ success: boolean; meta: { changes: number } }>> {
    const previous = this.batchTail;
    let release: () => void = () => {};
    this.batchTail = new Promise<void>((resolve) => { release = resolve; });
    await previous;

    const taskSnapshot = new Map(this.tasks);
    const auditSnapshot = [...this.auditRecords];
    const headSnapshot = this.headHash;
    const versionSnapshot = this.version;

    try {
      for (const statement of statements) {
        if (statement.sql.includes('INSERT INTO wlf_ai_tasks')) {
          const [
            taskId, action, agent, risk, state, requiresApproval, approvalStatus,
            idempotencyKey, payloadRef, evidenceJson, createdAt, expiresAt,
          ] = statement.values as [
            string, string, string, string, string, number, string,
            string, string, string, string, string
          ];
          if (this.tasks.has(idempotencyKey)) throw new Error('UNIQUE constraint failed');
          this.tasks.set(idempotencyKey, {
            taskId, action, agent, risk, state, requiresApproval, approvalStatus,
            idempotencyKey, payloadRef, evidence: JSON.parse(evidenceJson) as unknown[],
            createdAt, expiresAt,
          });
          continue;
        }

        if (statement.sql.includes('INSERT INTO wlf_ai_audit_events')) {
          if (this.failAudit) throw new Error('simulated_audit_insert_failure');
          const [
            eventId, protocol, taskId, event, actor, decision,
            reasonCode, occurredAt, previousHash, recordHash,
          ] = statement.values as [
            string, string, string, string, string, string,
            string, string, string | null, string
          ];
          if (previousHash !== this.headHash) throw new Error('wlf_audit_chain_head_conflict');
          const record: FakeAuditRecord = {
            protocol, eventId, taskId, event, actor, decision,
            reasonCode, occurredAt, previousHash, recordHash,
          };
          this.auditRecords.push(record);
          this.headHash = recordHash;
          this.version += 1;
          continue;
        }

        throw new Error('unexpected_fake_batch_statement');
      }

      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    } catch (error) {
      this.tasks = taskSnapshot;
      this.auditRecords = auditSnapshot;
      this.headHash = headSnapshot;
      this.version = versionSnapshot;
      throw error;
    } finally {
      release();
    }
  }
}

function makeTask(key: string, overrides: Record<string, unknown> = {}) {
  return {
    action: 'collect_public_sources',
    idempotencyKey: key,
    payloadRef: 'wlf://radar/jobs/collect-daily',
    ...overrides,
  };
}

test('D1 adapter: commits task metadata and first audit event atomically', async () => {
  const db = new FakeD1Database();
  const storage = createD1QueueStorage(db);
  const result = await enqueueTask(makeTask('radar:collect:d1:0001'), storage, { now: Date.now() });

  assert.equal(result.state, 'QUEUED');
  assert.equal(result.executionStarted, false);
  assert.equal(db.tasks.size, 1);
  assert.equal(db.auditRecords.length, 1);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 adapter: reports an idempotent duplicate without a second audit record', async () => {
  const db = new FakeD1Database();
  const storage = createD1QueueStorage(db);
  const task = makeTask('radar:collect:d1:0002');

  const first = await enqueueTask(task, storage, { now: Date.now() });
  const second = await enqueueTask(task, storage, { now: Date.now() });

  assert.equal(first.state, 'QUEUED');
  assert.equal(second.state, 'DUPLICATE');
  assert.equal(db.tasks.size, 1);
  assert.equal(db.auditRecords.length, 1);
});

test('D1 adapter: rolls back the task if the audit write fails', async () => {
  const db = new FakeD1Database();
  db.failAudit = true;
  const storage = createD1QueueStorage(db);
  const result = await enqueueTask(makeTask('radar:collect:d1:0003'), storage, { now: Date.now() });

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.reason, 'queue_transaction_failed');
  assert.equal(db.tasks.size, 0);
  assert.equal(db.auditRecords.length, 0);
});

test('D1 adapter: retries stale audit heads under concurrent writes', async () => {
  const db = new FakeD1Database();
  const storage = createD1QueueStorage(db);
  const now = Date.now();

  const results = await Promise.all([
    enqueueTask(makeTask('radar:collect:d1:0004'), storage, { now }),
    enqueueTask(makeTask('radar:collect:d1:0005'), storage, { now }),
  ]);

  assert.deepEqual(results.map((item) => item.state).sort(), ['QUEUED', 'QUEUED']);
  assert.equal(db.tasks.size, 2);
  assert.equal(db.auditRecords.length, 2);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 adapter: resolves a concurrent duplicate key as DUPLICATE', async () => {
  const db = new FakeD1Database();
  const storage = createD1QueueStorage(db);
  const now = Date.now();
  const task = makeTask('radar:collect:d1:0006');

  const results = await Promise.all([
    enqueueTask(task, storage, { now }),
    enqueueTask(task, storage, { now }),
  ]);

  assert.deepEqual(results.map((item) => item.state).sort(), ['DUPLICATE', 'QUEUED']);
  assert.equal(db.tasks.size, 1);
  assert.equal(db.auditRecords.length, 1);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 adapter: validates binding and retry configuration', () => {
  assert.throws(() => createD1QueueStorage({}), /invalid_d1_binding/);
  assert.throws(() => createD1QueueStorage(new FakeD1Database(), { maxAuditRetries: 0 }), /invalid_audit_retry_limit/);
});
