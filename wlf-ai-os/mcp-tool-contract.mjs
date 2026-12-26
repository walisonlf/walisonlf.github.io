export const MCP_TOOL_CATALOG_VERSION = '1.0.0';
export const INTERNAL_MCP_TOOL_CATALOG = Object.freeze({
  wlf_neuralese_validate: Object.freeze({ access: 'owner', operation: 'read_only_validation', writes: false, externalEffects: false, requiresSubmitSwitch: false }),
  wlf_neuralese_list_tasks: Object.freeze({ access: 'owner', operation: 'read_only_audit_snapshot', writes: false, externalEffects: false, requiresSubmitSwitch: false }),
  wlf_neuralese_submit: Object.freeze({ access: 'owner', operation: 'enqueue_internal_task', writes: true, externalEffects: false, requiresSubmitSwitch: true }),
});
export const INTERNAL_MCP_DEFAULTS = Object.freeze({
  decision: 'DENY', enabledByDefault: false, publicExposure: false, approvals: false, execution: false,
  externalEffects: false, paidSpendUsd: 0, maxRequestBytes: 32768, maxSourceBytes: 16384, maxListLimit: 50,
});
export function authorizeInternalMcpTool({ toolName, env, principal, hostAllowed = false } = {}) {
  const contract = INTERNAL_MCP_TOOL_CATALOG[toolName];
  if (!contract) return Object.freeze({ allowed: false, reason: 'unknown_mcp_tool' });
  if (env?.WLF_AI_OS_MCP_ENABLED !== 'true') return Object.freeze({ allowed: false, reason: 'mcp_kill_switch_off' });
  if (principal?.actor !== 'owner') return Object.freeze({ allowed: false, reason: 'owner_access_required' });
  if (hostAllowed !== true) return Object.freeze({ allowed: false, reason: 'mcp_host_not_allowlisted' });
  if (contract.requiresSubmitSwitch && env?.WLF_AI_OS_MCP_SUBMIT_ENABLED !== 'true') return Object.freeze({ allowed: false, reason: 'mcp_submit_switch_off' });
  return Object.freeze({ allowed: true, reason: 'explicit_internal_allowlist_match' });
}
