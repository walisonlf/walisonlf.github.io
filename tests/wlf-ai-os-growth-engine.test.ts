import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRevenuePlan,
  forecastRecurringRevenue,
  simulateOperatingCash,
  scoreSalesOpportunity,
  compareFunnelCoverage,
} from '../wlf-ai-os/growth-engine.mjs';
import { planTask } from '../wlf-ai-os/orchestrator.mjs';

const baseline = {
  targetMonthlyRevenue: 12000,
  currentMonthlyRevenue: 6000,
  averageMonthlyTicket: 500,
  contributionMarginRate: 0.6,
  activeClients: 8,
  deliveryCapacityClients: 20,
  conversionRates: {
    leadToQualified: 0.5,
    qualifiedToProposal: 0.5,
    proposalToWon: 0.25,
  },
  planningHorizonDays: 30,
};

test('growth engine: translates a revenue gap into a transparent sales funnel', () => {
  const plan = buildRevenuePlan(baseline);

  assert.equal(plan.currency, 'BRL');
  assert.equal(plan.status, 'plan_ready');
  assert.equal(plan.revenueGap, 6000);
  assert.equal(plan.requiredNewClients, 12);
  assert.deepEqual(plan.funnel, {
    leads: 192,
    qualifiedLeads: 96,
    proposals: 48,
    wins: 12,
  });
  assert.equal(plan.activityPace.leadsPerWeek, 45);
  assert.equal(plan.projectedMonthlyRevenue, 12000);
  assert.equal(plan.contributionAmountEstimate, 3600);
  assert.equal(plan.capacity.availableClientSlots, 12);
  assert.equal(plan.capacity.capacityGapClients, 0);
  assert.equal(plan.limitations.some((item) => item.includes('lucro líquido')), true);
});

test('growth engine: makes capacity constraints visible instead of hiding them', () => {
  const plan = buildRevenuePlan({
    ...baseline,
    activeClients: 19,
    deliveryCapacityClients: 20,
  });
  assert.equal(plan.status, 'capacity_constrained');
  assert.equal(plan.capacity.availableClientSlots, 1);
  assert.equal(plan.capacity.capacityGapClients, 11);
});

test('growth engine: returns zero acquisition activity when the target is already met', () => {
  const plan = buildRevenuePlan({
    ...baseline,
    currentMonthlyRevenue: 15000,
  });
  assert.equal(plan.status, 'target_already_met');
  assert.equal(plan.requiredNewClients, 0);
  assert.deepEqual(plan.funnel, {
    leads: 0,
    qualifiedLeads: 0,
    proposals: 0,
    wins: 0,
  });
});

test('growth engine: rejects missing assumptions, unsafe conversion rates and unknown fields', () => {
  assert.throws(() => buildRevenuePlan({ ...baseline, conversionRates: { leadToQualified: 0.5 } as never }));
  assert.throws(() => buildRevenuePlan({
    ...baseline,
    conversionRates: { ...baseline.conversionRates, proposalToWon: 0 },
  }));
  assert.throws(() => buildRevenuePlan({ ...baseline, monthlyIncome: 999999 } as never));
  assert.throws(() => buildRevenuePlan({ ...baseline, activeClients: 1.5 }));
});

test('growth engine: recurring forecast compounds churn and fixed new MRR transparently', () => {
  const forecast = forecastRecurringRevenue({
    startingMrr: 10000,
    newMrrPerMonth: 2000,
    monthlyChurnRate: 0.1,
    months: 3,
  });
  assert.deepEqual(forecast.months.map((row) => row.endingMrr), [11000, 11900, 12710]);
  assert.equal(forecast.endingMrr, 12710);
});

test('growth engine: rounds retained MRR before deriving churn loss', () => {
  const forecast = forecastRecurringRevenue({
    startingMrr: 100.05,
    newMrrPerMonth: 0,
    monthlyChurnRate: 0.1,
    months: 1,
  });

  const firstMonth = forecast.months[0];
  assert.ok(firstMonth);
  assert.equal(firstMonth.retainedMrr, 90.05);
  assert.equal(firstMonth.endingMrr, 90.05);
});

test('growth engine: recurring forecast validates churn and horizon', () => {
  assert.throws(() => forecastRecurringRevenue({
    startingMrr: 1000, newMrrPerMonth: 100, monthlyChurnRate: 1.1, months: 12,
  }));
  assert.throws(() => forecastRecurringRevenue({
    startingMrr: 1000, newMrrPerMonth: 100, monthlyChurnRate: 0.02, months: 37,
  }));
});


