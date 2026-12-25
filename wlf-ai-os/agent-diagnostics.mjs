import { HUMAN_ACTOR_IDS, LOGICAL_AGENT_IDS } from './protocol.mjs';
import { AGENT_REGISTRY, ACTION_POLICIES } from './policy.mjs';
import { ACTION_ROUTES } from './orchestrator.mjs';

const RISK_SCORE = Object.freeze({ R0: 0, R1: 1, R2: 2, R3: 3 });
const OWNER_ID = 'owner';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function unavailableResult() {
  return Object.freeze({
    status: 'unavailable',
    valid: false,
    readOnly: true,
    executionState: 'not_observed',
    executionStarted: false,
    expectedAgentCount: LOGICAL_AGENT_IDS.length,
    registeredAgentCount: null,
    logicalAgentsFoundCount: null,
    ownerIsAgent: null,
    agentApprovalPermissionCount: null,
    agentsWithoutExplicitApprovalDenial: null,
    humanOwnerRouteCount: null,
    ownerApprovalRouteCount: null,
    routedActionCount: null,
    policyActionCount: null,
    agents: Object.freeze([]),
    errors: Object.freeze(['invalid_diagnostics_input']),
  });
}

/**
 * @typedef {{id: string, name: string, purpose: string, mayApprove: boolean, routedActionCount: number}} AgentDiagnostic
 * @typedef {{
 *   status: 'valid' | 'invalid' | 'unavailable', valid: boolean, readOnly: true,
 *   executionState: 'not_observed', executionStarted: false, expectedAgentCount: number,
 *   registeredAgentCount: number | null, logicalAgentsFoundCount: number | null,
 *   ownerIsAgent: boolean | null, agentApprovalPermissionCount: number | null,
 *   agentsWithoutExplicitApprovalDenial: number | null, humanOwnerRouteCount: number | null,
 *   ownerApprovalRouteCount: number | null, routedActionCount: number | null,
 *   policyActionCount: number | null, agents: AgentDiagnostic[], errors: string[]
 * }} AgentGovernanceResult
 */

/**
 * Audits the static WLF-NX agent registry, action policies and routes.
 * This is a pure diagnostic: it does not inspect runtime execution or perform I/O.
 *
 * @param {{registry?: unknown, actionPolicies?: unknown, actionRoutes?: unknown, logicalAgentIds?: unknown, humanActorIds?: unknown}} [options]
 * @returns {Readonly<AgentGovernanceResult>}
 */
