import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_ROUTES } from '../wlf-ai-os/orchestrator.mjs';
import { AGENT_CAPABILITY_CONTRACTS } from '../wlf-ai-os/agent-capability-contract.mjs';
import { EXECUTOR_ACTION_BINDINGS, resolveExecutorActionBinding } from '../wlf-ai-os/executor-action-bindings.mjs';

const contractFor = (agentId: string) => AGENT_CAPABILITY_CONTRACTS[
  agentId as keyof typeof AGENT_CAPABILITY_CONTRACTS
];

test('action bindings match route, explicit tool allowlist and resource scope', () => {
  for (const [action, binding] of Object.entries(EXECUTOR_ACTION_BINDINGS)) {
    const contract = contractFor(binding.agentId);
    assert.equal(ACTION_ROUTES[action], binding.agentId, action);
    assert.ok(contract.toolsAllowlist.includes(binding.tool), action);
    assert.ok(binding.operation === 'read' || binding.operation === 'write', action);
    const resourceScope = binding.operation === 'read' ? contract.resources.read : contract.resources.write;
    assert.ok(resourceScope.includes(binding.resource), action);
    assert.equal(binding.mode, 'candidate_local_only');
    assert.equal(binding.handlerStatus, 'not_registered');
    assert.equal(binding.externalRequests, 0);
    assert.equal(binding.modelCalls, 0);
    assert.equal(binding.paidSpendUsd, 0);
    assert.equal(resolveExecutorActionBinding(action, binding.agentId), binding);
  }
});

test('unknown, mismatched and unsafe actions fail closed', () => {
  for (const [action, agent] of [
    ['unknown_action', 'radar'], ['classify_public_item', 'marketing'],
    ['collect_public_sources', 'radar'], ['compare_sales_funnel_coverage', 'finance'],
    ['publish_content', 'marketing'], ['send_customer_message', 'service'],
    ['issue_fiscal_document', 'fiscal'], ['transfer_or_pay_money', 'owner'],
    ['deploy_production', 'product'],
  ]) assert.equal(resolveExecutorActionBinding(action, agent), null, action);
});

test('candidate bindings never activate agents or external dependencies', () => {
  for (const binding of Object.values(EXECUTOR_ACTION_BINDINGS)) {
    const contract = contractFor(binding.agentId);
    assert.equal(contract.mode, 'disabled_until_explicit_owner_authorization');
    assert.equal(contract.externalActionsEnabled, false);
    assert.equal(contract.dependencies.d1Remote, false);
    assert.equal(contract.dependencies.queue, false);
  }
});