test('growth engine: calculates operating balance, tax reserve and owner draw threshold', () => {
  const result = simulateOperatingCash({
    monthlyRevenue: 10000, fixedMonthlyCosts: 3000, variableCostRate: 0.1,
    taxReserveRate: 0.08, ownerDrawTarget: 2500,
  });
  assert.equal(result.variableCosts, 1000);
  assert.equal(result.taxReserveEstimate, 800);
  assert.equal(result.totalOperatingOutflows, 4800);
  assert.equal(result.operatingSurplusBeforeOwnerDraw, 5200);
  assert.equal(result.surplusAfterOwnerDraw, 2700);
  assert.equal(result.breakEvenRevenue, 3658.54);
  assert.equal(result.revenueRequiredForOwnerDrawTarget, 6707.32);
  assert.equal(result.revenueGapToOwnerDrawTarget, 0);
  assert.equal(result.status, 'surplus_after_owner_draw');
  assert.equal(result.assumptions.taxReserveIsOnlyCashPlanningAssumption, true);
});

test('growth engine: identifies operating deficit and owner draw shortfall', () => {
  const deficit = simulateOperatingCash({
    monthlyRevenue: 4000, fixedMonthlyCosts: 3000, variableCostRate: 0.2,
    taxReserveRate: 0.1, ownerDrawTarget: 0,
  });
  assert.equal(deficit.status, 'operating_deficit');
  assert.equal(deficit.operatingSurplusBeforeOwnerDraw, -200);

  const shortfall = simulateOperatingCash({
    monthlyRevenue: 4285.71, fixedMonthlyCosts: 3000, variableCostRate: 0.2,
    taxReserveRate: 0.1, ownerDrawTarget: 1500,
  });
  assert.equal(shortfall.operatingSurplusBeforeOwnerDraw, 0);
  assert.equal(shortfall.surplusAfterOwnerDraw, -1500);
  assert.equal(shortfall.revenueRequiredForOwnerDrawTarget, 6428.57);
  assert.equal(shortfall.revenueGapToOwnerDrawTarget, 2142.86);
  assert.equal(shortfall.status, 'owner_draw_shortfall');
});

test('growth engine: rejects invalid operating cash inputs and combined rates at 100 percent', () => {
  const valid = {
    monthlyRevenue: 10000, fixedMonthlyCosts: 2000, variableCostRate: 0.1,
    taxReserveRate: 0.05, ownerDrawTarget: 3000,
  };
  assert.throws(() => simulateOperatingCash({ ...valid, taxReserveRate: 0.9 }));
  assert.throws(() => simulateOperatingCash({ ...valid, monthlyRevenue: -1 }));
  assert.throws(() => simulateOperatingCash({ ...valid, unknown: 1 } as never));
});

test('growth engine: scores sales opportunities with visible weights and next action', () => {
  const result = scoreSalesOpportunity({
    fit: 5,
    pain: 4,
    urgency: 4,
    budget: 3,
    decisionAccess: 2,
    recurringPotential: 5,
    evidenceRefs: ['https://example.com/company'],
  });
  assert.equal(result.score, 80);
  assert.equal(result.tier, 'priority_candidate');
  assert.equal(result.nextBestAction, 'identify_decision_process');
  assert.equal(result.evidenceStatus, 'references_attached_not_verified');
  assert.equal(result.weightedCriteria.fit, 25);
});

test('growth engine: does not turn unreferenced subjective scores into verified leads', () => {
  const result = scoreSalesOpportunity({
    fit: 5, pain: 5, urgency: 5, budget: 5, decisionAccess: 5, recurringPotential: 5,
  });
  assert.equal(result.score, 100);
  assert.equal(result.evidenceStatus, 'unreferenced');
  assert.equal(result.tier, 'provisional');
});

test('growth engine: rejects invalid ratings, unsafe references and personal free-form fields', () => {
  assert.throws(() => scoreSalesOpportunity({
    fit: 6, pain: 5, urgency: 5, budget: 5, decisionAccess: 5, recurringPotential: 5,
  }));
  assert.throws(() => scoreSalesOpportunity({
    fit: 5, pain: 5, urgency: 5, budget: 5, decisionAccess: 5, recurringPotential: 5,
    evidenceRefs: ['javascript:alert(1)'],
  }));
  assert.throws(() => scoreSalesOpportunity({
    fit: 5, pain: 5, urgency: 5, budget: 5, decisionAccess: 5, recurringPotential: 5,
    customerDocument: '12345678900',
  } as never));
});

