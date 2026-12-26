import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_REGISTRY, ACTION_POLICIES } from '../wlf-ai-os/policy.mjs';
import { ACTION_ROUTES } from '../wlf-ai-os/orchestrator.mjs';
import { LOGICAL_AGENT_IDS } from '../wlf-ai-os/protocol.mjs';
import { inspectAgentGovernance } from '../wlf-ai-os/agent-diagnostics.mjs';

const EXPECTED_ROUTES = Object.freeze({
  central: [],
  fiscal: ['alter_customer_tax_data', 'issue_fiscal_document'],
  radar: ['classify_public_item', 'collect_public_sources', 'monitor_source_health'],
  sales: ['prepare_proposal', 'prioritize_sales_opportunity', 'send_proposal'],
  service: ['access_customer_documents', 'prepare_customer_checklist', 'send_customer_message'],
  marketing: ['generate_internal_draft', 'publish_content'],
  product: ['deploy_production'],
  finance: ['build_revenue_plan', 'compare_sales_funnel_coverage', 'forecast_recurring_revenue', 'simulate_operating_cash'],
  audit: [],
} as const);

test('agent readiness: preserves the exact nine-agent inventory and route assignment', () => {
  assert.deepEqual(LOGICAL_AGENT_IDS, Object.keys(EXPECTED_ROUTES));
  assert.equal(AGENT_REGISTRY.length, 9);
  assert.deepEqual(AGENT_REGISTRY.map((agent) => agent.id), LOGICAL_AGENT_IDS);

  for (const agent of AGENT_REGISTRY) {
    assert.equal(agent.mayApprove, false, agent.id + ' must never approve');
    const assigned = Object.entries(ACTION_ROUTES)
      .filter(([, destination]) => destination === agent.id)
      .map(([action]) => action)
      .sort();
    const expected = EXPECTED_ROUTES[agent.id as keyof typeof EXPECTED_ROUTES];
    assert.deepEqual(assigned, [...expected].sort(), agent.id + ' route scope changed');
  }
});

test('agent readiness: every action has one known destination and a policy', () => {
  assert.deepEqual(Object.keys(ACTION_ROUTES).sort(), Object.keys(ACTION_POLICIES).sort());
  for (const [action, destination] of Object.entries(ACTION_ROUTES)) {
    assert.ok(LOGICAL_AGENT_IDS.includes(destination) || destination === 'owner', action + ' has unknown destination');
    const policy = ACTION_POLICIES[action as keyof typeof ACTION_POLICIES];
    assert.ok(policy, action + ' has no policy');
    assert.ok(['R0', 'R1', 'R2', 'R3'].includes(policy.minimumRisk), action + ' has invalid risk');
    assert.equal(typeof policy.requiresApproval, 'boolean');
    assert.equal(typeof policy.automatic, 'boolean');
    assert.ok(Number.isSafeInteger(policy.evidenceMinimum));
    if (['R2', 'R3'].includes(policy.minimumRisk)) {
      assert.equal(policy.requiresApproval, true, action + ' must require human approval');
      assert.equal(policy.automatic, false, action + ' must never be marked automatic');
      assert.ok(policy.evidenceMinimum >= 1, action + ' must require evidence');
    }
  }
});

test('agent readiness: governance is read-only and explicitly does not observe or start execution', () => {
  const result = inspectAgentGovernance();
  assert.equal(result.status, 'valid');
  assert.equal(result.expectedAgentCount, 9);
  assert.equal(result.registeredAgentCount, 9);
  assert.equal(result.agentApprovalPermissionCount, 0);
  assert.equal(result.routedActionCount, 20);
  assert.equal(result.executionState, 'not_observed');
  assert.equal(result.executionStarted, false);
  assert.equal(result.readOnly, true);
  assert.deepEqual(result.errors, []);
});