export function inspectAgentGovernance(options = {}) {
  if (!isRecord(options)) return unavailableResult();

  const registry = Object.prototype.hasOwnProperty.call(options, 'registry') ? options.registry : AGENT_REGISTRY;
  const actionPolicies = Object.prototype.hasOwnProperty.call(options, 'actionPolicies') ? options.actionPolicies : ACTION_POLICIES;
  const actionRoutes = Object.prototype.hasOwnProperty.call(options, 'actionRoutes') ? options.actionRoutes : ACTION_ROUTES;
  const logicalAgentIds = Object.prototype.hasOwnProperty.call(options, 'logicalAgentIds') ? options.logicalAgentIds : LOGICAL_AGENT_IDS;
  const humanActorIds = Object.prototype.hasOwnProperty.call(options, 'humanActorIds') ? options.humanActorIds : HUMAN_ACTOR_IDS;

  if (!Array.isArray(registry) || !isRecord(actionPolicies) || !isRecord(actionRoutes)
    || !Array.isArray(logicalAgentIds) || !Array.isArray(humanActorIds)
    || !logicalAgentIds.every((id) => typeof id === 'string' && id.length > 0)
    || !humanActorIds.every((id) => typeof id === 'string' && id.length > 0)) {
    return unavailableResult();
  }

  const errors = [];
  const expectedIds = new Set(logicalAgentIds);
  const humanIds = new Set(humanActorIds);
  if (expectedIds.size !== logicalAgentIds.length || expectedIds.has(OWNER_ID)
    || !expectedIds.has('central') || !humanIds.has(OWNER_ID)) {
    errors.push('invalid_agent_identity_contract');
  }

  const seenIds = new Set();
  const agentById = new Map();
  let ownerIsAgent = false;
  let agentApprovalPermissionCount = 0;
  let agentsWithoutExplicitApprovalDenial = 0;

  for (let index = 0; index < registry.length; index += 1) {
    const agent = registry[index];
    if (!isRecord(agent)) {
      errors.push('invalid_agent_record:' + index);
      continue;
    }

    const id = typeof agent.id === 'string' ? agent.id : '';
    if (id === OWNER_ID) {
      ownerIsAgent = true;
      errors.push('human_owner_must_not_be_registered_as_agent');
    } else if (!expectedIds.has(id)) {
      errors.push('unknown_registered_agent:' + (id || 'missing_id'));
    }

    if (!id) errors.push('invalid_agent_id:' + index);
    if (id && seenIds.has(id)) errors.push('duplicate_agent_id:' + id);
    if (id) seenIds.add(id);

    if (typeof agent.name !== 'string' || agent.name.trim().length === 0 || agent.name.length > 120) {
      errors.push('invalid_agent_name:' + (id || index));
    }
    if (typeof agent.purpose !== 'string' || agent.purpose.trim().length === 0 || agent.purpose.length > 300) {
      errors.push('invalid_agent_purpose:' + (id || index));
    }
    if (agent.mayApprove !== false) {
      agentsWithoutExplicitApprovalDenial += 1;
      if (agent.mayApprove === true) agentApprovalPermissionCount += 1;
      errors.push('agent_approval_permission_forbidden:' + (id || index));
    }

    if (expectedIds.has(id) && !agentById.has(id)) agentById.set(id, agent);
  }

  for (const id of logicalAgentIds) {
    if (!seenIds.has(id)) errors.push('missing_agent:' + id);
  }

  const policyActions = Object.keys(actionPolicies);
  const routeActions = Object.keys(actionRoutes);
  const actionPolicyKeys = new Set(policyActions);
  const routeCounts = new Map(logicalAgentIds.map((id) => [id, 0]));
  let humanOwnerRouteCount = 0;
  let ownerApprovalRouteCount = 0;
  let routedActionCount = 0;

  for (const action of policyActions) {
    if (!Object.prototype.hasOwnProperty.call(actionRoutes, action)) {
      errors.push('action_route_missing:' + action);
    }
  }
  for (const action of routeActions) {
    if (!actionPolicyKeys.has(action)) errors.push('route_without_action_policy:' + action);
  }

  for (const action of policyActions) {
    const policy = actionPolicies[action];
    if (!isRecord(policy)) {
      errors.push('invalid_action_policy:' + action);
      continue;
    }

    const risk = RISK_SCORE[policy.minimumRisk];
    if (risk === undefined) errors.push('invalid_action_risk:' + action);
    if (typeof policy.requiresApproval !== 'boolean') errors.push('invalid_action_approval_policy:' + action);
    if (!Number.isSafeInteger(policy.evidenceMinimum) || policy.evidenceMinimum < 0 || policy.evidenceMinimum > 10) {
      errors.push('invalid_action_evidence_minimum:' + action);
    }
    if (typeof policy.automatic !== 'boolean') errors.push('invalid_action_automatic_policy:' + action);

    if (risk !== undefined && risk >= RISK_SCORE.R2 && policy.requiresApproval !== true) {
      errors.push('high_risk_action_without_approval:' + action);
    }
    if ((policy.requiresApproval === true || (risk !== undefined && risk >= RISK_SCORE.R2))
      && policy.automatic !== false) {
      errors.push('approval_action_marked_automatic:' + action);
    }

    if (!Object.prototype.hasOwnProperty.call(actionRoutes, action)) continue;
    const destination = actionRoutes[action];
    if (typeof destination !== 'string' || destination.trim().length === 0) {
      errors.push('invalid_route_destination:' + action);
      continue;
    }
    if (humanIds.has(destination)) {
      if (destination === OWNER_ID) {
        humanOwnerRouteCount += 1;
        if (policy.requiresApproval === true && policy.automatic === false
          && risk !== undefined && risk >= RISK_SCORE.R2) {
          ownerApprovalRouteCount += 1;
        }
        if (policy.requiresApproval !== true) errors.push('human_owner_route_without_approval:' + action);
        if (policy.automatic !== false) errors.push('human_owner_route_marked_automatic:' + action);
        if (risk !== undefined && risk < RISK_SCORE.R2) errors.push('human_owner_route_below_review_risk:' + action);
      }
      routedActionCount += 1;
      continue;
    }
    if (!expectedIds.has(destination)) {
      errors.push('unknown_route_destination:' + action);
      continue;
    }
    routeCounts.set(destination, (routeCounts.get(destination) ?? 0) + 1);
    routedActionCount += 1;
  }

  const agents = logicalAgentIds
    .filter((id) => agentById.has(id))
    .map((id) => {
      const agent = agentById.get(id);
      return Object.freeze({
        id,
        name: typeof agent.name === 'string' ? agent.name : '',
        purpose: typeof agent.purpose === 'string' ? agent.purpose : '',
        mayApprove: agent.mayApprove === true,
        routedActionCount: routeCounts.get(id) ?? 0,
      });
    });

  const uniqueErrors = Object.freeze([...new Set(errors)].sort());
  const valid = uniqueErrors.length === 0;
  return Object.freeze({
    status: valid ? 'valid' : 'invalid',
    valid,
    readOnly: true,
    executionState: 'not_observed',
    executionStarted: false,
    expectedAgentCount: logicalAgentIds.length,
    registeredAgentCount: registry.length,
    logicalAgentsFoundCount: agentById.size,
    ownerIsAgent,
    agentApprovalPermissionCount,
    agentsWithoutExplicitApprovalDenial,
    humanOwnerRouteCount,
    ownerApprovalRouteCount,
    routedActionCount,
    policyActionCount: policyActions.length,
    agents: Object.freeze(agents),
    errors: uniqueErrors,
  });
}