test('growth engine: Neuralese routes revenue planning to Finance and sales triage to Sales', () => {
  const now = Date.now();
  const revenue = planTask({
    action: 'build_revenue_plan',
    idempotencyKey: 'finance:growth-plan:monthly:0001',
    payloadRef: 'wlf://finance/growth-plans/monthly',
  }, { now, idempotencyKeys: new Set() });
  const operating = planTask({
    action: 'simulate_operating_cash',
    idempotencyKey: 'finance:operating-cash:monthly:0001',
    payloadRef: 'wlf://finance/operating-cash/monthly',
  }, { now, idempotencyKeys: new Set() });
  const forecast = planTask({
    action: 'forecast_recurring_revenue',
    idempotencyKey: 'finance:mrr-forecast:monthly:0001',
    payloadRef: 'wlf://finance/mrr-forecasts/monthly',
  }, { now, idempotencyKeys: new Set() });
  const coverage = planTask({
    action: 'compare_sales_funnel_coverage',
    idempotencyKey: 'finance:sales-funnel-coverage:monthly:0001',
    payloadRef: 'wlf://finance/funnel-coverage/monthly',
  }, { now, idempotencyKeys: new Set() });
  const sales = planTask({
    action: 'prioritize_sales_opportunity',
    idempotencyKey: 'sales:opportunity-score:0001',
    payloadRef: 'wlf://sales/opportunities/score-0001',
  }, { now, idempotencyKeys: new Set() });

  assert.equal(revenue.state, 'READY_AUTOMATIC');
  assert.equal(revenue.agent, 'finance');
  assert.equal(operating.state, 'READY_AUTOMATIC');
  assert.equal(operating.agent, 'finance');
  assert.equal(operating.executionStarted, false);
  assert.equal(forecast.state, 'READY_AUTOMATIC');
  assert.equal(forecast.agent, 'finance');
  assert.equal(coverage.state, 'READY_AUTOMATIC');
  assert.equal(coverage.agent, 'finance');
  assert.equal(coverage.executionStarted, false);
  assert.equal(sales.state, 'READY_AUTOMATIC');
  assert.equal(sales.agent, 'sales');
  assert.equal(revenue.executionStarted, false);
  assert.equal(sales.executionStarted, false);
});


test('growth engine: compares aggregate funnel coverage without turning scores into close probabilities', () => {
  const result = compareFunnelCoverage({
    requiredFunnel: { leads: 192, qualifiedLeads: 96, proposals: 48 },
    currentPipeline: { leads: 200, qualifiedLeads: 80, proposals: 20 },
  });

  assert.equal(result.status, 'partial_gap');
  assert.deepEqual(result.stages.leads, {
    required: 192, available: 200, missing: 0, coveragePercent: 104.2, status: 'covered',
  });
  assert.deepEqual(result.stages.qualifiedLeads, {
    required: 96, available: 80, missing: 16, coveragePercent: 83.3, status: 'gap',
  });
  assert.deepEqual(result.stages.proposals, {
    required: 48, available: 20, missing: 28, coveragePercent: 41.7, status: 'gap',
  });
  assert.equal(result.assumptions.opportunityScoresDoNotAffectCoverage, true);
  assert.equal(result.assumptions.closeProbabilityIsNotEstimated, true);
});

test('growth engine: marks funnel stages not required when the revenue target is already met', () => {
  const result = compareFunnelCoverage({
    requiredFunnel: { leads: 0, qualifiedLeads: 0, proposals: 0 },
    currentPipeline: { leads: 7, qualifiedLeads: 3, proposals: 1 },
  });
  assert.equal(result.status, 'target_already_met');
  assert.ok(Object.values(result.stages).every((stage) => stage.status === 'not_required'));
});

test('growth engine: rejects malformed aggregate funnel counts', () => {
  const valid = {
    requiredFunnel: { leads: 10, qualifiedLeads: 5, proposals: 2 },
    currentPipeline: { leads: 4, qualifiedLeads: 2, proposals: 1 },
  };
  assert.throws(() => compareFunnelCoverage({ ...valid, currentPipeline: { ...valid.currentPipeline, proposals: 1.5 } }));
  assert.throws(() => compareFunnelCoverage({ ...valid, requiredFunnel: { ...valid.requiredFunnel, leads: -1 } }));
  assert.throws(() => compareFunnelCoverage({ ...valid, currentPipeline: { ...valid.currentPipeline, customerNames: [] } as never }));
});
