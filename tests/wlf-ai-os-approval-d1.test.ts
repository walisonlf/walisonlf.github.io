import test from 'node:test';
import assert from 'node:assert/strict';
import { createD1ApprovalStorage } from '../wlf-ai-os/d1-approval-storage.mjs';
import { verifyAuditChain } from '../wlf-ai-os/audit.mjs';

type SqlValue = string | number | null;
type Task = {
  taskId: string;
  action: string;
  risk: string;
  state: string;
  requiresApproval: number;
  approvalStatus: string;
  expiresAt: string;
  evidenceCount: number;
};
type Approval = {
  approvalId: string;
  taskId: string;
  decision: string;
  actor: string;
  reasonCode: string;
  occurredAt: string;
};
type Audit = {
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

class Statement {
  db: FakeD1ApprovalDatabase;
  sql: string;
  values: SqlValue[];

  constructor(db: FakeD1ApprovalDatabase, sql: string, values: SqlValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }

  bind(...values: SqlValue[]) {
    return new Statement(this.db, this.sql, values);
  }
  first() {
    return this.db.first(this);
  }
}

class FakeD1ApprovalDatabase {
  tasks = new Map<string, Task>();
  approvals = new Map<string, Approval>();
  auditRecords: Audit[] = [];
  headHash: string | null = null;
  version = 0;
  failAudit = false;
  omitChangeMetadata = false;
  lookups = 0;
  batchOrder: string[] = [];
  batchTail: Promise<void> = Promise.resolve();

  prepare(sql: string) {
    return new Statement(this, sql);
  }

  async first(statement: Statement): Promise<Record<string, unknown> | null> {
    if (statement.sql.includes('FROM wlf_ai_tasks')) {
      this.lookups += 1;
      const task = this.tasks.get(String(statement.values[0]));
      return task ? {
        taskId: task.taskId,
        action: task.action,
        risk: task.risk,
        state: task.state,
        requiresApproval: task.requiresApproval,
        approvalStatus: task.approvalStatus,
        expiresAt: task.expiresAt,
        evidenceCount: task.evidenceCount,
      } : null;
    }
    if (statement.sql.includes('FROM wlf_ai_approvals')) {
      const [taskId, approvalId] = statement.values as [string, string];
      const approval = this.approvals.get(taskId);
      return approval?.approvalId === approvalId ? {
        approvalId: approval.approvalId,
        decision: approval.decision,
        actor: approval.actor,
      } : null;
    }
    if (statement.sql.includes('FROM wlf_ai_audit_events')) {
      const [eventId, taskId] = statement.values as [string, string];
      const record = this.auditRecords.find((item) => item.eventId === eventId && item.taskId === taskId);
      return record ? {
        eventId: record.eventId,
        event: record.event,
        decision: record.decision,
        recordHash: record.recordHash,
      } : null;
    }
    if (statement.sql.includes('FROM wlf_ai_audit_chain_head')) {
      return { head_hash: this.headHash, version: this.version };
    }
    throw new Error('unexpected_fake_select');
  }

  async batch(statements: Statement[]) {
    const previous = this.batchTail;
    let release: () => void = () => {};
    this.batchTail = new Promise<void>((resolve) => { release = resolve; });
    await previous;

    const tasksSnapshot = new Map([...this.tasks].map(([key, value]) => [key, { ...value }]));
    const approvalsSnapshot = new Map(this.approvals);
    const auditSnapshot = [...this.auditRecords];
    const headSnapshot = this.headHash;
    const versionSnapshot = this.version;
    const changes: number[] = [];

    try {
      for (const statement of statements) {
        if (statement.sql.includes('INSERT INTO wlf_ai_approvals')) {
          this.batchOrder.push('approval');
          const [approvalId, decision, actor, reasonCode, occurredAt, taskId, now] =
            statement.values as [string, string, string, string, string, string, string];
          const task = this.tasks.get(taskId);
          if (task && task.state === 'WAITING_APPROVAL'
            && task.approvalStatus === 'pending' && task.requiresApproval === 1
            && task.expiresAt > now && !this.approvals.has(taskId)) {
            this.approvals.set(taskId, {
              approvalId, taskId, decision, actor, reasonCode, occurredAt,
            });
            changes.push(1);
          } else {
            changes.push(0);
          }
          continue;
        }

        if (statement.sql.includes('INSERT INTO wlf_ai_audit_events')) {
          this.batchOrder.push('audit');
          const [
            eventId, protocol, taskId, event, actor, decision,
            reasonCode, occurredAt, previousHash, recordHash,
            approvalId, approvalTaskId, approvalDecision, pendingTaskId, pendingAt,
          ] = statement.values as [
            string, string, string, string, string, string,
            string, string, string | null, string,
            string, string, string, string, string
          ];
          const task = this.tasks.get(pendingTaskId);
          const approval = this.approvals.get(approvalTaskId);
          const eligible = approval?.approvalId === approvalId
            && approval.taskId === taskId
            && approval.decision === approvalDecision
            && approval.actor === 'owner'
            && task?.taskId === taskId
            && task.state === 'WAITING_APPROVAL'
            && task.approvalStatus === 'pending'
            && task.requiresApproval === 1
            && task.expiresAt > pendingAt;

          if (eligible) {
            if (this.failAudit) throw new Error('simulated_audit_failure');
            if (previousHash !== this.headHash) throw new Error('wlf_audit_chain_head_conflict');
            this.auditRecords.push({
              protocol, eventId, taskId, event, actor, decision,
              reasonCode, occurredAt, previousHash, recordHash,
            });
            this.headHash = recordHash;
            this.version += 1;
            changes.push(1);
          } else {
            changes.push(0);
          }
          continue;
        }

        if (statement.sql.includes('UPDATE wlf_ai_tasks')) {
          this.batchOrder.push('task');
          const [
            state, approvalStatus, taskId, now, approvalId, approvalTaskId,
            approvalDecision, auditTaskId, auditEvent, auditActor,
            auditDecision, auditReason, auditAt,
          ] = statement.values as [
            string, string, string, string, string, string,
            string, string, string, string, string, string, string
          ];
          const task = this.tasks.get(taskId);
          const approval = this.approvals.get(approvalTaskId);
          const audit = this.auditRecords.find((record) =>
            record.taskId === auditTaskId
              && record.event === auditEvent
              && record.actor === auditActor
              && record.decision === auditDecision
              && record.reasonCode === auditReason
              && record.occurredAt === auditAt);
          const eligible = task?.taskId === taskId
            && task.state === 'WAITING_APPROVAL'
            && task.approvalStatus === 'pending'
            && task.requiresApproval === 1
            && task.expiresAt > now
            && approval?.approvalId === approvalId
            && approval.taskId === taskId
            && approval.decision === approvalDecision
            && approval.actor === 'owner'
            && Boolean(audit);

          if (eligible) {
            task.state = state;
            task.approvalStatus = approvalStatus;
            changes.push(1);
          } else {
            changes.push(0);
          }
          continue;
        }

        throw new Error('unexpected_fake_statement');
      }
      return changes.map((count) => ({
        success: true,
        meta: this.omitChangeMetadata ? {} : { changes: count },
      }));
    } catch (error) {
      this.tasks = tasksSnapshot;
      this.approvals = approvalsSnapshot;
      this.auditRecords = auditSnapshot;
      this.headHash = headSnapshot;
      this.version = versionSnapshot;
      throw error;
    } finally {
      release();
    }
  }

  addTask(taskId: string, overrides: Partial<Task> = {}) {
    this.tasks.set(taskId, {
      taskId,
      action: 'publish_content',
      risk: 'R2',
      state: 'WAITING_APPROVAL',
      requiresApproval: 1,
      approvalStatus: 'pending',
      expiresAt: '2026-12-25T02:00:00.000Z',
      evidenceCount: 1,
      ...overrides,
    });
  }
}

const OWNER_EMAIL = 'owner@example.com';
const TASK_A = '3d594650-4f31-4a8a-87b5-b7fe8a6b8171';
const TASK_B = '4e694650-4f31-4a8a-87b5-b7fe8a6b8172';
const NOW = Date.parse('2026-12-25T01:00:00.000Z');
const accessAs = (email: string) => ({ getIdentity: async () => ({ email }) });

test('D1 approval: owner decision updates task and appends audit atomically', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'READY');
  assert.equal(result.executionStarted, false);
  assert.equal(db.tasks.get(TASK_A)?.approvalStatus, 'approved');
  assert.equal(db.approvals.size, 1);
  assert.equal(db.auditRecords.length, 1);
  assert.equal(db.auditRecords[0]?.event, 'APPROVAL.GRANTED');
  assert.deepEqual(db.batchOrder, ['approval', 'audit', 'task']);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 approval: allows owner decision for an action escalated to R2', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A, {
    action: 'prepare_proposal',
    risk: 'R2',
    evidenceCount: 0,
  });
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'READY');
  assert.equal(result.approvalStatus, 'approved');
  assert.equal(result.executionStarted, false);
  assert.equal(db.approvals.size, 1);
  assert.equal(db.auditRecords[0]?.event, 'APPROVAL.GRANTED');
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 approval: rejects a persisted task below the action evidence minimum', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A, { evidenceCount: 0 });
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.ok('reason' in result);
  assert.equal(result.reason, 'insufficient_evidence');
  assert.equal(result.executionStarted, false);
  assert.equal(db.tasks.get(TASK_A)?.state, 'WAITING_APPROVAL');
  assert.equal(db.approvals.size, 0);
  assert.equal(db.auditRecords.length, 0);
});

