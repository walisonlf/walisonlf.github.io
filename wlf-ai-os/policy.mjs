const RISK_SCORE = Object.freeze({ R0: 0, R1: 1, R2: 2, R3: 3 });

export const AGENT_REGISTRY = Object.freeze([
  { id: 'central', name: 'WLF Central', purpose: 'Orquestrar tarefas, encaminhar eventos e aplicar políticas.', mayApprove: false },
  { id: 'fiscal', name: 'Fiscal Intelligence', purpose: 'Pesquisar fontes públicas e apoiar análises tributárias rastreáveis.', mayApprove: false },
  { id: 'radar', name: 'Radar Intelligence', purpose: 'Coletar, classificar e preparar conteúdo fiscal público.', mayApprove: false },
  { id: 'sales', name: 'Sales Intelligence', purpose: 'Qualificar oportunidades e preparar propostas sem enviá-las.', mayApprove: false },
  { id: 'service', name: 'Customer Operations', purpose: 'Preparar checklists e organizar atendimento com dados mínimos.', mayApprove: false },
  { id: 'marketing', name: 'Marketing Intelligence', purpose: 'Preparar conteúdo, calendário e recomendações de SEO.', mayApprove: false },
  { id: 'product', name: 'Product Intelligence', purpose: 'Avaliar melhorias, executar testes e abrir propostas técnicas.', mayApprove: false },
  { id: 'finance', name: 'Finance Intelligence', purpose: 'Planejar crescimento, consolidar indicadores, projetar receita recorrente e acompanhar rentabilidade sem movimentar recursos.', mayApprove: false },
  { id: 'audit', name: 'Audit Intelligence', purpose: 'Verificar evidências, políticas e riscos; pode bloquear, mas não aprovar.', mayApprove: false },
]);

export const ACTION_POLICIES = Object.freeze({
  collect_public_sources: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  monitor_source_health: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  classify_public_item: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 1, automatic: true },
  generate_internal_draft: { minimumRisk: 'R1', requiresApproval: false, evidenceMinimum: 1, automatic: true },
  prepare_proposal: { minimumRisk: 'R1', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  prepare_customer_checklist: { minimumRisk: 'R1', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  build_revenue_plan: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  forecast_recurring_revenue: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  simulate_operating_cash: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  compare_sales_funnel_coverage: { minimumRisk: 'R0', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  prioritize_sales_opportunity: { minimumRisk: 'R1', requiresApproval: false, evidenceMinimum: 0, automatic: true },
  publish_content: { minimumRisk: 'R2', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  send_customer_message: { minimumRisk: 'R2', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  send_proposal: { minimumRisk: 'R2', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  access_customer_documents: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  issue_fiscal_document: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  alter_customer_tax_data: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  transfer_or_pay_money: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  deploy_production: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
  change_credentials_or_permissions: { minimumRisk: 'R3', requiresApproval: true, evidenceMinimum: 1, automatic: false },
});

function hasOwn(record, key) {
  return Object.prototype.hasOwnProperty.call(record, key);
}

export function getActionPolicy(action) {
  if (typeof action !== 'string' || !hasOwn(ACTION_POLICIES, action)) return null;
  return ACTION_POLICIES[action] ?? null;
}

/**
 * Avalia uma decisão de política. Em produção, approvedBy deve vir de uma
 * sessão autenticada verificada no servidor; nunca aceite esse valor do corpo
 * enviado pelo navegador. Esta função, isoladamente, não autentica usuários.
 *
 * @param {{action: string, declaredRisk?: string, approvalStatus?: string, approvedBy?: string | null, evidenceCount?: number}} options
 */
export function decideExecution(options) {
  const {
    action,
    declaredRisk,
    approvalStatus = 'not_required',
    approvedBy = null,
    evidenceCount = 0,
  } = options ?? {};
  const policy = getActionPolicy(action);
  if (!policy) return { decision: 'BLOCK', reason: 'unknown_action_fail_closed' };

  if (!hasOwn(RISK_SCORE, policy.minimumRisk)) {
    return { decision: 'BLOCK', reason: 'invalid_policy_risk_fail_closed' };
  }
  const minimum = RISK_SCORE[policy.minimumRisk];
  const declared = declaredRisk === undefined
    ? minimum
    : (typeof declaredRisk === 'string' && hasOwn(RISK_SCORE, declaredRisk)
      ? RISK_SCORE[declaredRisk]
      : undefined);
  if (declared === undefined || declared < minimum) {
    return { decision: 'BLOCK', reason: 'risk_cannot_be_downgraded' };
  }
  if (!Number.isSafeInteger(evidenceCount) || evidenceCount < policy.evidenceMinimum) {
    return { decision: 'BLOCK', reason: 'insufficient_evidence' };
  }

  const needsApproval = policy.requiresApproval || declared >= RISK_SCORE.R2;
  if (!needsApproval) {
    return { decision: 'EXECUTE', mode: 'automatic', reason: 'within_autonomy_policy' };
  }
  if (approvalStatus !== 'approved') {
    return { decision: 'WAIT_APPROVAL', reason: 'human_approval_required' };
  }
  if (approvedBy !== 'owner') {
    return { decision: 'BLOCK', reason: 'approval_must_come_from_human_owner' };
  }
  return { decision: 'EXECUTE', mode: 'approved', reason: 'human_approval_recorded' };
}
