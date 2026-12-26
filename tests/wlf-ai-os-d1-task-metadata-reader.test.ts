import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectD1TaskMetadata } from '../wlf-ai-os/d1-task-metadata-reader.mjs';

const TASK_ID = '3d594650-4f31-4a8a-87b5-b7fe8a6b8171';
const CREATED_AT = '2026-12-25T12:00:00.000Z';

function runtimeSnapshot(overrides = {}) {
  const task = {
    taskId: TASK_ID,
    state: 'WAITING_APPROVAL',
    approvalStatus: 'pending',
    recoveryStatus: 'NONE',
    execution: { status: 'not_observed', startedAt: null, endedAt: null },
    executionObserved: false,
    reviewRequired: false,
    firstEventAt: CREATED_AT,
    lastEvent: 'APPROVAL.REQUESTED',
    lastEventAt: CREATED_AT,
    eventCount: 1,
  };
  return { valid: true, taskCount: 1, tasks: [{ ...task, ...overrides }] };
}

function row(overrides = {}) {
  return {
    taskId: TASK_ID,
    action: 'publish_content',
    risk: 'R2',
    state: 'WAITING_APPROVAL',
    requiresApproval: 1,
    approvalStatus: 'pending',
    recoveryStatus: 'NONE',
    payloadRef: 'wlf://marketing/drafts/weekly',
    evidenceJson: JSON.stringify([{
      type: 'url',
      ref: 'https://example.test/article?token=private#section',
      observedAt: CREATED_AT,
      sha256: 'a'.repeat(64),
    }]),
    createdAt: CREATED_AT,
    expiresAt: '2026-12-25T13:00:00.000Z',
    ...overrides,
  };
}

function dbWith(rows: Array<Record<string, unknown>>, failure = false) {
  return {
    prepare() {
      return {
        async all() {
          if (failure) throw new Error('database-internal-detail');
          return { success: true, results: rows };
        },
      };
    },
  };
}

test('D1 task metadata: joins audited state to safe action, risk and evidence metadata', async () => {
  const result = await inspectD1TaskMetadata(dbWith([row()]), runtimeSnapshot());

  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.taskCount, 1);
  assert.equal(result.tasks[0]?.action, 'publish_content');
  assert.equal(result.tasks[0]?.risk, 'R2');
  assert.equal(result.tasks[0]?.requiresApproval, true);
  assert.equal(result.tasks[0]?.state, 'WAITING_APPROVAL');
  assert.equal(result.tasks[0]?.payloadRef, 'wlf://marketing/drafts/weekly');
  assert.equal(result.tasks[0]?.evidence[0]?.host, 'example.test');
  assert.equal(result.tasks[0]?.evidence[0]?.reference, 'https://example.test/article');
  assert.equal(JSON.stringify(result).includes('token=private'), false);
  assert.equal(Object.isFrozen(result.tasks), true);
  assert.equal(Object.isFrozen(result.tasks[0]?.evidence), true);
});

test('D1 task metadata: refuses a task state that differs from the audit projection', async () => {
  const result = await inspectD1TaskMetadata(
    dbWith([row({ state: 'READY', approvalStatus: 'approved' })]),
    runtimeSnapshot(),
  );

  assert.equal(result.valid, false);
  assert.equal(result.status, 'unavailable');
  assert.deepEqual(result.tasks, []);
  assert.ok(result.errors.includes('task_metadata_projection_mismatch'));
});

test('D1 task metadata: rejects unsafe or malformed evidence references', async () => {
  const badEvidence = JSON.stringify([{
    type: 'url',
    ref: 'javascript:alert(1)',
    observedAt: CREATED_AT,
  }]);
  const result = await inspectD1TaskMetadata(dbWith([row({ evidenceJson: badEvidence })]), runtimeSnapshot());

  assert.equal(result.valid, false);
  assert.deepEqual(result.tasks, []);
  assert.ok(result.errors.includes('task_evidence_invalid'));
});

test('D1 task metadata: fails closed for missing or extra task rows', async () => {
  const missing = await inspectD1TaskMetadata(dbWith([]), runtimeSnapshot());
  const extra = await inspectD1TaskMetadata(dbWith([row(), { ...row(), taskId: '5d594650-4f31-4a8a-87b5-b7fe8a6b8173' }]), runtimeSnapshot());

  assert.equal(missing.valid, false);
  assert.ok(missing.errors.includes('task_metadata_snapshot_mismatch'));
  assert.equal(extra.valid, false);
  assert.ok(extra.errors.includes('task_metadata_snapshot_mismatch'));
});

test('D1 task metadata: hides storage errors', async () => {
  const result = await inspectD1TaskMetadata(dbWith([], true), {
    valid: true,
    taskCount: 0,
    tasks: [],
  });
  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ['task_metadata_storage_unavailable']);
  assert.equal(JSON.stringify(result).includes('database-internal-detail'), false);
});

test('D1 task metadata: accepts an empty, consistent projection', async () => {
  const result = await inspectD1TaskMetadata(dbWith([]), { valid: true, taskCount: 0, tasks: [] });
  assert.equal(result.valid, true);
  assert.equal(result.taskCount, 0);
  assert.deepEqual(result.tasks, []);
});