test('D1 approval: verifies persisted decision when D1 omits change metadata', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  db.omitChangeMetadata = true;
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'READY');
  assert.equal(result.executionStarted, false);
  assert.equal(db.tasks.get(TASK_A)?.approvalStatus, 'approved');
  assert.equal(db.approvals.size, 1);
  assert.equal(db.auditRecords.length, 1);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 approval: rejection atomically blocks the task', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'reject' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.equal(db.tasks.get(TASK_A)?.approvalStatus, 'rejected');
  assert.equal(db.auditRecords[0]?.event, 'APPROVAL.REJECTED');
  assert.equal(db.auditRecords[0]?.actor, 'owner');
});

test('D1 approval: rejects non-owner before reading task metadata', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs('agent@example.com'),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.ok('reason' in result);
  assert.equal(result.reason, 'approval_must_come_from_human_owner');
  assert.equal(db.lookups, 0);
  assert.equal(db.auditRecords.length, 0);
});

test('D1 approval: only one concurrent decision wins for a task', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const results = await Promise.all([
    storage.decideTask({ taskId: TASK_A, decision: 'approve' }, accessAs(OWNER_EMAIL), { ownerEmail: OWNER_EMAIL, now: NOW }),
    storage.decideTask({ taskId: TASK_A, decision: 'reject' }, accessAs(OWNER_EMAIL), { ownerEmail: OWNER_EMAIL, now: NOW }),
  ]);

  const states = results.map((result: { state: string }) => result.state);
  assert.equal(states.filter((state) => state === 'NOT_APPLIED').length, 1);
  assert.equal(states.filter((state) => state === 'READY' || state === 'BLOCKED').length, 1);
  assert.equal(db.approvals.size, 1);
  assert.equal(db.auditRecords.length, 1);
});

