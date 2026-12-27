import { inspectAgentGovernance } from './agent-diagnostics.mjs';

const DECLARED_INTEGRATIONS = Object.freeze({
  queue: 'not_connected',
  database: 'not_provisioned',
  radar: 'read_only_not_connected',
  model: 'not_enabled',
});
const D1_STATES = Object.freeze([
  'not_bound', 'probe_failed', 'migration_ledger_unavailable', 'migrations_incomplete',
  'executor_schema_incomplete', 'audit_invalid', 'audit_unavailable', 'probe_or_schema_query_failed',
  'connected_audited',
]);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function freezeCheck(id, state, source, scope) {
  return Object.freeze({ id, state, source, scope });
}

function unavailableResult() {
  const integrations = Object.freeze({
    queue: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    database: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    radar: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    model: Object.freeze({ state: 'unknown', source: 'unavailable' }),
  });
  const radarCollector = Object.freeze({
    state: 'not_verified', snapshotAvailable: false, source: 'unavailable',
    freshness: 'unavailable', collectionFreshness: 'unavailable',
    collectionStatus: 'unavailable', successfulSources: null, failedSources: null,
    activeSources: null, failedSourceIds: Object.freeze([]),
    uniqueItemsInIndex: null, lastCompleteCollectionAt: null,
    nextScheduledCollectionAt: null, readOnly: true,
  });
  const worker = Object.freeze({ state: 'not_observed', source: 'unavailable', scope: 'current_authenticated_request' });
  const audit = Object.freeze({ state: 'not_observed', source: 'unavailable', scope: 'preview_worker', remoteBinding: 'not_verified' });
  const agentGovernance = Object.freeze({
    status: 'unavailable', registeredAgentCount: null, agentApprovalPermissionCount: null,
    humanOwnerRouteCount: null, executionState: 'not_observed', cyclesObservedCount: 0,
    agentsWithCycleCount: 0, lastCycleAt: null,
  });
  const externalActions = Object.freeze({ state: 'unknown', source: 'unavailable' });
  return Object.freeze({
    version: 'WLF-HEALTH/1.1', status: 'unavailable',
    scope: 'authenticated_preview_worker_runtime_snapshot', readOnly: true,
    executionState: 'not_observed', executionStarted: false, executionObserved: false,
    remoteDatabaseUsed: false, remoteWrites: false, worker, integrations, radarCollector,
    audit, agentGovernance, externalActions,
    checks: Object.freeze([
      freezeCheck('worker', 'not_observed', 'unavailable', 'current_authenticated_request'),
      freezeCheck('queue', 'unknown', 'unavailable', 'cloudflare_physical_queue'),
      freezeCheck('database', 'unknown', 'unavailable', 'current_worker_d1_binding'),
      freezeCheck('radar', 'unknown', 'unavailable', 'versioned_snapshot'),
      freezeCheck('model', 'unknown', 'unavailable', 'declared_configuration'),
      freezeCheck('audit', 'not_observed', 'unavailable', 'preview_worker'),
      freezeCheck('agent_governance', 'unavailable', 'static_contract', 'catalog_and_runtime_ledger'),
      freezeCheck('external_actions', 'unknown', 'unavailable', 'declared_configuration'),
    ]),
    errors: Object.freeze(['invalid_health_input']),
  });
}

/**
 * Combines static governance with read-only evidence from the current Preview Worker.
 * The endpoint never starts an agent cycle or writes to D1.
 *
 * @param {{
 *   workerRequestObserved?: boolean,
 *   integrations?: Record<string, unknown>,
 *   externalActionsEnabled?: boolean,
 *   agentGovernance?: Record<string, unknown>,
 *   radarSnapshot?: Record<string, unknown>,
 *   databaseSnapshot?: Record<string, unknown>,
 *   agentCycleLedger?: Record<string, unknown>,
 *   routineLedger?: Record<string, unknown>,
 *   routineConfig?: Record<string, unknown>,
 *   agentCycleConfig?: Record<string, unknown>
 * }} [options]
 */
