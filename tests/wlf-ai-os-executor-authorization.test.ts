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
    agentId: 'radar',
    tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer',
    operation: 'write',
    action: 'classify_public_item',
    risk: 'R0',
    taskId: TASK,
    environment: 'local-test',
    payloadHash: HASH,
    inputBytes: 100,
    outputBytes: 100,
    paidSpendUsd: 0,
    externalRequests: 0,
    modelCalls: 0,
    evidenceRefs: ['wlf://synthetic/evidence/1'],
    dataClasses: ['cached_public_tax_items'],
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
    dataClasses: undefined,
    ...overrides,
  });
}
function verify(record: unknown) {
  return () => record;
}

test('executor gate: denies unknown agent, tool, resource, operation, action route and extra fields', () => {
  assert.equal(authorizeExecutorRequest(request({ agentId: 'intruder' }), context()).reason, 'unknown_agent');
  assert.equal(authorizeExecutorRequest(request({ tool: 'shell' }), context()).reason, 'tool_not_allowlisted');
  assert.equal(authorizeExecutorRequest(request({ tool: 'x_unknown' }), context()).reason, 'tool_not_allowlisted');
  assert.equal(authorizeExecutorRequest(request({ resource: 'production_db' }), context()).reason, 'resource_out_of_scope');
  assert.equal(authorizeExecutorRequest(request({ operation: 'admin' }), context()).reason, 'unknown_operation');
  assert.equal(authorizeExecutorRequest(request({ action: 'send_proposal' }), context()).reason, 'invalid_execution_binding');
  assert.equal(authorizeExecutorRequest({ ...request(), approval: { actor: 'owner' } }, context()).reason, 'invalid_executor_request');
});

test('executor gate: denies unapproved data classes and missing server-owned ledger/dependencies', () => {
  assert.equal(authorizeExecutorRequest(request({ dataClasses: ['credentials'] }), context()).reason, 'data_classification_denied');
  assert.equal(authorizeExecutorRequest(request(), { dependenciesReady: true }).reason, 'quota_ledger_unavailable');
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

test('executor gate: both R2 and R3 require evidence and a server-verified owner approval', () => {
  assert.equal(authorizeExecutorRequest(highRiskRequest({ evidenceRefs: [] }), context()).reason, 'evidence_missing_or_invalid');
  assert.equal(authorizeExecutorRequest(highRiskRequest(), context()).reason, 'human_approval_missing');
  for (const risk of ['R2', 'R3']) {
    const result = authorizeExecutorRequest(highRiskRequest({ risk, approvalRef: 'approval-valid' }), context({
      verifyApproval: verify(approval()),
    }));
    assert.equal(result.reason, 'agent_disabled');
    assert.equal(result.executionStarted, false);
  }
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

test('executor gate: rejects reused approval nonce, invalid nonce and agent self-approval', () => {
  const used = context({ verifyApproval: verify(approval()) });
  used.quotaState.usedApprovalNonces.add('synthetic-approval-nonce-001');
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-used' }), used).reason, 'approval_reused');

  const invalidNonce = context({ verifyApproval: verify(approval({ nonce: 'short' })) });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-nonce' }), invalidNonce).reason, 'approval_nonce_invalid');

  const selfApproved = context({ verifyApproval: verify(approval({ actor: 'sales' })) });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-self' }), selfApproved).reason, 'approval_not_human_owner');
});

test('executor gate: rejects verifier exceptions and refuses client-supplied approval fields', () => {
  const verifierFailure = context({ verifyApproval: () => { throw new Error('synthetic verifier failure'); } });
  assert.equal(authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-error' }), verifierFailure).reason, 'human_approval_verification_failed');
  assert.equal(authorizeExecutorRequest({ ...highRiskRequest(), approval: approval() }, context()).reason, 'invalid_executor_request');
});

test('executor gate: even a correctly bound approval and activation flag cannot enable a disabled contract', () => {
  const result = authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-valid' }), context({
    verifyApproval: verify(approval()),
    activationRegistry: { sales: true },
  }));
  assert.deepEqual(result, { allowed: false, reason: 'agent_disabled', executionStarted: false });
});

test('executor gate: blocked requests never start work, reserve quota or consume approval', () => {
  const state = context({ verifyApproval: verify(approval()) });
  const result = authorizeExecutorRequest(highRiskRequest({ approvalRef: 'approval-valid' }), state);
  assert.equal(result.allowed, false);
  assert.equal(result.executionStarted, false);
  assert.equal(state.quotaState.calls.length, 0);
  assert.equal(state.quotaState.taskCalls[TASK] ?? 0, 0);
  assert.equal(state.quotaState.activeByAgent.sales ?? 0, 0);
  assert.equal(state.quotaState.usedApprovalNonces.size, 0);
});
