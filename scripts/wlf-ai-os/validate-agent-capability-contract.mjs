import { AGENT_CAPABILITY_CONTRACTS, GLOBAL_CAPABILITY_DEFAULTS } from '../../wlf-ai-os/agent-capability-contract.mjs';
import { LOGICAL_AGENT_IDS } from '../../wlf-ai-os/protocol.mjs';

const errors = [];
const ids = Object.keys(AGENT_CAPABILITY_CONTRACTS);
const expected = [...LOGICAL_AGENT_IDS].sort();
if (JSON.stringify([...ids].sort()) !== JSON.stringify(expected)) errors.push('agent_inventory_mismatch');

const requiredTools = [
  'toolsAllowlist', 'toolsDenylist', 'resources', 'data', 'limits',
  'dependencies', 'stopOn', 'humanApproval',
];
for (const id of expected) {
  const c = AGENT_CAPABILITY_CONTRACTS[id];
  if (!c || c.id !== id) { errors.push('missing_or_mismatched_contract:' + id); continue; }
  for (const key of requiredTools) if (!(key in c)) errors.push('missing_contract_field:' + id + ':' + key);
  if (c.mode !== 'disabled_until_explicit_owner_authorization') errors.push('task_executor_must_remain_disabled:' + id);
  if (c.internalCycleMode !== 'enabled_by_explicit_owner_authorization' || c.internalCycleScope !== 'deterministic_internal_cycles_only') errors.push('invalid_internal_cycle_scope:' + id);
  for (const flag of ['mayApprove', 'mayDelegate', 'mayCreateCredentials', 'mayUseSecrets', 'externalActionsEnabled']) {
    if (c[flag] !== false) errors.push('unsafe_agent_flag:' + id + ':' + flag);
  }
  if (!Array.isArray(c.toolsAllowlist) || c.toolsAllowlist.length === 0
    || c.toolsAllowlist.some((tool) => typeof tool !== 'string' || tool === '*' || tool.includes('*'))) {
    errors.push('invalid_tool_allowlist:' + id);
  }
  if (!Array.isArray(c.toolsDenylist) || !c.toolsDenylist.includes('shell')
    || !c.toolsDenylist.includes('exec') || !c.toolsDenylist.includes('deploy')) {
    errors.push('incomplete_tool_denylist:' + id);
  }
  if (!Array.isArray(c.resources?.read) || !Array.isArray(c.resources?.write)
    || c.resources.read.length === 0 || c.resources.write.length === 0) errors.push('invalid_resource_scope:' + id);
  if (!Array.isArray(c.data?.mayReceive) || !Array.isArray(c.data?.neverAccess)
    || !c.data.neverAccess.includes('credentials') || !c.data.neverAccess.includes('secrets')) {
    errors.push('invalid_data_boundary:' + id);
  }
  const l = c.limits ?? {};
  for (const key of ['maxCallsPerMinute','maxCallsPerTask','concurrency','maxTaskDurationMs','maxInputBytes','maxOutputBytes']) {
    if (!Number.isSafeInteger(l[key]) || l[key] <= 0) errors.push('invalid_limit:' + id + ':' + key);
  }
  if (l.concurrency !== 1) errors.push('concurrency_must_default_to_one:' + id);
  if (c.externalRequestsPerMinute !== 0 || c.modelCallsPerTask !== 0
    || c.paidSpendUsdPerDay !== 0 || c.paidSpendUsdPerTask !== 0) errors.push('nonzero_cost_or_external_budget:' + id);
  if (Object.values(c.dependencies ?? {}).some((value) => value !== false)) errors.push('enabled_dependency:' + id);
  if (!Array.isArray(c.stopOn) || !c.stopOn.includes('unknown_tool_or_resource')
    || !c.stopOn.includes('identity_missing_or_invalid') || !c.stopOn.includes('timeout')) {
    errors.push('incomplete_stop_conditions:' + id);
  }
  if (c.humanApproval?.approver !== 'owner' || c.humanApproval?.agentMayApprove !== false
    || c.humanApproval?.approvalMustBeServerVerified !== true || c.humanApproval?.evidenceMinimum < 1
    || !c.humanApproval?.requiredForRisk?.includes('R2')
    || !c.humanApproval?.requiredForRisk?.includes('R3')) errors.push('invalid_human_approval_contract:' + id);
}
for (const [key, value] of Object.entries({
  defaultDecision: 'DENY', unknownAgent: 'DENY', unknownTool: 'DENY',
  unknownResource: 'DENY', missingContract: 'DENY', malformedContract: 'DENY',
})) if (GLOBAL_CAPABILITY_DEFAULTS[key] !== value) errors.push('global_default_not_fail_closed:' + key);
if (GLOBAL_CAPABILITY_DEFAULTS.agentActivationAllowed !== false) errors.push('task_executor_must_remain_disabled');
if (GLOBAL_CAPABILITY_DEFAULTS.internalCycleActivationAllowed !== true) errors.push('internal_cycle_activation_not_enabled');
for (const key of ['externalActionsAllowed','d1RemoteAllowed','queueAllowed','credentialsAllowed']) {
  if (GLOBAL_CAPABILITY_DEFAULTS[key] !== false) errors.push('global_gate_enabled:' + key);
}
if (GLOBAL_CAPABILITY_DEFAULTS.paidSpendUsdPerDay !== 0 || GLOBAL_CAPABILITY_DEFAULTS.paidSpendUsdPerTask !== 0) {
  errors.push('global_paid_budget_not_zero');
}
if (errors.length) {
  console.error('Agent capability contract INVALID:', [...new Set(errors)].join(', '));
  process.exitCode = 1;
} else {
  console.log('Agent capability contract VALID: 9/9 contracts; task executors remain disabled; deterministic internal cycles are owner-authorized, deny-by-default, zero paid budget, no remote D1/queue/external dependencies.');
}
