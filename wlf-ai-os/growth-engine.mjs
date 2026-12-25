const REVENUE_INPUT_KEYS = new Set([
  'targetMonthlyRevenue',
  'currentMonthlyRevenue',
  'averageMonthlyTicket',
  'contributionMarginRate',
  'activeClients',
  'deliveryCapacityClients',
  'conversionRates',
  'planningHorizonDays',
]);
const CONVERSION_KEYS = new Set([
  'leadToQualified',
  'qualifiedToProposal',
  'proposalToWon',
]);
const OPPORTUNITY_KEYS = Object.freeze([
  'fit',
  'pain',
  'urgency',
  'budget',
  'decisionAccess',
  'recurringPotential',
]);
const OPPORTUNITY_WEIGHTS = Object.freeze({
  fit: 25,
  pain: 20,
  urgency: 20,
  budget: 15,
  decisionAccess: 10,
  recurringPotential: 10,
});
const OPPORTUNITY_ACTIONS = Object.freeze({
  fit: 'validate_service_fit',
  pain: 'understand_business_problem',
  urgency: 'confirm_decision_timing',
  budget: 'confirm_budget_range',
  decisionAccess: 'identify_decision_process',
  recurringPotential: 'validate_recurring_need',
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function assertExactKeys(value, allowed, required, code) {
  if (!isRecord(value)) throw new TypeError(code);
  const keys = Object.keys(value);
  if (keys.some((key) => !allowed.has(key))
    || required.some((key) => !Object.hasOwn(value, key))) {
    throw new TypeError(code);
  }
}

function finiteNumber(value, name, { min = 0, max = Number.MAX_SAFE_INTEGER, integer = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)
    || value < min || value > max || (integer && !Number.isSafeInteger(value))) {
    throw new RangeError('invalid_' + name);
  }
  return value;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function safeCeil(value, name) {
  const result = Math.ceil(value);
  if (!Number.isSafeInteger(result)) throw new RangeError('unsafe_' + name);
  return result;
}

/**
 * Converts explicit owner-supplied assumptions into an auditable acquisition
 * plan. It does not predict outcomes, enrich leads, or create external actions.
 *
 * All monetary values are BRL. Conversion rates are fractions from 0 to 1.
 *
 * @param {{
 *  targetMonthlyRevenue:number,
 *  currentMonthlyRevenue:number,
 *  averageMonthlyTicket:number,
 *  contributionMarginRate:number,
 *  activeClients:number,
 *  deliveryCapacityClients:number,
 *  conversionRates:{leadToQualified:number,qualifiedToProposal:number,proposalToWon:number},
 *  planningHorizonDays:number
 * }} input
 */
export function buildRevenuePlan(input) {
  assertExactKeys(input, REVENUE_INPUT_KEYS, [...REVENUE_INPUT_KEYS], 'invalid_revenue_plan_input');

  const target = finiteNumber(input.targetMonthlyRevenue, 'target_monthly_revenue', { min: 0.01, max: 1_000_000_000 });
  const current = finiteNumber(input.currentMonthlyRevenue, 'current_monthly_revenue', { min: 0, max: 1_000_000_000 });
  const ticket = finiteNumber(input.averageMonthlyTicket, 'average_monthly_ticket', { min: 0.01, max: 1_000_000_000 });
  const margin = finiteNumber(input.contributionMarginRate, 'contribution_margin_rate', { min: 0, max: 1 });
  const activeClients = finiteNumber(input.activeClients, 'active_clients', { min: 0, max: 1_000_000, integer: true });
  const capacity = finiteNumber(input.deliveryCapacityClients, 'delivery_capacity_clients', { min: 0, max: 1_000_000, integer: true });
  const horizon = finiteNumber(input.planningHorizonDays, 'planning_horizon_days', { min: 1, max: 366, integer: true });

  assertExactKeys(input.conversionRates, CONVERSION_KEYS, [...CONVERSION_KEYS], 'invalid_conversion_rates');
  const leadToQualified = finiteNumber(input.conversionRates.leadToQualified, 'lead_to_qualified_rate', { min: 0.000001, max: 1 });
  const qualifiedToProposal = finiteNumber(input.conversionRates.qualifiedToProposal, 'qualified_to_proposal_rate', { min: 0.000001, max: 1 });
  const proposalToWon = finiteNumber(input.conversionRates.proposalToWon, 'proposal_to_won_rate', { min: 0.000001, max: 1 });

  const revenueGap = Math.max(0, target - current);
  const requiredNewClients = revenueGap === 0 ? 0 : safeCeil(revenueGap / ticket, 'new_clients');
  const requiredProposals = requiredNewClients === 0 ? 0 : safeCeil(requiredNewClients / proposalToWon, 'proposals');
  const requiredQualifiedLeads = requiredProposals === 0 ? 0 : safeCeil(requiredProposals / qualifiedToProposal, 'qualified_leads');
  const requiredLeads = requiredQualifiedLeads === 0 ? 0 : safeCeil(requiredQualifiedLeads / leadToQualified, 'leads');
  const availableClientSlots = Math.max(0, capacity - activeClients);
  const capacityGapClients = Math.max(0, requiredNewClients - availableClientSlots);
  const projectedMonthlyRevenue = roundMoney(current + requiredNewClients * ticket);

  let status = 'plan_ready';
  if (revenueGap === 0) status = 'target_already_met';
  else if (capacityGapClients > 0) status = 'capacity_constrained';

  return Object.freeze({
    currency: 'BRL',
    status,
    targetMonthlyRevenue: roundMoney(target),
    currentMonthlyRevenue: roundMoney(current),
    revenueGap: roundMoney(revenueGap),
    averageMonthlyTicket: roundMoney(ticket),
    requiredNewClients,
    projectedMonthlyRevenue,
    contributionAmountEstimate: roundMoney(revenueGap * margin),
    contributionMarginRate: margin,
    funnel: Object.freeze({
      leads: requiredLeads,
      qualifiedLeads: requiredQualifiedLeads,
      proposals: requiredProposals,
      wins: requiredNewClients,
    }),
    activityPace: Object.freeze({
      planningHorizonDays: horizon,
      leadsPerWeek: safeCeil(requiredLeads * 7 / horizon, 'weekly_leads'),
    }),
    capacity: Object.freeze({
      activeClients,
      deliveryCapacityClients: capacity,
      availableClientSlots,
      capacityGapClients,
    }),
    assumptions: Object.freeze({
      leadToQualifiedRate: leadToQualified,
      qualifiedToProposalRate: qualifiedToProposal,
      proposalToWonRate: proposalToWon,
      conversionRatesAreUserSupplied: true,
    }),
    limitations: Object.freeze([
      'Cenário matemático baseado exclusivamente nas premissas informadas.',
      'Não é previsão, promessa de vendas, lucro líquido ou renda disponível ao proprietário.',
      'Não inclui sazonalidade, inadimplência, churn, tributos ou custos não refletidos na margem informada.',
      'Capacidade comercial e operacional deve ser validada antes de assumir novos contratos.',
    ]),
  });
}


/** @typedef {'leads' | 'qualifiedLeads' | 'proposals'} PipelineStageKey */
/** @typedef {{required:number,available:number,missing:number,coveragePercent:number,status:'not_required'|'covered'|'gap'}} PipelineStageCoverage */
/** @type {ReadonlyArray<PipelineStageKey>} */
const PIPELINE_STAGE_KEYS = Object.freeze(['leads', 'qualifiedLeads', 'proposals']);

/**
 * Compares manually supplied aggregate pipeline counts with the funnel
 * quantities required by a revenue plan. Counts are stage-specific, not
 * additive, and do not estimate close probability or use opportunity scores.
 *
 * @param {{requiredFunnel:{leads:number,qualifiedLeads:number,proposals:number},currentPipeline:{leads:number,qualifiedLeads:number,proposals:number}}} input
 */
export function compareFunnelCoverage(input) {
  assertExactKeys(input, new Set(['requiredFunnel', 'currentPipeline']), ['requiredFunnel', 'currentPipeline'], 'invalid_funnel_coverage_input');
  const stageKeys = new Set(PIPELINE_STAGE_KEYS);
  assertExactKeys(input.requiredFunnel, stageKeys, PIPELINE_STAGE_KEYS, 'invalid_required_funnel');
  assertExactKeys(input.currentPipeline, stageKeys, PIPELINE_STAGE_KEYS, 'invalid_current_pipeline');

  /** @type {Record<PipelineStageKey, PipelineStageCoverage>} */
  const stages = /** @type {Record<PipelineStageKey, PipelineStageCoverage>} */ ({});
  let requiredStages = 0;
  let coveredStages = 0;

  for (const key of PIPELINE_STAGE_KEYS) {
    const required = finiteNumber(input.requiredFunnel[key], 'required_' + key, { min: 0, max: 1_000_000, integer: true });
    const available = finiteNumber(input.currentPipeline[key], 'current_' + key, { min: 0, max: 1_000_000, integer: true });
    const missing = Math.max(0, required - available);
    /** @type {PipelineStageCoverage['status']} */
    const status = required === 0 ? 'not_required' : missing === 0 ? 'covered' : 'gap';
    const coveragePercent = required === 0 ? 100 : Math.round((available / required) * 1000) / 10;

    if (required > 0) requiredStages += 1;
    if (status === 'covered') coveredStages += 1;

    stages[key] = Object.freeze({
      required,
      available,
      missing,
      coveragePercent,
      status,
    });
  }

  const status = requiredStages === 0 ? 'target_already_met'
    : coveredStages === requiredStages ? 'covered'
      : coveredStages > 0 ? 'partial_gap' : 'gap';

  return Object.freeze({
    status,
    stages: Object.freeze(stages),
    assumptions: Object.freeze({
      countsAreOwnerSupplied: true,
      countsAreStageSpecific: true,
      stagesMustNotBeSummed: true,
      opportunityScoresDoNotAffectCoverage: true,
      closeProbabilityIsNotEstimated: true,
    }),
    limitation: 'Cobertura compara quantidades agregadas atuais com quantidades requeridas por etapa. Não é previsão de fechamento; não soma estágios e não usa pontuações individuais.',
  });
}

/**
 * Projects recurring revenue with monthly churn and new MRR held constant.
 * The model is intentionally simple and transparent; it is not a valuation.
 *
 * @param {{startingMrr:number,newMrrPerMonth:number,monthlyChurnRate:number,months:number}} input
 */
export function forecastRecurringRevenue(input) {
  const keys = new Set(['startingMrr', 'newMrrPerMonth', 'monthlyChurnRate', 'months']);
  assertExactKeys(input, keys, [...keys], 'invalid_recurring_forecast_input');
  const startingMrr = finiteNumber(input.startingMrr, 'starting_mrr', { min: 0, max: 1_000_000_000 });
  const newMrr = finiteNumber(input.newMrrPerMonth, 'new_mrr_per_month', { min: 0, max: 1_000_000_000 });
  const churn = finiteNumber(input.monthlyChurnRate, 'monthly_churn_rate', { min: 0, max: 1 });
  const months = finiteNumber(input.months, 'forecast_months', { min: 1, max: 36, integer: true });

  let previous = startingMrr;
  const rows = [];
  for (let month = 1; month <= months; month += 1) {
    const retained = roundMoney(previous * (1 - churn));
    const ending = roundMoney(retained + newMrr);
    rows.push(Object.freeze({
      month,
      startingMrr: roundMoney(previous),
      retainedMrr: retained,
      newMrr: roundMoney(newMrr),
      endingMrr: ending,
      netChange: roundMoney(ending - previous),
    }));
    previous = ending;
  }

  return Object.freeze({
    currency: 'BRL',
    startingMrr: roundMoney(startingMrr),
    monthlyNewMrrAssumption: roundMoney(newMrr),
    monthlyChurnRate: churn,
    endingMrr: roundMoney(previous),
    months: Object.freeze(rows),
    limitation: 'Projeção matemática; novas vendas e churn permanecem constantes por premissa, não por previsão.',
  });
}

/**
 * Estimates monthly operating cash after fixed costs and owner-supplied
 * variable-cost and tax-reserve rates. The tax reserve is not a tax calculation.
 * All monetary values are BRL; rates are fractions from 0 to 1.
 *
 * @param {{monthlyRevenue:number,fixedMonthlyCosts:number,variableCostRate:number,taxReserveRate:number,ownerDrawTarget:number}} input
 */
export function simulateOperatingCash(input) {
  const keys = new Set(['monthlyRevenue','fixedMonthlyCosts','variableCostRate','taxReserveRate','ownerDrawTarget']);
  assertExactKeys(input, keys, [...keys], 'invalid_operating_cash_input');
  const revenue = finiteNumber(input.monthlyRevenue, 'monthly_revenue', { min: 0, max: 1_000_000_000 });
  const fixedCosts = finiteNumber(input.fixedMonthlyCosts, 'fixed_monthly_costs', { min: 0, max: 1_000_000_000 });
  const variableRate = finiteNumber(input.variableCostRate, 'variable_cost_rate', { min: 0, max: 0.999999 });
  const taxReserveRate = finiteNumber(input.taxReserveRate, 'tax_reserve_rate', { min: 0, max: 0.999999 });
  const ownerDrawTarget = finiteNumber(input.ownerDrawTarget, 'owner_draw_target', { min: 0, max: 1_000_000_000 });
  const contributionRate = 1 - variableRate - taxReserveRate;
  if (contributionRate <= 0) throw new RangeError('invalid_combined_cost_and_reserve_rates');

  const variableCosts = roundMoney(revenue * variableRate);
  const taxReserveEstimate = roundMoney(revenue * taxReserveRate);
  const totalOperatingOutflows = roundMoney(fixedCosts + variableCosts + taxReserveEstimate);
  const operatingSurplusBeforeOwnerDraw = roundMoney(revenue - variableCosts - taxReserveEstimate - fixedCosts);
  const surplusAfterOwnerDraw = roundMoney(operatingSurplusBeforeOwnerDraw - ownerDrawTarget);
  const breakEvenRevenue = roundMoney(fixedCosts / contributionRate);
  const revenueRequiredForOwnerDrawTarget = roundMoney((fixedCosts + ownerDrawTarget) / contributionRate);
  const revenueGapToOwnerDrawTarget = roundMoney(Math.max(0, revenueRequiredForOwnerDrawTarget - revenue));

  let status = 'surplus_after_owner_draw';
  if (operatingSurplusBeforeOwnerDraw < 0) status = 'operating_deficit';
  else if (surplusAfterOwnerDraw < 0) status = 'owner_draw_shortfall';
  else if (surplusAfterOwnerDraw === 0) status = 'owner_draw_target_met';

  return Object.freeze({
    currency: 'BRL',
    monthlyRevenue: roundMoney(revenue),
    fixedMonthlyCosts: roundMoney(fixedCosts),
    variableCostRate: variableRate,
    variableCosts,
    taxReserveRate,
    taxReserveEstimate,
    totalOperatingOutflows,
    operatingSurplusBeforeOwnerDraw,
    ownerDrawTarget: roundMoney(ownerDrawTarget),
    surplusAfterOwnerDraw,
    breakEvenRevenue,
    revenueRequiredForOwnerDrawTarget,
    revenueGapToOwnerDrawTarget,
    status,
    assumptions: Object.freeze({
      ratesAreOwnerSupplied: true,
      taxReserveIsOnlyCashPlanningAssumption: true,
      ownerDrawIsWithdrawalTargetNotOperatingExpense: true,
    }),
    limitations: Object.freeze([
      'Cenário matemático baseado somente nos valores e percentuais informados.',
      'A reserva tributária é uma premissa de caixa; não calcula tributos devidos nem substitui apuração contábil.',
      'O saldo após retirada-alvo não representa lucro líquido, renda pessoal disponível ou fluxo de caixa completo.',
      'Não inclui inadimplência, capital de giro, sazonalidade, juros, depreciação ou custos omitidos.',
    ]),
  });
}

/**
 * Scores a sales opportunity from six explicit 0-5 ratings. References are
 * labels for later human review, not proof that a claim has been verified.
 *
 * @param {{
 *  fit:number,pain:number,urgency:number,budget:number,
 *  decisionAccess:number,recurringPotential:number,evidenceRefs?:string[]
 * }} input
 */
export function scoreSalesOpportunity(input) {
  const allowed = new Set([...OPPORTUNITY_KEYS, 'evidenceRefs']);
  assertExactKeys(input, allowed, OPPORTUNITY_KEYS, 'invalid_opportunity_input');

  const criteria = {};
  for (const key of OPPORTUNITY_KEYS) {
    criteria[key] = finiteNumber(input[key], 'opportunity_' + key, { min: 0, max: 5, integer: true });
  }

  const refs = input.evidenceRefs ?? [];
  if (!Array.isArray(refs) || refs.length > 10
    || refs.some((ref) => typeof ref !== 'string' || ref.length > 500
      || !/^https:\/\/[^\s]+$/i.test(ref))) {
    throw new TypeError('invalid_opportunity_evidence_refs');
  }

  const weightedScore = OPPORTUNITY_KEYS.reduce(
    (total, key) => total + (criteria[key] * OPPORTUNITY_WEIGHTS[key]) / 5,
    0,
  );
  const score = Math.round(weightedScore);
  const weakestCriterion = OPPORTUNITY_KEYS.reduce(
    (weakest, key) => criteria[key] < criteria[weakest] ? key : weakest,
    OPPORTUNITY_KEYS[0],
  );
  const tier = refs.length === 0 ? 'provisional'
    : score >= 75 ? 'priority_candidate'
      : score >= 50 ? 'qualification_needed'
        : 'nurture';

  return Object.freeze({
    score,
    tier,
    criteria: Object.freeze(criteria),
    weightedCriteria: Object.freeze(Object.fromEntries(
      OPPORTUNITY_KEYS.map((key) => [key, (criteria[key] * OPPORTUNITY_WEIGHTS[key]) / 5]),
    )),
    nextBestAction: OPPORTUNITY_ACTIONS[weakestCriterion],
    evidenceStatus: refs.length > 0 ? 'references_attached_not_verified' : 'unreferenced',
    evidenceRefs: Object.freeze([...refs]),
    limitations: Object.freeze([
      'Pontuação é uma triagem comercial, não probabilidade estatística de fechamento.',
      'Referências anexadas ainda precisam de validação humana; não são consideradas verificadas.',
      'Não usar dados sensíveis ou documentos fiscais de pessoas/clientes para pontuar oportunidades.',
    ]),
  });
}
