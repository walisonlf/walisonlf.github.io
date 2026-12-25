import test from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_REGISTRY, ACTION_POLICIES } from '../wlf-ai-os/policy.mjs';
import { ACTION_ROUTES } from '../wlf-ai-os/orchestrator.mjs';
import { AGENT_IDS, LOGICAL_AGENT_IDS } from '../wlf-ai-os/protocol.mjs';
import { inspectAgentGovernance } from '../wlf-ai-os/agent-diagnostics.mjs';

test('agent governance: validates the nine logical agents and separates the human owner identity', () => {
  const result = inspectAgentGovernance();

  assert.equal(result.status, 'valid');
  assert.equal(result.valid, true);
  assert.equal(result.readOnly, true);
  assert.equal(result.executionStarted, false);
  assert.equal(result.executionState, 'not_observed');
  assert.equal(result.expectedAgentCount, 9);
  assert.equal(result.registeredAgentCount, 9);
  assert.equal(result.ownerIsAgent, false);
  assert.ok(LOGICAL_AGENT_IDS.includes('central'));
  assert.ok(!LOGICAL_AGENT_IDS.includes('owner'));
  assert.ok(AGENT_IDS.includes('owner'));
  assert.equal(result.agentApprovalPermissionCount, 0);
  assert.equal(result.humanOwnerRouteCount, 2);
  assert.equal(result.ownerApprovalRouteCount, 2);
  assert.equal(result.routedActionCount, 20);
  assert.equal(result.agents.reduce((sum, agent) => sum + agent.routedActionCount, 0), 18);
  assert.deepEqual(result.errors, []);
});

test('agent governance: reports duplicate and missing registry entries deterministically', () => {
  const registry = [
    ...AGENT_REGISTRY,
    { ...AGENT_REGISTRY[0]! },
  ].filter((agent) => agent.id !== 'finance');

  const result = inspectAgentGovernance({ registry });

  assert.equal(result.status, 'invalid');
  assert.ok(result.errors.includes('duplicate_agent_id:central'));
  assert.ok(result.errors.includes('missing_agent:finance'));
  assert.equal(result.executionStarted, false);
});

test('agent governance: never treats the human owner as a registered logical agent', () => {
  const registry = [
    ...AGENT_REGISTRY,
    { id: 'owner', name: 'Owner', purpose: 'Human owner', mayApprove: false },
  ];

  const result = inspectAgentGovernance({ registry });

  assert.equal(result.status, 'invalid');
  assert.equal(result.ownerIsAgent, true);
  assert.ok(result.errors.includes('human_owner_must_not_be_registered_as_agent'));
});

test('agent governance: rejects agent approval permissions even if a single registry entry enables them', () => {
  const registry = AGENT_REGISTRY.map((agent) =>
    agent.id === 'sales' ? { ...agent, mayApprove: true } : agent
  );

  const result = inspectAgentGovernance({ registry });

  assert.equal(result.status, 'invalid');
  assert.equal(result.agentApprovalPermissionCount, 1);
  assert.ok(result.errors.includes('agent_approval_permission_forbidden:sales'));
});

test('agent governance: requires every action policy to have exactly one valid route', () => {
  const actionPolicies = {
    ...ACTION_POLICIES,
    orphan_policy: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  };
  const actionRoutes = { ...ACTION_ROUTES };
  delete actionRoutes.classify_public_item;
  actionRoutes.orphan_route = 'radar';

  const result = inspectAgentGovernance({ actionPolicies, actionRoutes });

  assert.equal(result.status, 'invalid');
  assert.ok(result.errors.includes('action_route_missing:classify_public_item'));
  assert.ok(result.errors.includes('route_without_action_policy:orphan_route'));
  assert.ok(result.errors.includes('action_route_missing:orphan_policy'));
});

test('agent governance: requires high-risk policies and human-owner routes to remain approval-gated', () => {
  const actionPolicies = {
    ...ACTION_POLICIES,
    transfer_or_pay_money: {
      ...ACTION_POLICIES.transfer_or_pay_money!,
      requiresApproval: false,
      automatic: true,
    },
    deploy_production: {
      ...ACTION_POLICIES.deploy_production!,
      requiresApproval: false,
    },
  };

  const result = inspectAgentGovernance({ actionPolicies });

  assert.equal(result.status, 'invalid');
  assert.ok(result.errors.includes('human_owner_route_without_approval:transfer_or_pay_money'));
  assert.ok(result.errors.includes('human_owner_route_marked_automatic:transfer_or_pay_money'));
  assert.ok(result.errors.includes('high_risk_action_without_approval:deploy_production'));
  assert.ok(result.errors.includes('approval_action_marked_automatic:transfer_or_pay_money'));
});

test('agent governance: rejects invalid policy data and unknown route destinations', () => {
  const actionPolicies = {
    ...ACTION_POLICIES,
    classify_public_item: {
      ...ACTION_POLICIES.classify_public_item!,
      minimumRisk: 'R9',
      evidenceMinimum: -1,
    },
  };
  const actionRoutes = {
    ...ACTION_ROUTES,
    classify_public_item: 'unknown-agent',
  };

  const result = inspectAgentGovernance({ actionPolicies, actionRoutes });

  assert.equal(result.status, 'invalid');
  assert.ok(result.errors.includes('invalid_action_risk:classify_public_item'));
  assert.ok(result.errors.includes('invalid_action_evidence_minimum:classify_public_item'));
  assert.ok(result.errors.includes('unknown_route_destination:classify_public_item'));
});

test('agent governance: fails closed for malformed inputs and does not mutate source contracts', () => {
  const registry = structuredClone(AGENT_REGISTRY);
  const actionPolicies = structuredClone(ACTION_POLICIES);
  const actionRoutes = structuredClone(ACTION_ROUTES);
  const originals = {
    registry: structuredClone(registry),
    actionPolicies: structuredClone(actionPolicies),
    actionRoutes: structuredClone(actionRoutes),
  };

  const result = inspectAgentGovernance({ registry, actionPolicies, actionRoutes });
  const unavailable = inspectAgentGovernance({ registry: null as unknown as object[] });

  assert.equal(result.status, 'valid');
  assert.equal(unavailable.status, 'unavailable');
  assert.deepEqual(registry, originals.registry);
  assert.deepEqual(actionPolicies, originals.actionPolicies);
  assert.deepEqual(actionRoutes, originals.actionRoutes);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.agents), true);
  assert.equal(Object.isFrozen(result.errors), true);
});
