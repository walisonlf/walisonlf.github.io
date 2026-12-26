import { AGENT_CAPABILITY_CONTRACTS } from './agent-capability-contract.mjs';
import { ACTION_ROUTES } from './orchestrator.mjs';

// Candidate local-only bindings; this registry does not register executable handlers.
const bindings = {
  monitor_source_health: { agentId: 'radar', tool: 'check_cached_source_freshness', resource: 'source_health_metadata', operation: 'read' },
  classify_public_item: { agentId: 'radar', tool: 'classify_cached_public_item', resource: 'ephemeral_classification_buffer', operation: 'write' },
  generate_internal_draft: { agentId: 'marketing', tool: 'generate_internal_content_draft', resource: 'ephemeral_content_draft', operation: 'write' },
  prepare_proposal: { agentId: 'sales', tool: 'create_internal_proposal_draft', resource: 'ephemeral_proposal_draft', operation: 'write' },
  prepare_customer_checklist: { agentId: 'service', tool: 'create_generic_service_checklist', resource: 'ephemeral_checklist_buffer', operation: 'write' },
  build_revenue_plan: { agentId: 'finance', tool: 'calculate_synthetic_revenue_plan', resource: 'ephemeral_financial_simulation', operation: 'write' },
  forecast_recurring_revenue: { agentId: 'finance', tool: 'forecast_synthetic_recurring_revenue', resource: 'ephemeral_financial_simulation', operation: 'write' },
  simulate_operating_cash: { agentId: 'finance', tool: 'simulate_synthetic_cash_flow', resource: 'ephemeral_financial_simulation', operation: 'write' },
  prioritize_sales_opportunity: { agentId: 'sales', tool: 'score_synthetic_opportunity', resource: 'ephemeral_proposal_draft', operation: 'write' },
};

// Explicit inventory of known actions that intentionally have no executor binding.
// Adding an action to ACTION_ROUTES without classifying it here or in bindings fails CI.
export const EXECUTOR_ACTION_DENYLIST = Object.freeze({
  collect_public_sources: 'external_collection_not_enabled',
  compare_sales_funnel_coverage: 'no_allowlisted_tool_for_action',
  publish_content: 'external_publication_requires_owner_approval_and_handler',
  send_customer_message: 'external_messaging_requires_owner_approval_and_handler',
  send_proposal: 'external_messaging_requires_owner_approval_and_handler',
  access_customer_documents: 'sensitive_customer_data_out_of_scope',
  issue_fiscal_document: 'regulated_fiscal_effect_out_of_scope',
  alter_customer_tax_data: 'sensitive_customer_data_mutation_out_of_scope',
  transfer_or_pay_money: 'financial_effect_out_of_scope',
  deploy_production: 'production_change_out_of_scope',
  change_credentials_or_permissions: 'security_control_change_out_of_scope',
});

export const EXECUTOR_ACTION_BINDINGS = Object.freeze(Object.fromEntries(
  Object.entries(bindings).map(([action, binding]) => [action, Object.freeze({
    ...binding,
    mode: 'candidate_local_only',
    handlerStatus: 'not_registered',
    externalRequests: 0,
    modelCalls: 0,
    paidSpendUsd: 0,
  })]),
));

/** Resolve action -> agent -> tool -> resource; unknown or inconsistent bindings deny. */
export function resolveExecutorActionBinding(action, agentId) {
  if (typeof action !== 'string' || !Object.hasOwn(EXECUTOR_ACTION_BINDINGS, action)) return null;
  const binding = EXECUTOR_ACTION_BINDINGS[action];
  if (agentId !== undefined && agentId !== binding.agentId) return null;
  if (ACTION_ROUTES[action] !== binding.agentId) return null;
  const contract = AGENT_CAPABILITY_CONTRACTS[binding.agentId];
  if (!contract || contract.mode !== 'disabled_until_explicit_owner_authorization'
    || !contract.toolsAllowlist.includes(binding.tool)
    || !['read', 'write'].includes(binding.operation)
    || !contract.resources[binding.operation].includes(binding.resource)
    || binding.handlerStatus !== 'not_registered'
    || binding.externalRequests !== 0 || binding.modelCalls !== 0 || binding.paidSpendUsd !== 0) return null;
  return binding;
}
