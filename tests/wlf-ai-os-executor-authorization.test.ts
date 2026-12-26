import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeExecutorRequest,
  createExecutorQuotaLedger,
} from '../wlf-ai-os/executor-authorization.mjs';

const NOW = Date.parse('2026-12-26T12:00:00.000Z');
const HASH = 'a'.repeat(64);
const TASK = 'synthetic-task-0001';

function request(overrides = {}) {
  return {
    agentId: 'central',
    tool: 'create_internal_plan',
    resource: 'ephemeral_plan_buffer',
    operation: 'write',
    action: 'prepare_proposal',
    risk: 'R1',
    taskId: TASK,
    environment: 'local-test',
    payloadHash: HASH,
    inputBytes: 100,
    outputBytes: 100,
    paidSpendUsd: 0,
    externalRequests: 0,
    modelCalls: 0,\n    evidenceRefs: ['wlf://synthetic/evidence/1'],\n    dataClasses: ['cached_public_tax_items'],
    ...overrides,
  };
}
function context(overrides = {}) {
  return {
    now: NOW,
    dependenciesReady: true,
    quotaState: createExecutorQuotaLedger(),
    ...overrides,
  };
}
function approval(overrides = {}) {
  return {
    actor: 'owner',
    agentId: 'sales',
    action: 'send_proposal',
    resource: 'ephemeral_proposal_draft',
    environment: 'local-test',
    payloadHash: HASH,
    expiresAt: new Date(NOW + 60_000).toISOString(),
    nonce: 'synthetic-approval-nonce-001',
    ...overrides,
  };
}
function highRiskRequest(overrides = {}) {
  return request({
    agentId: 'sales',
    tool: 'create_internal_proposal_draft',
    resource: 'ephemeral_proposal_draft',
    action: 'send_proposal',
    risk: 'R2',
    ...overrides,
  });
}
function verify(record) {
  return () => record;
}

test('executor gate: denies unknown agent, tool, resource, operation and malformed fields', () => {
  assert.equal(authorizeExecutorRequest(request({ agentId: 'intruder' }), context()).reason, 'unknown_agent');
  assert.equal(authorizeExecutorRequest(request({ tool: 'shell' }), context()).reason, 'tool_not_allowlisted');
  assert.equal(authorizeExecutorRequest(request({ tool: 'x_unknown' }), context()).reason, 'tool_not_allowlisted');
  assert.equal(authorizeExecutorRequest(request({ resource: 'production_db' }), context()).reason, 'resource_out_of_scope');\n  assert.equal(authorizeExecutorRequest(request({ action: 'send_proposal' }), context()).reason, 'invalid_execution_binding');\n  assert.equal(authorizeExecutorRequest(request({ dataClasses: ['credentials'] }), context()).reason, 'data_classification_denied');
  assert.equal(authorizeExecutorRequest(request({ operation: 'admin' }), context()).reason, 'unknown_operation');
  assert.equal(authorizeExecutorRequest({ ...request(), approval: { actor: 'owner' } }, context()).reason, 'invalid_executor_request');
});

test('executor gate: refuses missing or unavailable server-owned quota ledger and dependencies', () => {
  assert.equal(authorizeExecutorRequest(request(), {}).reason, 'quota_ledger_unavailable');
  assert.equal(authorizeExecutorRequest(request(), context({ dependenciesReady: false })).reason, 'dependency_unavailable');
  const controller = new AbortController();
  controller.abort();
  assert.equal(authorizeExecutorRequest(request(), context({ signal: controller.signal })).reason, 'execution_interrupted');
});

