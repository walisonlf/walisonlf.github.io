import { getActionPolicy } from './policy.mjs';
import { resolveOwnerPrincipal } from './auth.mjs';

const RISK_SCORE = Object.freeze({ R0: 0, R1: 1, R2: 2, R3: 3 });
const TASK_KEYS = new Set([
  'taskId', 'action', 'risk', 'state', 'requiresApproval', 'approvalStatus', 'expiresAt', 'evidenceCount',
]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function blocked(reason) {
  return Object.freeze({ state: 'BLOCKED', reason, executionStarted: false });
}

/**
 * Planeja uma transição somente depois de o chamador resolver o principal
 * usando resolveOwnerPrincipal no servidor. Nunca aceite principal do browser.
 * @param {unknown} input
 * @param {{actor: 'owner'} | null} principal
 * @param {{now?: number}} [options]
 */
export function planAuthorizedApprovalTransition(input, principal, { now = Date.now() } = {}) {
  if (!isRecord(principal) || principal.actor !== 'owner'
    || Object.keys(principal).length !== 1) {
    return blocked('approval_must_come_from_human_owner');
  }

  if (!isRecord(input)
    || Object.keys(input).some((key) => !['task', 'decision'].includes(key))
    || (input.decision !== 'approve' && input.decision !== 'reject')
    || !Number.isFinite(now)) {
    return blocked('invalid_task_input');
  }

  const task = input.task;
  if (!isRecord(task)
    || Object.keys(task).some((key) => !TASK_KEYS.has(key))
    || [...TASK_KEYS].some((key) => !(key in task))
    || !UUID_PATTERN.test(String(task.taskId ?? ''))
    || typeof task.action !== 'string'
    || (task.risk !== 'R2' && task.risk !== 'R3')
    || task.requiresApproval !== true
    || task.state !== 'WAITING_APPROVAL'
    || task.approvalStatus !== 'pending'
    || typeof task.expiresAt !== 'string'
    || !Number.isSafeInteger(task.evidenceCount)
    || task.evidenceCount < 0
    || task.evidenceCount > 10
    || !DATE_PATTERN.test(task.expiresAt)
    || !Number.isFinite(Date.parse(task.expiresAt))) {
    return blocked('invalid_task_input');
  }

  const policy = getActionPolicy(task.action);
  const minimumRisk = policy ? RISK_SCORE[policy.minimumRisk] : undefined;
  const riskRequiresApproval = policy
    ? policy.requiresApproval || RISK_SCORE[task.risk] >= RISK_SCORE.R2
    : false;
  if (!policy || minimumRisk === undefined || !riskRequiresApproval
    || RISK_SCORE[task.risk] < minimumRisk) {
    return blocked('invalid_task_input');
  }
  if (task.evidenceCount < policy.evidenceMinimum) return blocked('insufficient_evidence');

  if (Date.parse(task.expiresAt) <= now) return blocked('approval_task_expired');

  const approved = input.decision === 'approve';
  const occurredAt = new Date(now).toISOString();
  const nextState = approved ? 'READY' : 'BLOCKED';
  const approvalStatus = approved ? 'approved' : 'rejected';

  return Object.freeze({
    state: nextState,
    approvalStatus,
    expected: Object.freeze({ state: 'WAITING_APPROVAL', approvalStatus: 'pending' }),
    audit: Object.freeze({
      taskId: String(task.taskId),
      event: approved ? 'APPROVAL.GRANTED' : 'APPROVAL.REJECTED',
      actor: principal.actor,
      decision: approved ? 'APPROVED' : 'REJECTED',
      reasonCode: approved ? 'approval_granted' : 'approval_rejected',
      occurredAt,
    }),
    executionStarted: false,
  });
}

/**
 * API de conveniência para handlers: a identidade vem de ctx.access do
 * Cloudflare Access, nunca de headers ou campos enviados pelo navegador.
 * @param {unknown} input
 * @param {{getIdentity?: () => Promise<{email?: string}>} | undefined} access
 * @param {{ownerEmail?: string, now?: number}} [options]
 */
export async function planApprovalTransition(input, access, { ownerEmail, now = Date.now() } = {}) {
  const principal = await resolveOwnerPrincipal(access, ownerEmail);
  if (!principal) return blocked('approval_must_come_from_human_owner');
  return planAuthorizedApprovalTransition(input, principal, { now });
}
