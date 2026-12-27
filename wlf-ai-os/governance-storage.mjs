const EVIDENCE_SOURCES_BY_GOAL = Object.freeze({
  'growth.monthly-revenue': new Set(['financial_control','manual_aggregate']),
  'growth.recurring-revenue': new Set(['signed_contracts','financial_control']),
  'growth.sales-funnel': new Set(['crm_aggregate','manual_aggregate']),
  'operations.delivery-capacity': new Set(['delivery_schedule','timesheet_aggregate','manual_aggregate']),
});
const COMMERCIAL_GOAL_IDS = new Set([
  'growth.monthly-revenue', 'growth.recurring-revenue',
  'growth.sales-funnel', 'operations.delivery-capacity',
]);
const encoder = new TextEncoder();
const uuid = (cryptoApi) => cryptoApi.randomUUID();

function record(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function validPeriod(value) { return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value); }
function validNumber(value) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000_000; }

export function validateGoalMeasurement(goalId, periodKey, metrics, evidenceSource, targetPeriod = 1) {
  if (!COMMERCIAL_GOAL_IDS.has(goalId) || !validPeriod(periodKey) || !record(metrics)
    || !Number.isInteger(targetPeriod) || targetPeriod < 1 || targetPeriod > 3
    || typeof evidenceSource !== 'string' || !EVIDENCE_SOURCES_BY_GOAL[goalId]?.has(evidenceSource)) {
    throw new TypeError('invalid_goal_measurement');
  }
  const schemas = {
    'growth.monthly-revenue': ['grossRevenueBrl'],
    'growth.recurring-revenue': ['mrrBrl'],
    'growth.sales-funnel': ['leads','qualified','proposals','wins'],
    'operations.delivery-capacity': ['activeClients','concurrentDeliveries','hoursCommitted'],
  };
  const keys = schemas[goalId];
  if (Object.keys(metrics).length !== keys.length || keys.some((key) => !validNumber(metrics[key]))) {
    throw new TypeError('invalid_goal_metric_values');
  }
  if (goalId === 'growth.sales-funnel'
    && !(metrics.wins <= metrics.proposals && metrics.proposals <= metrics.qualified && metrics.qualified <= metrics.leads)) {
    throw new TypeError('invalid_sales_funnel_order');
  }
  if (goalId === 'operations.delivery-capacity'
    && (metrics.concurrentDeliveries > 1000 || metrics.activeClients > 10000 || metrics.hoursCommitted > 744)) {
    throw new TypeError('goal_capacity_out_of_range');
  }
  for (const key of ['leads','qualified','proposals','wins','activeClients','concurrentDeliveries']) {
    if (metrics[key] !== undefined && !Number.isInteger(metrics[key])) throw new TypeError('goal_count_must_be_integer');
  }
  return Object.freeze({ goalId, periodKey, targetPeriod, metrics: Object.freeze({ ...metrics }), evidenceSource });
}

export async function listGoalMeasurements(db) {
  const result = await db.prepare(
    'SELECT measurement_id, goal_id, period_key, target_period, metric_json, evidence_note, created_at FROM wlf_ai_goal_measurements ORDER BY created_at DESC LIMIT 100',
  ).all();
  if (result?.success !== true || !Array.isArray(result.results)) throw new Error('goal_measurements_unavailable');
  const latest = new Map();
  for (const row of result.results) if (!latest.has(row.goal_id)) {
    latest.set(row.goal_id, { measurementId: row.measurement_id, goalId: row.goal_id, period: row.period_key, targetPeriod: Number(row.target_period),
      metrics: JSON.parse(row.metric_json), evidenceSource: row.evidence_note, measuredAt: row.created_at });
  }
  return Object.freeze([...latest.values()]);
}

