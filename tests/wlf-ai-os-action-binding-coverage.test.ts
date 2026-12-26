import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_POLICIES, getActionPolicy } from '../wlf-ai-os/policy.mjs';
import { ACTION_ROUTES } from '../wlf-ai-os/orchestrator.mjs';
import { AGENT_CAPABILITY_CONTRACTS } from '../wlf-ai-os/agent-capability-contract.mjs';
import {
  EXECUTOR_ACTION_BINDINGS,
  EXECUTOR_ACTION_DENYLIST,
  resolveExecutorActionBinding,
} from '../wlf-ai-os/executor-action-bindings.mjs';

const routeActions = Object.keys(ACTION_ROUTES).sort();
const policyActions = Object.keys(ACTION_POLICIES).sort();
const boundActions = Object.keys(EXECUTOR_ACTION_BINDINGS).sort();
const deniedActions = Object.keys(EXECUTOR_ACTION_DENYLIST).sort();

test('every routed action is explicitly classified exactly once', () => {
  assert.deepEqual(policyActions, routeActions, 'every routed action must have a policy');
  assert.deepEqual(
    [...boundActions, ...deniedActions].sort(),
    routeActions,
    'every routed action must be either a candidate binding or an explicit deny entry',
  );
  assert.equal(new Set([...boundActions, ...deniedActions]).size, routeActions.length,
    'an action must not be both classified twice or omitted');
  for (const [action, reason] of Object.entries(EXECUTOR_ACTION_DENYLIST)) {
    assert.equal(typeof reason, 'string', action);
    assert.ok(reason.length >= 8, action);
    assert.equal(resolveExecutorActionBinding(action), null, action);
  }
});

test('only low-risk local candidates may appear in the binding registry', () => {
  for (const [action, binding] of Object.entries(EXECUTOR_ACTION_BINDINGS)) {
    const policy = getActionPolicy(action);
    const contract = AGENT_CAPABILITY_CONTRACTS[binding.agentId as keyof typeof AGENT_CAPABILITY_CONTRACTS];
    assert.ok(policy, action);
    assert.ok(['R0', 'R1'].includes(policy.minimumRisk), action);
    assert.equal(policy.requiresApproval, false, action);
    assert.equal(policy.automatic, true, action);
    assert.ok(contract, action);
    assert.equal(contract.mode, 'disabled_until_explicit_owner_authorization', action);
    assert.equal(contract.externalActionsEnabled, false, action);
    assert.equal(binding.mode, 'candidate_local_only', action);
    assert.equal(binding.handlerStatus, 'not_registered', action);
    assert.equal(binding.externalRequests, 0, action);
    assert.equal(binding.modelCalls, 0, action);
    assert.equal(binding.paidSpendUsd, 0, action);
    assert.equal(resolveExecutorActionBinding(action, binding.agentId), binding, action);
  }
});

test('all R2/R3 and sensitive actions remain explicitly denied without handlers', () => {
  for (const action of routeActions) {
    const policy = getActionPolicy(action)!;
    if (['R2', 'R3'].includes(policy.minimumRisk) || policy.requiresApproval) {
      assert.ok(Object.hasOwn(EXECUTOR_ACTION_DENYLIST, action), action);
      assert.equal(Object.hasOwn(EXECUTOR_ACTION_BINDINGS, action), false, action);
    }
  }
  for (const action of [
    'publish_content', 'send_customer_message', 'send_proposal',
    'access_customer_documents', 'issue_fiscal_document', 'alter_customer_tax_data',
    'transfer_or_pay_money', 'deploy_production', 'change_credentials_or_permissions',
  ]) {
    assert.ok(Object.hasOwn(EXECUTOR_ACTION_DENYLIST, action), action);
    assert.equal(resolveExecutorActionBinding(action), null, action);
  }
});

test('unknown, malformed and agent-mismatched requests fail closed', () => {
  assert.equal(resolveExecutorActionBinding('not_an_action'), null);
  assert.equal(resolveExecutorActionBinding(null as unknown as string), null);
  assert.equal(resolveExecutorActionBinding('classify_public_item', 'marketing'), null);
  assert.equal(resolveExecutorActionBinding('classify_public_item', 'radar'), EXECUTOR_ACTION_BINDINGS.classify_public_item);
});
