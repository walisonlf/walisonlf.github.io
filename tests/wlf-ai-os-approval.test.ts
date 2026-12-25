import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveOwnerPrincipal } from '../wlf-ai-os/auth.mjs';
import { planApprovalTransition } from '../wlf-ai-os/approval.mjs';

const OWNER_EMAIL = 'owner@example.com';
const NOW = Date.parse('2026-12-24T12:00:00.000Z');
const TASK_ID = '3d594650-4f31-4a8a-87b5-b7fe8a6b8171';

function accessAs(email: string) {
  return { getIdentity: async () => ({ email }) };
}
function pendingTask(overrides = {}) {
  return {
    taskId: TASK_ID,
    action: 'publish_content',
    risk: 'R2',
    state: 'WAITING_APPROVAL',
    requiresApproval: true,
    approvalStatus: 'pending',
    expiresAt: '2026-12-24T13:00:00.000Z',
    evidenceCount: 1,
    ...overrides,
  };
}

test('Access identity: resolves only the configured owner and omits email', async () => {
  const principal = await resolveOwnerPrincipal(accessAs(' OWNER@EXAMPLE.COM '), OWNER_EMAIL);
  assert.ok(principal);
  assert.deepEqual(principal, { actor: 'owner' });
  assert.equal(Object.hasOwn(principal, 'email'), false);
});

test('Access identity: fails closed without Access or owner configuration', async () => {
  assert.equal(await resolveOwnerPrincipal(undefined, OWNER_EMAIL), null);
  assert.equal(await resolveOwnerPrincipal(accessAs(OWNER_EMAIL), undefined), null);
  assert.equal(await resolveOwnerPrincipal(accessAs('agent@example.com'), OWNER_EMAIL), null);
});

test('Access identity: fails closed when identity lookup throws', async () => {
  const access = { getIdentity: async () => { throw new Error('access_unavailable'); } };
  assert.equal(await resolveOwnerPrincipal(access, OWNER_EMAIL), null);
});

test('approval: owner approval moves pending R2 task to READY without executing', async () => {
  const result = await planApprovalTransition(
    { task: pendingTask(), decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  assert.ok('audit' in result);
  assert.equal(result.state, 'READY');
  assert.equal(result.approvalStatus, 'approved');
  assert.deepEqual(result.expected, { state: 'WAITING_APPROVAL', approvalStatus: 'pending' });
  assert.equal(result.audit.event, 'APPROVAL.GRANTED');
  assert.equal(result.audit.actor, 'owner');
  assert.equal(result.audit.reasonCode, 'approval_granted');
  assert.equal(result.executionStarted, false);
});

test('approval: owner rejection blocks the task', async () => {
  const result = await planApprovalTransition(
    { task: pendingTask(), decision: 'reject' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  assert.ok('audit' in result);
  assert.equal(result.state, 'BLOCKED');
  assert.equal(result.approvalStatus, 'rejected');
  assert.equal(result.audit.event, 'APPROVAL.REJECTED');
  assert.equal(result.audit.actor, 'owner');
  assert.equal(result.executionStarted, false);
});

test('approval: an agent identity cannot approve on behalf of the owner', async () => {
  const result = await planApprovalTransition(
    { task: pendingTask(), decision: 'approve' },
    accessAs('radar@example.com'),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  assert.ok('reason' in result);
  assert.equal(result.reason, 'approval_must_come_from_human_owner');
  assert.equal(result.executionStarted, false);
});

test('approval: expired tasks cannot be approved', async () => {
  const result = await planApprovalTransition(
    { task: pendingTask(), decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: Date.parse('2026-12-24T13:00:00.000Z') },
  );
  assert.ok('reason' in result);
  assert.equal(result.reason, 'approval_task_expired');
});

test('approval: only pending R2/R3 actions with an approval policy can transition', async () => {
  const invalidCases = [
    pendingTask({ state: 'READY' }),
    pendingTask({ approvalStatus: 'approved' }),
    pendingTask({ requiresApproval: false }),
    pendingTask({ risk: 'R1' }),
    pendingTask({ action: 'unknown_action' }),
  ];
  for (const task of invalidCases) {
    const result = await planApprovalTransition(
      { task, decision: 'approve' },
      accessAs(OWNER_EMAIL),
      { ownerEmail: OWNER_EMAIL, now: NOW },
    );
    assert.equal(result.state, 'BLOCKED');
  }
});

test('approval: elevated R2 risk on a normally automatic action still requires owner approval', async () => {
  const result = await planApprovalTransition(
    {
      task: pendingTask({
        action: 'prepare_proposal',
        risk: 'R2',
        evidenceCount: 0,
      }),
      decision: 'approve',
    },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );

  assert.equal(result.state, 'READY');
  assert.equal(result.approvalStatus, 'approved');
  assert.equal(result.audit.event, 'APPROVAL.GRANTED');
  assert.equal(result.audit.actor, 'owner');
  assert.equal(result.executionStarted, false);
});

test('approval: revalidates the persisted minimum evidence count', async () => {
  const invalidEvidenceCounts = [0, -1, 11, 1.5, Number.NaN];
  for (const evidenceCount of invalidEvidenceCounts) {
    const result = await planApprovalTransition(
      { task: pendingTask({ evidenceCount }), decision: 'approve' },
      accessAs(OWNER_EMAIL),
      { ownerEmail: OWNER_EMAIL, now: NOW },
    );
    assert.equal(result.state, 'BLOCKED');
    assert.ok('reason' in result);
    assert.ok(['insufficient_evidence', 'invalid_task_input'].includes(result.reason));
    assert.equal(result.executionStarted, false);
  }
});

test('approval: rejects caller-supplied approver and free-form fields', async () => {
  const forgedInput = { task: pendingTask(), decision: 'approve', approvedBy: 'owner' };
  const forgedTask = pendingTask({ approvedBy: 'owner' });
  const first = await planApprovalTransition(
    forgedInput, accessAs(OWNER_EMAIL), { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  const second = await planApprovalTransition(
    { task: forgedTask, decision: 'approve' },
    accessAs(OWNER_EMAIL),
    { ownerEmail: OWNER_EMAIL, now: NOW },
  );
  assert.equal(first.state, 'BLOCKED');
  assert.equal(second.state, 'BLOCKED');
});