test('D1 approval: retries a stale audit head for different tasks', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  db.addTask(TASK_B);
  const storage = createD1ApprovalStorage(db);
  const results = await Promise.all([
    storage.decideTask({ taskId: TASK_A, decision: 'approve' }, accessAs(OWNER_EMAIL), { ownerEmail: OWNER_EMAIL, now: NOW }),
    storage.decideTask({ taskId: TASK_B, decision: 'reject' }, accessAs(OWNER_EMAIL), { ownerEmail: OWNER_EMAIL, now: NOW }),
  ]);

  assert.deepEqual(results.map((result) => result.state).sort(), ['BLOCKED', 'READY']);
  assert.equal(db.approvals.size, 2);
  assert.equal(db.auditRecords.length, 2);
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});

test('D1 approval: rolls back approval and task when audit insert fails', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  db.failAudit = true;
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.ok('reason' in result);
  assert.equal(result.reason, 'approval_transaction_failed');
  assert.equal(db.tasks.get(TASK_A)?.state, 'WAITING_APPROVAL');
  assert.equal(db.approvals.size, 0);
  assert.equal(db.auditRecords.length, 0);
});

test('D1 approval: expired task and caller-forged fields are rejected', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A, { expiresAt: '2026-12-25T00:59:59.000Z' });
  const storage = createD1ApprovalStorage(db);
  const expired = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  const forged = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve', approvedBy: 'owner' } as never,
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(expired.state, 'BLOCKED');
  assert.equal(forged.state, 'BLOCKED');
  assert.equal(db.approvals.size, 0);
  assert.equal(db.auditRecords.length, 0);
});


test('D1 approval: fails closed when Access identity lookup throws', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const brokenAccess = { getIdentity: async () => { throw new Error('access_unavailable'); } };
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'approve' },
    brokenAccess,
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.ok('reason' in result);
  assert.equal(result.reason, 'approval_must_come_from_human_owner');
  assert.equal(db.lookups, 0);
  assert.equal(db.approvals.size, 0);
  assert.equal(db.auditRecords.length, 0);
});

test('D1 approval: verifies the complete audit chain for owner rejection', async () => {
  const db = new FakeD1ApprovalDatabase();
  db.addTask(TASK_A);
  const storage = createD1ApprovalStorage(db);
  const result = await storage.decideTask(
    { taskId: TASK_A, decision: 'reject' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.executionStarted, false);
  assert.equal(db.auditRecords[0]?.actor, 'owner');
  assert.equal(verifyAuditChain(db.auditRecords).valid, true);
});
