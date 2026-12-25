import { createMessage } from './protocol.mjs';
import { getActionPolicy, decideExecution } from './policy.mjs';

/** @type {Readonly<Record<string, string>>} */
export const ACTION_ROUTES = Object.freeze({
  collect_public_sources: 'radar',
  monitor_source_health: 'radar',
  classify_public_item: 'radar',
  generate_internal_draft: 'marketing',
  prepare_proposal: 'sales',
  prepare_customer_checklist: 'service',
  build_revenue_plan: 'finance',
  forecast_recurring_revenue: 'finance',
  simulate_operating_cash: 'finance',
  compare_sales_funnel_coverage: 'finance',
  prioritize_sales_opportunity: 'sales',
  publish_content: 'marketing',
  send_customer_message: 'service',
  send_proposal: 'sales',
  access_customer_documents: 'service',
  issue_fiscal_document: 'fiscal',
  alter_customer_tax_data: 'fiscal',
  transfer_or_pay_money: 'owner',
  deploy_production: 'product',
  change_credentials_or_permissions: 'owner',
});

const TASK_INPUT_KEYS = new Set([
  'action', 'idempotencyKey', 'payloadRef', 'declaredRisk', 'priority', 'evidence',
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function blocked(reason) {
  return Object.freeze({ state: 'BLOCKED', reason, executionStarted: false });
}

/**
 * Gera um plano de execução, mas não executa efeitos externos.
 *
 * idempotencyKeys é somente um ledger em memória para testes e protótipos.
 * Em produção, substitua-o por uma reserva transacional persistente no servidor.
 *
 * @param {{action: string, idempotencyKey: string, payloadRef: string, declaredRisk?: string, priority?: string, evidence?: Array<{type: string, ref: string, observedAt: string, sha256?: string}>}} input
 * @param {{now?: number | Date, idempotencyKeys?: Set<string>}} [options]
 */
export function planTask(input, { now = Date.now(), idempotencyKeys = new Set() } = {}) {
  if (!isRecord(input)) return blocked('invalid_task_input');
  if (Object.keys(input).some((key) => !TASK_INPUT_KEYS.has(key))) {
    return blocked('unexpected_task_field');
  }
  if (typeof input.action !== 'string') return blocked('invalid_action');

  const policy = getActionPolicy(input.action);
  const hasRoute = Object.prototype.hasOwnProperty.call(ACTION_ROUTES, input.action);
  const destination = hasRoute ? ACTION_ROUTES[input.action] : null;
  if (!policy || !destination) return blocked('unknown_action_or_route');

  const evidence = input.evidence ?? [];
  if (!Array.isArray(evidence)) return blocked('invalid_evidence_list');

  const risk = input.declaredRisk === undefined ? policy.minimumRisk : input.declaredRisk;
  const decision = decideExecution({
    action: input.action,
    declaredRisk: risk,
    evidenceCount: evidence.length,
  });
  if (decision.decision === 'BLOCK') return blocked(decision.reason);
  if (!(idempotencyKeys instanceof Set)) return blocked('invalid_idempotency_ledger');

  const timestamp = now instanceof Date ? now.getTime() : Number(now);
  const clockDate = new Date(timestamp);
  if (!Number.isFinite(timestamp) || !Number.isFinite(clockDate.getTime())) return blocked('invalid_clock');
  const createdAt = clockDate.toISOString();
  const requiresApproval = decision.decision === 'WAIT_APPROVAL';

  let message;
  try {
    message = createMessage({
      createdAt,
      expiresAt: new Date(timestamp + 60 * 60 * 1000).toISOString(),
      source: 'central',
      destination,
      kind: 'cmd',
      code: 'TASK.CREATE',
      idempotencyKey: input.idempotencyKey,
      priority: input.priority ?? 'P2',
      risk,
      approvalRequired: requiresApproval,
      approvalStatus: requiresApproval ? 'pending' : 'not_required',
      payloadRef: input.payloadRef,
      evidence,
    });
  } catch {
    return blocked('invalid_task_envelope');
  }

  if (idempotencyKeys.has(message.idempotencyKey)) {
    return Object.freeze({
      state: 'DUPLICATE',
      reason: 'idempotency_key_already_seen',
      executionStarted: false,
    });
  }

  idempotencyKeys.add(message.idempotencyKey);
  return Object.freeze({
    state: requiresApproval ? 'WAITING_APPROVAL' : 'READY_AUTOMATIC',
    action: input.action,
    agent: destination,
    risk,
    requiresApproval,
    reason: decision.reason,
    executionStarted: false,
    message,
  });
}