test('executor gate: enforces per-minute, per-task, concurrency and elapsed-time limits', () => {
  const perMinute = context();
  perMinute.quotaState.calls = Array.from({ length: 20 }, (_, i) => ({ agentId: 'radar', at: NOW - i }));
  assert.equal(authorizeExecutorRequest(request(), perMinute).reason, 'calls_per_minute_exceeded');

  const perTask = context();
  perTask.quotaState.taskCalls[TASK] = 10;
  assert.equal(authorizeExecutorRequest(request(), perTask).reason, 'calls_per_task_exceeded');

  const concurrent = context();
  concurrent.quotaState.activeByAgent.radar = 1;
  assert.equal(authorizeExecutorRequest(request(), concurrent).reason, 'concurrency_limit_exceeded');

  const timedOut = context();
  timedOut.quotaState.startedAtByTask[TASK] = NOW - 20_001;
  assert.equal(authorizeExecutorRequest(request(), timedOut).reason, 'execution_timeout');
});

test('executor gate: enforces input/output size and zero paid, external and model budgets', () => {
  assert.equal(authorizeExecutorRequest(request({ inputBytes: 12001 }), context()).reason, 'input_limit_exceeded');
  assert.equal(authorizeExecutorRequest(request({ outputBytes: 20001 }), context()).reason, 'output_limit_exceeded');
  assert.equal(authorizeExecutorRequest(request({ paidSpendUsd: 0.01 }), context()).reason, 'paid_budget_exceeded');
  assert.equal(authorizeExecutorRequest(request({ externalRequests: 1 }), context()).reason, 'external_budget_exceeded');
  assert.equal(authorizeExecutorRequest(request({ modelCalls: 1 }), context()).reason, 'model_budget_exceeded');
});

test('executor gate: R2/R3 requires a server-verified, unexpired owner approval', () => {
  assert.equal(authorizeExecutorRequest(highRiskRequest({ evidenceRefs: [] }), context()).reason, 'evidence_missing_or_invalid');\n  assert.equal(authorizeExecutorRequest(highRiskRequest(), context()).reason, 'human_approval_missing');
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-1' }), context({
    verifyApproval: verify(null),
  })).reason, 'human_approval_invalid');

  const noOwner = approval({ actor: 'sales' });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-2' }), context({
    verifyApproval: verify(noOwner),
  })).reason, 'approval_not_human_owner');

  const expired = approval({ expiresAt: new Date(NOW).toISOString() });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-3' }), context({
    verifyApproval: verify(expired),
  })).reason, 'human_approval_expired');
});

test('executor gate: binds approval to agent, action, resource, environment and payload hash', () => {
  for (const field of ['agentId', 'action', 'resource', 'environment', 'payloadHash']) {
    const record = approval({ [field]: 'different-value' });
    const result = authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-binding' }), context({
      verifyApproval: verify(record),
    }));
    assert.equal(result.reason, 'approval_binding_mismatch', field);
  }
});

test('executor gate: rejects reused approvals and any agent self-approval', () => {
  const used = context({ verifyApproval: verify(approval()) });
  used.quotaState.usedApprovalNonces.add('synthetic-approval-nonce-001');
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-used' }), used).reason, 'approval_reused');

  const selfApproved = context({ verifyApproval: verify(approval({ actor: 'sales' })) });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-self' }), selfApproved).reason, 'approval_not_human_owner');
});

test('executor gate: a correctly bound approval still cannot activate a disabled agent', () => {
  const result = authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-valid' }), context({
    verifyApproval: verify(approval()),
    activationRegistry: { sales: true },
  }));
  assert.deepEqual(result, { allowed: false, reason: 'agent_disabled', executionStarted: false });
});

test('executor gate: never starts execution or consumes approval while every agent remains disabled', () => {
  const state = context({ verifyApproval: verify(approval()) });
  const result = authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-valid' }), state);
  assert.equal(result.allowed, false);
  assert.equal(result.executionStarted, false);
  assert.equal(state.quotaState.calls.length, 0);
  assert.equal(state.quotaState.taskCalls[TASK] ?? 0, 0);
  assert.equal(state.quotaState.activeByAgent.sales ?? 0, 0);
  assert.equal(state.quotaState.usedApprovalNonces.size, 0);
});