export async function recordGoalMeasurement(db, input, { cryptoApi = globalThis.crypto, now = new Date().toISOString() } = {}) {
  const measurement = validateGoalMeasurement(input.goalId, input.periodKey, input.metrics, input.evidenceSource, input.targetPeriod);
  const id = uuid(cryptoApi);
  const auditId = uuid(cryptoApi);
  const results = await db.batch([
    db.prepare('INSERT INTO wlf_ai_goal_measurements (measurement_id, goal_id, period_key, target_period, metric_json, evidence_note, actor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(goal_id, period_key) DO NOTHING')
      .bind(id, measurement.goalId, measurement.periodKey, measurement.targetPeriod, JSON.stringify(measurement.metrics), measurement.evidenceSource, 'owner', now),
    db.prepare('INSERT INTO wlf_ai_governance_audit (audit_id,event_type,entity_id,actor,details_json,created_at) SELECT ?,?,?,?,?,? WHERE changes() = 1')
      .bind(auditId, 'goal_measurement_recorded', id, 'owner',
        JSON.stringify({ goalId: measurement.goalId, periodKey: measurement.periodKey, metricKeys: Object.keys(measurement.metrics) }), now),
  ]);
  const changes = Number(results?.[0]?.meta?.changes ?? 0);
  if (changes !== 1) return Object.freeze({ created: false, reason: 'measurement_already_exists_for_period' });
  return Object.freeze({ created: true, measurementId: id, ...measurement, measuredAt: now });
}

export async function listLearningProposals(db) {
  const result = await db.prepare(
    'SELECT proposal_id, proposal_type, title, rationale, evidence_json, status, created_at, decided_at, decided_by, decision_note, applied_at FROM wlf_ai_learning_proposals ORDER BY created_at DESC LIMIT 100',
  ).all();
  if (result?.success !== true || !Array.isArray(result.results)) throw new Error('learning_proposals_unavailable');
  return Object.freeze(result.results.map((row) => ({
    id: row.proposal_id, type: row.proposal_type, title: row.title, rationale: row.rationale,
    evidence: JSON.parse(row.evidence_json), status: row.status, createdAt: row.created_at,
    decidedAt: row.decided_at, decidedBy: row.decided_by, decisionNote: row.decision_note,
    applied: false, appliedAt: row.applied_at,
  })));
}

export async function createEvidenceProposal(db, { type, title, rationale, evidence, dedupeKey, actor = 'internal_routine', cryptoApi = globalThis.crypto, now = new Date().toISOString() }) {
  if (!['goal_measurement_gap','agent_governance_review','routine_evidence_review'].includes(type)
    || typeof dedupeKey !== 'string' || dedupeKey.length < 8 || dedupeKey.length > 180
    || typeof title !== 'string' || title.length < 8 || title.length > 180
    || typeof rationale !== 'string' || rationale.length < 20 || rationale.length > 1200
    || !record(evidence) || !['owner','internal_routine'].includes(actor)) throw new TypeError('invalid_learning_evidence_proposal');
  const id = 'proposal.' + Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256', encoder.encode(dedupeKey))))
    .map((byte) => byte.toString(16).padStart(2,'0')).join('').slice(0,40);
  const auditId = uuid(cryptoApi);
  const results = await db.batch([
    db.prepare('INSERT INTO wlf_ai_learning_proposals (proposal_id,dedupe_key,proposal_type,title,rationale,evidence_json,status,created_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(dedupe_key) DO NOTHING')
      .bind(id,dedupeKey,type,title,rationale,JSON.stringify(evidence),'pending_human_approval',now),
    db.prepare('INSERT INTO wlf_ai_governance_audit (audit_id,event_type,entity_id,actor,details_json,created_at) SELECT ?,?,?,?,?,? WHERE changes() = 1')
      .bind(auditId,'learning_proposal_created',id,actor,JSON.stringify({type,dedupeKey}),now),
  ]);
  const created = Number(results?.[0]?.meta?.changes ?? 0) === 1;

  return Object.freeze({ created, id, status: 'pending_human_approval' });
}

