import { AGENT_CAPABILITY_CONTRACTS, authorizeAgentCycleCapability } from './agent-capability-contract.mjs';
import { AGENT_SKILLS, validateAgentSkills } from './skills/registry.mjs';

const AGENT_IDS = Object.freeze(['central','fiscal','radar','sales','service','marketing','product','finance','audit']);
const encoder = new TextEncoder();
const MAX_CYCLE_MS = 15_000;
const MAX_SUMMARY_BYTES = 4_096;
const CYCLE_CAPABILITIES = Object.freeze({
  central: Object.freeze({ tool: 'read_agent_registry', resource: 'agent_registry' }),
  fiscal: Object.freeze({ tool: 'read_approved_tax_reference', resource: 'approved_public_tax_reference_cache' }),
  radar: Object.freeze({ tool: 'read_registered_source_metadata', resource: 'approved_source_registry' }),
  sales: Object.freeze({ tool: 'score_synthetic_opportunity', resource: 'synthetic_opportunity_records' }),
  service: Object.freeze({ tool: 'read_public_service_catalog', resource: 'public_service_catalog' }),
  marketing: Object.freeze({ tool: 'read_public_brand_guidelines', resource: 'public_brand_guidelines' }),
  product: Object.freeze({ tool: 'read_allowlisted_source_file', resource: 'allowlisted_source_files' }),
  finance: Object.freeze({ tool: 'calculate_synthetic_revenue_plan', resource: 'synthetic_financial_scenarios' }),
  audit: Object.freeze({ tool: 'read_versioned_policy', resource: 'versioned_policy_catalog' }),
});

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!isRecord(value)) throw new TypeError('invalid_agent_cycle_summary');
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}
async function hash(value, cryptoApi) {
  const result = await cryptoApi.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function result(status, reason, evidence = {}) {
  return Object.freeze({ status, reason, evidence: Object.freeze(evidence) });
}

function dispatch(agentId, context) {
  switch (agentId) {
    case 'central': {
      const skillCheck = validateAgentSkills();
      const contractCount = Object.keys(AGENT_CAPABILITY_CONTRACTS).length;
      const skillCount = Object.keys(AGENT_SKILLS).length;
      const valid = skillCheck.valid && contractCount === AGENT_IDS.length && skillCount === AGENT_IDS.length;
      return result(valid ? 'COMPLETED' : 'FAILED', valid ? 'registry_integrity_verified' : 'registry_integrity_failed',
        { contractCount, skillCount, skillValidation: skillCheck.valid });
    }
    case 'fiscal':
      return result(context.approvedTaxReferenceCount > 0 ? 'COMPLETED' : 'WAITING_FOR_EVIDENCE',
        context.approvedTaxReferenceCount > 0 ? 'approved_tax_references_available' : 'no_approved_tax_reference_input',
        { approvedTaxReferenceCount: Number.isSafeInteger(context.approvedTaxReferenceCount) ? context.approvedTaxReferenceCount : 0 });
    case 'radar': {
      const snapshot = context.radarSnapshot;
      const valid = isRecord(snapshot) && snapshot.protocol === 'WLF-RADAR-SNAPSHOT/1'
        && Array.isArray(snapshot.sources) && snapshot.activeSources === snapshot.sources.length
        && snapshot.successfulSources === snapshot.sources.filter((source) => isRecord(source) && source.ok === true).length;
      if (!valid) return result('WAITING_FOR_EVIDENCE', 'valid_collector_snapshot_unavailable');
      const failedSources = snapshot.activeSources - snapshot.successfulSources;
      const health = failedSources === 0 && snapshot.activeSources > 0 ? 'HEALTHY' : 'DEGRADED';
      return result('COMPLETED', 'collector_snapshot_analyzed', {
        collector: 'read_only_committed_snapshot', health,
        activeSources: snapshot.activeSources, successfulSources: snapshot.successfulSources,
        failedSources, uniqueItemsInIndex: Number(snapshot.uniqueItemsInIndex ?? 0),
        lastCompleteCollectionAt: snapshot.lastCompleteCollectionAt ?? null,
        freshness: snapshot.freshness,
      });
    }
    case 'sales':
      return result(context.salesAggregateAvailable === true ? 'COMPLETED' : 'WAITING_FOR_EVIDENCE',
        context.salesAggregateAvailable === true ? 'approved_aggregate_available' : 'no_verified_sales_aggregate',
        { sourceAvailable: context.salesAggregateAvailable === true });
    case 'service':
      return result(context.serviceCatalogAvailable === true ? 'COMPLETED' : 'WAITING_FOR_EVIDENCE',
        context.serviceCatalogAvailable === true ? 'approved_service_catalog_available' : 'no_versioned_service_catalog_input',
        { sourceAvailable: context.serviceCatalogAvailable === true });
    case 'marketing':
      return result(context.approvedTopicCount > 0 ? 'COMPLETED' : 'WAITING_FOR_EVIDENCE',
        context.approvedTopicCount > 0 ? 'approved_public_topics_available' : 'no_approved_public_topic_input',
        { approvedTopicCount: Number.isSafeInteger(context.approvedTopicCount) ? context.approvedTopicCount : 0 });
    case 'product': {
      const skillCheck = validateAgentSkills();
      return result(skillCheck.valid ? 'COMPLETED' : 'FAILED',
        skillCheck.valid ? 'skill_catalog_integrity_verified' : 'skill_catalog_integrity_failed',
        { agentCount: skillCheck.agentCount, evalCount: skillCheck.evalCount, catalogValid: skillCheck.valid });
    }
    case 'finance': {
      const goals = context.goalSnapshot;
      if (!isRecord(goals) || !Array.isArray(goals.goals)) {
        return result('WAITING_FOR_EVIDENCE', 'verified_goal_snapshot_unavailable');
      }
      const measured = goals.goals.filter((goal) => goal.measured === true).length;
      return result('COMPLETED', 'goal_measurements_aggregated', {
        measuredGoals: measured, totalGoals: goals.goals.length,
        unmeasuredGoals: goals.goals.length - measured,
        source: 'd1_goal_snapshot',
      });
    }
    case 'audit': {
      const integrity = context.d1Integrity;
      const valid = isRecord(integrity) && integrity.state === 'connected_audited'
        && integrity.auditValid === true;
      return result(valid ? 'COMPLETED' : 'WAITING_FOR_EVIDENCE',
        valid ? 'd1_integrity_and_audit_verified' : 'd1_integrity_evidence_unavailable',
        { state: isRecord(integrity) ? integrity.state : 'not_observed',
          migrationCount: isRecord(integrity) ? Number(integrity.migrationCount ?? 0) : 0,
          requiredMigrationCount: isRecord(integrity) ? Number(integrity.requiredMigrationCount ?? 0) : 0,
          auditValid: valid });
    }
    default:
      return result('FAILED', 'unknown_agent_denied');
  }
}

export function inspectAgentCycleConfig(env = {}) {
  const killSwitch = env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'false' ? 'OFF'
    : env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'true' ? 'ON' : 'UNCONFIGURED';
  const enabled = env.WLF_AI_OS_AGENT_CYCLES_ENABLED === 'true'
    && env.WLF_AI_OS_ROUTINES_ENABLED === 'true'
    && env.WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED === 'true'
    && killSwitch === 'OFF';
  return Object.freeze({
    enabled, killSwitch, agentCount: AGENT_IDS.length, activationScope: 'deterministic_internal_cycles_only', capabilityMode: 'owner_authorized_internal_cycle_only', taskExecutionEnabled: false,
    d1RemoteAllowed: false, queueAllowed: false,
    dispatch: 'fixed_allowlist_deterministic_handlers',
    maxConcurrency: 1, maxCycleMs: MAX_CYCLE_MS,
    idempotency: 'unique_agent_cycle_key',
    persistence: 'append_only_d1_ledger',
    modelCalls: 0, externalRequests: 0, externalEffects: false, paidSpendUsd: 0,
  });
}

/**
 * Executes nine bounded internal diagnostics. Missing business evidence yields
 * WAITING_FOR_EVIDENCE; it is never replaced with fabricated or synthetic business data.
 * The only writes are immutable aggregate cycle records in the Preview D1 ledger.
 */
export async function runPreviewAgentCycles({ env = {}, db = env?.DB, context = {}, clock = () => Date.now(), cryptoApi = globalThis.crypto } = {}) {
  const config = inspectAgentCycleConfig(env);
  if (!config.enabled) return Object.freeze({ state: 'PAUSED', reason: 'agent_cycle_kill_switch_or_feature_flag', runCount: 0, runs: [], executionStarted: false });
  if (!isRecord(db) || typeof db.prepare !== 'function') return Object.freeze({ state: 'UNAVAILABLE', reason: 'preview_d1_binding_missing', runCount: 0, runs: [], executionStarted: false });
  if (!isRecord(context) || typeof clock !== 'function' || !cryptoApi?.randomUUID || !cryptoApi?.subtle?.digest) {
    return Object.freeze({ state: 'UNAVAILABLE', reason: 'agent_cycle_runtime_dependencies_invalid', runCount: 0, runs: [], executionStarted: false });
  }
  const startedAt = clock();
  if (!Number.isSafeInteger(startedAt) || startedAt < 0) return Object.freeze({ state: 'UNAVAILABLE', reason: 'invalid_clock', runCount: 0, runs: [], executionStarted: false });
  const cycleKey = String(Math.floor(startedAt / 3_600_000));
  const runs = [];
  for (const agentId of AGENT_IDS) {
    if (clock() - startedAt > MAX_CYCLE_MS) break;
    let outcome;
    const capability = CYCLE_CAPABILITIES[agentId];
    const authorization = capability && authorizeAgentCycleCapability({
      agentId, tool: capability.tool, resource: capability.resource, operation: 'read',
    });
    if (!authorization?.allowed) outcome = result('FAILED', 'capability_contract_denied', { reason: authorization?.reason ?? 'missing_capability_mapping' });
    else {
      try {
        const dispatched = dispatch(agentId, context);
        outcome = result(dispatched.status, dispatched.reason, {
          ...dispatched.evidence, capability: 'owner_authorized_deterministic_internal_read',
        });
      } catch { outcome = result('FAILED', 'internal_handler_failed'); }
    }
    const completedAt = Math.max(startedAt, clock());
    const summary = { reason: outcome.reason, evidence: outcome.evidence, modelCalls: 0, externalRequests: 0, externalEffects: false, paidSpendUsd: 0 };
    const summaryJson = JSON.stringify(summary);
    if (encoder.encode(summaryJson).byteLength > MAX_SUMMARY_BYTES) return Object.freeze({ state: 'FAILED', reason: 'agent_cycle_summary_limit_exceeded', runCount: runs.length, runs, executionStarted: runs.length > 0 });
    const record = { agentId, cycleKey, status: outcome.status, startedAtMs: startedAt, completedAtMs: completedAt, summary };
    const recordHash = await hash(canonical(record), cryptoApi);
    try {
      const inserted = await db.prepare(
        'INSERT OR IGNORE INTO wlf_ai_agent_cycles (cycle_id, agent_id, cycle_key, status, started_at_ms, completed_at_ms, summary_json, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(cryptoApi.randomUUID(), agentId, cycleKey, outcome.status, startedAt, completedAt, summaryJson, recordHash).run();
      const created = inserted?.success === true && Number(inserted?.meta?.changes ?? 0) === 1;
      runs.push(Object.freeze({ agentId, status: created ? outcome.status : 'DUPLICATE', reason: created ? outcome.reason : 'idempotent_cycle_already_recorded', recordHash: created ? recordHash : null }));
    } catch {
      runs.push(Object.freeze({ agentId, status: 'FAILED', reason: 'agent_cycle_persistence_failed', recordHash: null }));
      break;
    }
  }
  const failed = runs.some((run) => run.status === 'FAILED');
  return Object.freeze({
    state: failed ? 'PARTIAL_FAILURE' : runs.length === AGENT_IDS.length ? 'COMPLETED' : 'PARTIAL',
    runCount: runs.length, runs: Object.freeze(runs), cycleKey,
    executionStarted: runs.some((run) => run.status !== 'DUPLICATE'),
    externalEffects: false, modelCalls: 0, externalRequests: 0, paidSpendUsd: 0,
  });
}

export function inspectRadarAgentCycleState(ledger) {
  const valid = isRecord(ledger) && ledger.valid === true && ledger.state === 'VALID' && Array.isArray(ledger.records);
  const lastCycle = valid ? ledger.records.find((record) => record.agentId === 'radar') ?? null : null;
  return Object.freeze({
    activated: false,
    internalCycleAuthorized: AGENT_CAPABILITY_CONTRACTS.radar?.internalCycleMode === 'enabled_by_explicit_owner_authorization',
    cycleObserved: Boolean(lastCycle),
    cycleCompleted: lastCycle?.status === 'COMPLETED',
    cycleStatus: lastCycle?.status ?? 'not_observed',
    executionObserved: Boolean(lastCycle),
    executionHistoryPersisted: Boolean(lastCycle),
    lastCycle,
    taskExecutorEnabled: false,
    externalEffects: false,
  });
}

export async function inspectAgentCycleLedger(db, { limit = 30, cryptoApi = globalThis.crypto } = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return Object.freeze({ state: 'UNAVAILABLE', valid: false, agentCount: 0, records: [] });
  }
  try {
    const resultSet = await db.prepare(
      'SELECT cycle_seq, agent_id, cycle_key, status, started_at_ms, completed_at_ms, summary_json, record_hash FROM wlf_ai_agent_cycles ORDER BY cycle_seq DESC LIMIT ?',
    ).bind(limit).all();
    if (resultSet?.success !== true || !Array.isArray(resultSet.results)) throw new Error('invalid_agent_cycle_result');
    const records = [];
    for (const row of resultSet.results) {
      const summary = JSON.parse(row.summary_json);
      const startedAt = Number(row.started_at_ms);
      const completedAt = Number(row.completed_at_ms);
      const sequence = Number(row.cycle_seq);
      if (!AGENT_IDS.includes(row.agent_id) || !['COMPLETED','WAITING_FOR_EVIDENCE','FAILED'].includes(row.status)
        || !/^[0-9]+$/.test(String(row.cycle_key))
        || !Number.isSafeInteger(sequence) || sequence < 1
        || !Number.isSafeInteger(startedAt) || startedAt < 0
        || !Number.isSafeInteger(completedAt) || completedAt < startedAt
        || !/^[a-f0-9]{64}$/.test(row.record_hash) || !isRecord(summary)
        || summary.modelCalls !== 0 || summary.externalRequests !== 0
        || summary.externalEffects !== false || summary.paidSpendUsd !== 0) throw new Error('invalid_agent_cycle_record');
      const record = { agentId: row.agent_id, cycleKey: row.cycle_key, status: row.status,
        startedAtMs: startedAt, completedAtMs: completedAt, summary };
      if (await hash(canonical(record), cryptoApi) !== row.record_hash) throw new Error('agent_cycle_hash_mismatch');
      records.push(Object.freeze({ sequence, agentId: row.agent_id, cycleKey: row.cycle_key,
        status: row.status, startedAt, completedAt, summary, recordHash: row.record_hash }));
    }
    return Object.freeze({ state: 'VALID', valid: true, agentCount: AGENT_IDS.length, totalRecords: records.length, records: Object.freeze(records) });
  } catch {
    return Object.freeze({ state: 'UNAVAILABLE', valid: false, agentCount: AGENT_IDS.length, records: [], reason: 'agent_cycle_ledger_unavailable_or_invalid' });
  }
}