export function inspectSystemHealth(options = {}) {
  if (!isRecord(options)) return unavailableResult();

  const workerRequestObserved = Object.prototype.hasOwnProperty.call(options, 'workerRequestObserved')
    ? options.workerRequestObserved : true;
  const integrationsInput = Object.prototype.hasOwnProperty.call(options, 'integrations')
    ? options.integrations : DECLARED_INTEGRATIONS;
  const externalActionsEnabled = Object.prototype.hasOwnProperty.call(options, 'externalActionsEnabled')
    ? options.externalActionsEnabled : false;
  const governance = Object.prototype.hasOwnProperty.call(options, 'agentGovernance')
    ? options.agentGovernance : inspectAgentGovernance();
  const radarSnapshot = Object.prototype.hasOwnProperty.call(options, 'radarSnapshot') ? options.radarSnapshot : null;
  const databaseSnapshot = Object.prototype.hasOwnProperty.call(options, 'databaseSnapshot') ? options.databaseSnapshot : null;
  const agentCycleLedger = Object.prototype.hasOwnProperty.call(options, 'agentCycleLedger') ? options.agentCycleLedger : null;
  const routineLedger = Object.prototype.hasOwnProperty.call(options, 'routineLedger') ? options.routineLedger : null;
  const routineConfig = Object.prototype.hasOwnProperty.call(options, 'routineConfig') ? options.routineConfig : null;
  const agentCycleConfig = Object.prototype.hasOwnProperty.call(options, 'agentCycleConfig') ? options.agentCycleConfig : null;

  const radarSnapshotValid = isRecord(radarSnapshot)
    && radarSnapshot.protocol === 'WLF-RADAR-SNAPSHOT/1'
    && radarSnapshot.source === 'https://wlfsolucoesfiscais.online/radar-status.json'
    && radarSnapshot.freshness === 'live_public_site_status_fetch'
    && ['complete', 'partial', 'failed'].includes(radarSnapshot.status)
    && typeof radarSnapshot.retrievedAt === 'string'
    && Number.isFinite(Date.parse(radarSnapshot.retrievedAt))
    && ['fresh', 'stale', 'clock_skew'].includes(radarSnapshot.collectionFreshness)
    && Number.isSafeInteger(radarSnapshot.collectionAgeMs)
    && Array.isArray(radarSnapshot.sources)
    && Number.isSafeInteger(radarSnapshot.activeSources)
    && Number.isSafeInteger(radarSnapshot.successfulSources)
    && radarSnapshot.activeSources === radarSnapshot.sources.length
    && radarSnapshot.successfulSources === radarSnapshot.sources.filter((source) => isRecord(source) && source.ok === true).length
    && radarSnapshot.successfulSources <= radarSnapshot.activeSources;
  const databaseSnapshotValid = isRecord(databaseSnapshot)
    && databaseSnapshot.state === 'connected_audited'
    && databaseSnapshot.source === 'current_worker_d1_binding'
    && databaseSnapshot.readOnly === true
    && databaseSnapshot.executionStarted === false
    && databaseSnapshot.remoteWrites === false
    && databaseSnapshot.auditValid === true
    && Number.isSafeInteger(databaseSnapshot.migrationCount)
    && databaseSnapshot.migrationCount === databaseSnapshot.requiredMigrationCount
    && Array.isArray(databaseSnapshot.missingMigrations)
    && databaseSnapshot.missingMigrations.length === 0;
  const cycleLedgerValid = isRecord(agentCycleLedger) && agentCycleLedger.valid === true
    && agentCycleLedger.state === 'VALID' && Array.isArray(agentCycleLedger.records)
    && Number.isSafeInteger(agentCycleLedger.totalRecords);
  const observedRecords = cycleLedgerValid ? agentCycleLedger.records : [];
  const cyclesObservedCount = observedRecords.length;
  const agentsWithCycleCount = new Set(observedRecords.map((record) => record?.agentId).filter((id) => typeof id === 'string')).size;
  const lastCycleAt = observedRecords.reduce((latest, record) => {
    const completedAt = Number(record?.completedAt);
    return Number.isSafeInteger(completedAt) && completedAt >= 0 ? Math.max(latest, completedAt) : latest;
  }, 0) || null;

  if (typeof workerRequestObserved !== 'boolean' || !isRecord(integrationsInput)
    || typeof externalActionsEnabled !== 'boolean' || !isRecord(governance)
    || !['valid', 'invalid', 'unavailable'].includes(governance.status)
    || typeof governance.valid !== 'boolean' || governance.valid !== (governance.status === 'valid')
    || governance.readOnly !== true || governance.executionState !== 'not_observed'
    || governance.executionStarted !== false) return unavailableResult();

  const errors = [];
  const integrationDiagnostics = {
    queue: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    database: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    radar: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    model: Object.freeze({ state: 'unknown', source: 'unavailable' }),
  };
  for (const [key, declaredState] of Object.entries(DECLARED_INTEGRATIONS)) {
    const suppliedState = key === 'database' && isRecord(databaseSnapshot)
      ? databaseSnapshot.state : (integrationsInput[key] ?? declaredState);
    const known = key === 'database'
      ? suppliedState === 'not_provisioned' || suppliedState === 'binding_present_not_verified'
        || D1_STATES.includes(suppliedState) && (suppliedState !== 'connected_audited' || databaseSnapshotValid)
      : key === 'radar'
        ? [declaredState, 'read_only_snapshot_available'].includes(suppliedState)
          && (suppliedState !== 'read_only_snapshot_available' || radarSnapshotValid)
        : suppliedState === declaredState;
    integrationDiagnostics[key] = Object.freeze({
      state: known ? suppliedState : 'unknown',
      source: !known ? 'unrecognized_declaration'
        : key === 'database' && D1_STATES.includes(suppliedState) ? 'current_worker_d1_binding'
          : key === 'database' && suppliedState === 'binding_present_not_verified' ? 'runtime_binding_presence'
            : key === 'radar' && suppliedState === 'read_only_snapshot_available' ? 'live_public_site_status_endpoint'
              : 'declared_configuration',
    });
    if (!known) errors.push('unknown_integration_state:' + key);
  }
  if (Object.keys(integrationsInput).some((key) => !Object.hasOwn(DECLARED_INTEGRATIONS, key))) errors.push('unexpected_integration_key');

  const worker = Object.freeze({
    state: workerRequestObserved ? 'responding_for_this_request' : 'not_observed',
    source: 'current_worker_request', scope: 'current_authenticated_preview_request',
  });
  const integrations = Object.freeze(integrationDiagnostics);
  const failedRadarSources = radarSnapshotValid ? radarSnapshot.sources.filter((source) => source.ok !== true) : [];
  const radarCollectorState = !radarSnapshotValid ? 'not_verified'
    : radarSnapshot.collectionFreshness === 'stale' ? 'stale'
      : radarSnapshot.collectionFreshness === 'clock_skew' ? 'clock_inconsistent'
        : radarSnapshot.status === 'failed' ? 'collection_failed'
          : radarSnapshot.status === 'partial' ? 'collection_partial'
            : 'read_only_snapshot_available';
  const radarCollector = Object.freeze({
    state: radarCollectorState,
    snapshotAvailable: radarSnapshotValid,
    source: radarSnapshotValid ? radarSnapshot.source : 'unavailable',
    freshness: radarSnapshotValid ? radarSnapshot.freshness : 'unavailable',
    retrievedAt: radarSnapshotValid ? radarSnapshot.retrievedAt : null,
    collectionFreshness: radarSnapshotValid ? radarSnapshot.collectionFreshness : 'unavailable',
    collectionAgeMs: radarSnapshotValid ? radarSnapshot.collectionAgeMs : null,
    collectionStatus: radarSnapshotValid ? radarSnapshot.status : 'unavailable',
    successfulSources: radarSnapshotValid ? radarSnapshot.successfulSources : null,
    failedSources: radarSnapshotValid ? failedRadarSources.length : null,
    activeSources: radarSnapshotValid ? radarSnapshot.activeSources : null,
    failedSourceIds: Object.freeze(failedRadarSources.map((source) => source.id)),
    uniqueItemsInIndex: radarSnapshotValid && Number.isSafeInteger(radarSnapshot.uniqueItemsInIndex) ? radarSnapshot.uniqueItemsInIndex : null,
    lastCompleteCollectionAt: radarSnapshotValid ? radarSnapshot.lastCompleteCollectionAt : null,
    nextScheduledCollectionAt: radarSnapshotValid ? radarSnapshot.nextScheduledCollectionAt : null,
    readOnly: true,
  });
  const audit = Object.freeze({
    state: databaseSnapshotValid ? 'valid' : !isRecord(databaseSnapshot) || databaseSnapshot.state === 'not_bound' ? 'not_observed' : databaseSnapshot.state === 'audit_invalid' ? 'invalid' : 'not_verified',
    source: databaseSnapshotValid ? 'current_worker_d1_binding' : isRecord(databaseSnapshot) && databaseSnapshot.state !== 'not_bound' ? 'current_worker_d1_probe' : 'unavailable',
    scope: 'preview_worker',
    remoteBinding: isRecord(databaseSnapshot) ? 'current_worker_d1_binding' : 'not_verified',
    auditRecordCount: databaseSnapshotValid ? databaseSnapshot.auditRecordCount : null,
    migrationCount: isRecord(databaseSnapshot) ? databaseSnapshot.migrationCount : null,
  });
  const agentGovernance = Object.freeze({
    status: governance.status,
    registeredAgentCount: Number.isSafeInteger(governance.registeredAgentCount) ? governance.registeredAgentCount : null,
    agentApprovalPermissionCount: Number.isSafeInteger(governance.agentApprovalPermissionCount) ? governance.agentApprovalPermissionCount : null,
    humanOwnerRouteCount: Number.isSafeInteger(governance.humanOwnerRouteCount) ? governance.humanOwnerRouteCount : null,
    executionState: cyclesObservedCount > 0 ? 'internal_cycles_observed' : 'not_observed',
    cyclesObservedCount, agentsWithCycleCount, lastCycleAt,
  });
  const externalActions = Object.freeze({
    state: externalActionsEnabled ? 'enabled_review_required' : 'disabled',
    source: 'declared_configuration',
  });

  if (!workerRequestObserved) errors.push('worker_request_not_observed');
  if (governance.status !== 'valid') errors.push('agent_governance_not_valid');
  if (isRecord(databaseSnapshot) && databaseSnapshot.state !== 'connected_audited') errors.push('preview_d1_probe_not_connected');
  if (isRecord(agentCycleLedger) && agentCycleLedger.valid !== true) errors.push('agent_cycle_ledger_not_valid');
  if (isRecord(routineLedger) && routineLedger.valid !== true) errors.push('routine_ledger_not_valid');
  if (cycleLedgerValid && observedRecords.some((record) => !['COMPLETED', 'WAITING_FOR_EVIDENCE', 'FAILED'].includes(record.status))) {
    errors.push('agent_cycle_ledger_contains_unknown_status');
  }

  const uniqueErrors = Object.freeze([...new Set(errors)].sort());
  const status = uniqueErrors.length > 0 || externalActionsEnabled ? 'degraded' : 'partial';
  const checks = Object.freeze([
    freezeCheck('worker', worker.state, worker.source, worker.scope),
    freezeCheck('queue', integrations.queue.state, integrations.queue.source, 'cloudflare_physical_queue'),
    freezeCheck('database', integrations.database.state, integrations.database.source, 'current_worker_d1_binding'),
    freezeCheck('radar', integrations.radar.state, integrations.radar.source, integrations.radar.source === 'versioned_radar_snapshot' ? 'versioned_snapshot' : 'declared_configuration'),
    freezeCheck('model', integrations.model.state, integrations.model.source, 'declared_configuration'),
    freezeCheck('audit', audit.state, audit.source, audit.scope),
    freezeCheck('agent_governance', agentGovernance.status, 'static_contract', 'catalog_and_runtime_ledger'),
    freezeCheck('agent_cycles', agentGovernance.executionState, cycleLedgerValid ? 'd1_agent_cycle_ledger' : 'unavailable', 'preview_runtime'),
    freezeCheck('routines', isRecord(routineLedger) && routineLedger.valid === true ? 'observed' : 'not_observed', 'd1_routine_ledger', 'preview_runtime'),
    freezeCheck('external_actions', externalActions.state, externalActions.source, 'declared_configuration'),
  ]);

  return Object.freeze({
    version: 'WLF-HEALTH/1.1', status,
    scope: 'authenticated_preview_worker_runtime_snapshot',
    readOnly: true,
    executionState: agentGovernance.executionState,
    executionStarted: false,
    executionObserved: cyclesObservedCount > 0,
    remoteDatabaseUsed: isRecord(databaseSnapshot) && databaseSnapshot.source === 'current_worker_d1_binding' && databaseSnapshot.state !== 'not_bound',
    remoteWrites: false,
    worker, integrations, radarCollector, audit, agentGovernance, externalActions, checks,
    agentCycles: Object.freeze({
      configuration: isRecord(agentCycleConfig) ? agentCycleConfig : null,
      ledgerState: cycleLedgerValid ? 'valid' : 'not_observed',
      recordsObserved: cyclesObservedCount,
      agentsWithCycle: agentsWithCycleCount,
      lastCycleAt,
    }),
    routines: Object.freeze({
      ledgerState: isRecord(routineLedger) && routineLedger.valid === true ? 'valid' : 'not_observed',
      recordsObserved: isRecord(routineLedger) && Number.isSafeInteger(routineLedger.totalRecords) ? routineLedger.totalRecords : 0,
      configuration: isRecord(routineConfig) ? routineConfig : null,
    }),
    errors: uniqueErrors,
  });
}