export async function reviewEvidenceProposal(db, proposalId, decision, note, { cryptoApi = globalThis.crypto, now = new Date().toISOString() } = {}) {
  if (typeof proposalId !== 'string' || !/^proposal\.[a-f0-9]{40}$/.test(proposalId)
    || !['approve','reject'].includes(decision) || typeof note !== 'string' || note.length > 300) {
    throw new TypeError('invalid_learning_review');
  }
  const status = decision === 'approve' ? 'approved_manual_followup' : 'rejected';
  const auditId = uuid(cryptoApi);
  const results = await db.batch([
    db.prepare("UPDATE wlf_ai_learning_proposals SET status=?, decided_at=?, decided_by='owner', decision_note=? WHERE proposal_id=? AND status='pending_human_approval' AND applied_at IS NULL")
      .bind(status,now,note.trim() || null,proposalId),
    db.prepare('INSERT INTO wlf_ai_governance_audit (audit_id,event_type,entity_id,actor,details_json,created_at) SELECT ?,?,?,?,?,? WHERE changes() = 1')
      .bind(auditId,decision === 'approve' ? 'learning_proposal_approved' : 'learning_proposal_rejected',
        proposalId,'owner',JSON.stringify({status,application:'manual_followup_only'}),now),
  ]);
  if (Number(results?.[0]?.meta?.changes ?? 0) !== 1) return Object.freeze({ updated: false, reason: 'proposal_not_pending' });
  return Object.freeze({ updated: true, id: proposalId, status, applied: false, nextStep: 'manual_pr_required_for_any_application' });
}

export async function generateEvidenceProposals(db, { goals, measurements, agents, routines, evals, actor = 'internal_routine', cryptoApi = globalThis.crypto, now = new Date().toISOString() }) {
  if (evals?.passed !== true || evals.passCount !== evals.total || evals.total !== 6) {
    return Object.freeze({ createdCount: 0, createdIds: Object.freeze([]), reason: 'required_security_evals_not_passed' });
  }
  const pending = [];
  const measuredIds = new Set(measurements.map((item) => item.goalId));
  for (const goal of goals.goals.filter((item) => COMMERCIAL_GOAL_IDS.has(item.id) && !measuredIds.has(item.id))) {
    const result = await createEvidenceProposal(db, {
      type: 'goal_measurement_gap',
      dedupeKey: 'goal-measurement-gap:' + goal.id,
      title: 'Definir medição do proprietário: ' + goal.title,
      rationale: 'A fonte versionada identifica esta meta como comercial e ainda sem medição D1. A proposta solicita somente registrar uma medição agregada verdadeira; não presume valor, cliente, receita ou feedback.',
      evidence: { goalId: goal.id, metric: goal.metric, source: goal.source, observedState: 'not_measured', measurementCount: 0 },
      cryptoApi, now, actor,
    });
    if (result.created) pending.push(result.id);
  }
  const blocked = Array.isArray(agents?.agents) ? agents.agents.filter((agent) => agent.status === 'blocked') : [];
  if (blocked.length) {
    const result = await createEvidenceProposal(db, {
      type: 'agent_governance_review',
      dedupeKey: 'agent-governance-review:' + blocked.map((agent) => agent.id).sort().join(','),
      title: 'Revisar agentes registrados como bloqueados',
      rationale: 'O diagnóstico operacional atual registra agentes bloqueados. A proposta pede revisão humana dos motivos e dependências antes de qualquer habilitação; não concede permissões nem altera runtime.',
      evidence: { blockedAgentIds: blocked.map((agent) => agent.id), count: blocked.length, source: 'authenticated_agent_diagnostics' },
      cryptoApi, now, actor,
    });
    if (result.created) pending.push(result.id);
  }
  if (routines?.valid && routines.totalRecords > 0) {
    const latest = routines.records?.[0];
    if (latest) {
      const result = await createEvidenceProposal(db, {
        type: 'routine_evidence_review',
        dedupeKey: 'routine-review:' + latest.routineId + ':' + latest.status,
        title: 'Revisar evidência da rotina ' + latest.routineId,
        rationale: 'Uma execução interna real foi registrada no ledger D1. A proposta solicita revisão da evidência registrada e não interpreta a rotina como feedback, conhecimento validado ou autorização.',
        evidence: { runId: latest.runId, routineId: latest.routineId, status: latest.status, recordHash: latest.recordHash, summary: latest.summary },
        cryptoApi, now, actor,
      });
      if (result.created) pending.push(result.id);
    }
  }
  return Object.freeze({ createdCount: pending.length, createdIds: Object.freeze(pending) });
}
