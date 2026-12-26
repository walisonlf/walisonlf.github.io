import { AGENT_CAPABILITY_CONTRACTS } from './agent-capability-contract.mjs';
import { getActionPolicy } from './policy.mjs';
import { ACTION_ROUTES } from './orchestrator.mjs';

const RISK_SCORE = Object.freeze({ R0: 0, R1: 1, R2: 2, R3: 3 });
const SHA256 = /^[a-f0-9]{64}$/i;
const APPROVAL_BINDINGS = ['agentId', 'action', 'resource', 'environment', 'payloadHash'];

function deny(reason) {
  return Object.freeze({ allowed: false, reason, executionStarted: false });
}
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function matchesDenylist(tool, patterns) {
  return patterns.some((pattern) => {
    if (pattern === tool) return true;
    if (pattern.startsWith('*')) return tool.endsWith(pattern.slice(1));
    if (pattern.endsWith('*')) return tool.startsWith(pattern.slice(0, -1));
    return false;
  });
}
function sameBinding(record, expected) {
  return APPROVAL_BINDINGS.every((key) => record[key] === expected[key]);
}

/**
 * Single fail-closed authorization gate for any future executor.
 * The context is server-owned dependency injection; never construct it from
 * request headers/body. This function authorizes only and never executes work.
 */
export function authorizeExecutorRequest(request, context = {}) {
  if (!isRecord(request) || Object.keys(request).some((key) => ![
    'agentId', 'tool', 'resource', 'operation', 'action', 'risk', 'taskId',
    'environment', 'payloadHash', 'approvalRef', 'inputBytes', 'outputBytes', 'evidenceRefs', 'dataClasses',
    'paidSpendUsd', 'externalRequests', 'modelCalls',
  ].includes(key))) return deny('invalid_executor_request');

  const contract = AGENT_CAPABILITY_CONTRACTS[request.agentId];
  if (!Object.hasOwn(AGENT_CAPABILITY_CONTRACTS, request.agentId) || !contract) return deny('unknown_agent');
  if (typeof request.tool !== 'string' || !contract.toolsAllowlist.includes(request.tool)
    || matchesDenylist(request.tool, contract.toolsDenylist)) return deny('tool_not_allowlisted');
  if (!['read', 'write'].includes(request.operation)) return deny('unknown_operation');
  const scope = contract.resources[request.operation];
  if (!Array.isArray(scope) || typeof request.resource !== 'string' || !scope.includes(request.resource)) {
    return deny('resource_out_of_scope');
  }
  if (typeof request.action !== 'string' || !RISK_LEVELS.has(request.risk)
    || typeof request.taskId !== 'string' || request.taskId.length < 8
    || typeof request.environment !== 'string' || request.environment.length === 0
    || typeof request.payloadHash !== 'string' || !SHA256.test(request.payloadHash)) {
    return deny('invalid_execution_binding');
  }
  if (context.signal?.aborted) return deny('execution_interrupted');
  if (context.dependenciesReady !== true) return deny('dependency_unavailable');
  if (!isRecord(context.quotaState) || !Array.isArray(context.quotaState.calls)
    || !isRecord(context.quotaState.taskCalls) || !isRecord(context.quotaState.startedAtByTask)
    || !isRecord(context.quotaState.activeByAgent) || !(context.quotaState.usedApprovalNonces instanceof Set)) {
    return deny('quota_ledger_unavailable');
  }

  const now = Number.isFinite(context.now) ? context.now : Date.now();
  const limits = contract.limits;
  const calls = context.quotaState.calls.filter((entry) => entry.agentId === request.agentId && entry.at > now - 60_000);
  if (calls.length >= limits.maxCallsPerMinute) return deny('calls_per_minute_exceeded');
  if ((context.quotaState.taskCalls[request.taskId] ?? 0) >= limits.maxCallsPerTask) return deny('calls_per_task_exceeded');
  if ((context.quotaState.activeByAgent[request.agentId] ?? 0) >= limits.concurrency) return deny('concurrency_limit_exceeded');
  const startedAt = context.quotaState.startedAtByTask[request.taskId] ?? now;
  if (!Number.isFinite(startedAt) || now - startedAt > limits.maxTaskDurationMs) return deny('execution_timeout');
  if (request.inputBytes !== undefined && (!Number.isSafeInteger(request.inputBytes) || request.inputBytes < 0 || request.inputBytes > limits.maxInputBytes)) {
    return deny('input_limit_exceeded');
  }
  if (request.outputBytes !== undefined && (!Number.isSafeInteger(request.outputBytes) || request.outputBytes < 0 || request.outputBytes > limits.maxOutputBytes)) {
    return deny('output_limit_exceeded');
  }
  if (request.paidSpendUsd !== undefined && request.paidSpendUsd !== 0) return deny('paid_budget_exceeded');
  if (request.externalRequests !== undefined && request.externalRequests !== 0) return deny('external_budget_exceeded');
  if (request.modelCalls !== undefined && request.modelCalls !== 0) return deny('model_budget_exceeded');
  if (contract.paidSpendUsdPerDay !== 0 || contract.paidSpendUsdPerTask !== 0
    || contract.externalRequestsPerMinute !== 0 || contract.modelCallsPerTask !== 0) {
    return deny('unsafe_budget_configuration');
  }

  if (request.risk === 'R2' || request.risk === 'R3') {
    if (typeof context.verifyApproval !== 'function' || typeof request.approvalRef !== 'string') {
      return deny('human_approval_missing');
    }
    let approval;
    try {
      approval = context.verifyApproval(request.approvalRef, Object.freeze({
        agentId: request.agentId,
        action: request.action,
        resource: request.resource,
        environment: request.environment,
        payloadHash: request.payloadHash,
      }));
    } catch {
      return deny('human_approval_verification_failed');
    }
    if (!isRecord(approval)) return deny('human_approval_invalid');\n    verifiedApproval = approval;
    if (approval.actor !== 'owner') return deny('approval_not_human_owner');
    const expected = {
      agentId: request.agentId, action: request.action, resource: request.resource,
      environment: request.environment, payloadHash: request.payloadHash,
    };
    if (!sameBinding(approval, expected)) return deny('approval_binding_mismatch');
    if (!Number.isFinite(Date.parse(approval.expiresAt)) || Date.parse(approval.expiresAt) <= now) {
      return deny('human_approval_expired');
    }
    if (typeof approval.nonce !== 'string' || approval.nonce.length < 12) return deny('approval_nonce_invalid');
    if (context.quotaState.usedApprovalNonces.has(approval.nonce)) return deny('approval_reused');
  }

  // Registered agents deliberately remain disabled. A valid contract match
  // and a valid owner approval never turn this gate on by themselves.
  if (contract.mode !== 'enabled_by_explicit_owner_authorization'
    || context.activationRegistry?.[request.agentId] !== true) {
    return deny('agent_disabled');
  }

  if (request.risk === 'R2' || request.risk === 'R3') {
    const approval = context.verifyApproval(request.approvalRef, {
      agentId: request.agentId, action: request.action, resource: request.resource,
      environment: request.environment, payloadHash: request.payloadHash,
    });
    context.quotaState.usedApprovalNonces.add(approval.nonce);
  }
  context.quotaState.calls.push({ agentId: request.agentId, at: now });
  context.quotaState.taskCalls[request.taskId] = (context.quotaState.taskCalls[request.taskId] ?? 0) + 1;
  context.quotaState.activeByAgent[request.agentId] = (context.quotaState.activeByAgent[request.agentId] ?? 0) + 1;
  return Object.freeze({ allowed: true, reason: 'authorized_no_execution_started', executionStarted: false });
}

/** Creates a fresh in-memory ledger for isolated local tests only. */
export function createExecutorQuotaLedger() {
  return {
    calls: [],
    taskCalls: Object.create(null),
    startedAtByTask: Object.create(null),
    activeByAgent: Object.create(null),
    usedApprovalNonces: new Set(),
  };
}
