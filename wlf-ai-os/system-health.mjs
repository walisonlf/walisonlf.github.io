import { inspectAgentGovernance } from './agent-diagnostics.mjs';

const DECLARED_INTEGRATIONS = Object.freeze({
  queue: 'not_connected',
  database: 'not_provisioned',
  radar: 'read_only_not_connected',
  model: 'not_enabled',
});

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
    state: 'not_verified', source: 'unavailable', freshness: 'unavailable',
    successfulSources: null, activeSources: null, uniqueItemsInIndex: null,
    lastCompleteCollectionAt: null, nextScheduledCollectionAt: null, readOnly: true,
  });
  const worker = Object.freeze({
    state: 'not_observed',
    source: 'unavailable',
    scope: 'current_authenticated_request',
  });
  const audit = Object.freeze({
    state: 'not_observed',
    source: 'local_d1_smoke_only',
    scope: 'production_worker',
    remoteBinding: 'not_configured',
  });
  const agentGovernance = Object.freeze({
    status: 'unavailable',
    registeredAgentCount: null,
    agentApprovalPermissionCount: null,
    humanOwnerRouteCount: null,
    executionState: 'not_observed',
  });
  const externalActions = Object.freeze({ state: 'unknown', source: 'unavailable' });
  return Object.freeze({
    version: 'WLF-HEALTH/1.0',
    status: 'unavailable',
    scope: 'authenticated_request_versioned_snapshot_and_declared_configuration',
    readOnly: true,
    executionState: 'not_observed',
    executionStarted: false,
    remoteDatabaseUsed: false,
    worker,
    integrations,
    radarCollector,
    audit,
    agentGovernance,
    externalActions,
    checks: Object.freeze([
      freezeCheck('worker', 'not_observed', 'unavailable', 'current_authenticated_request'),
      freezeCheck('queue', 'unknown', 'unavailable', 'declared_configuration'),
      freezeCheck('database', 'unknown', 'unavailable', 'declared_configuration'),
      freezeCheck('radar', 'unknown', 'unavailable', 'declared_configuration'),
      freezeCheck('model', 'unknown', 'unavailable', 'declared_configuration'),
      freezeCheck('audit', 'not_observed', 'local_d1_smoke_only', 'production_worker'),
      freezeCheck('agent_governance', 'unavailable', 'static_contract', 'catalog_only'),
      freezeCheck('external_actions', 'unknown', 'unavailable', 'declared_configuration'),
    ]),
    errors: Object.freeze(['invalid_health_input']),
  });
}

/**
 * Builds a read-only snapshot that separates the current authenticated
 * request, static integration declarations and runtime states not observed.
 *
 * @param {{
 *   workerRequestObserved?: boolean,
 *   integrations?: Record<string, unknown>,
 *   externalActionsEnabled?: boolean,
 *   agentGovernance?: Record<string, unknown>,
 *   radarSnapshot?: Record<string, unknown>
 * }} [options]
 */
export function inspectSystemHealth(options = {}) {
  if (!isRecord(options)) return unavailableResult();

  const workerRequestObserved = Object.prototype.hasOwnProperty.call(options, 'workerRequestObserved')
    ? options.workerRequestObserved
    : true;
  const integrationsInput = Object.prototype.hasOwnProperty.call(options, 'integrations')
    ? options.integrations
    : DECLARED_INTEGRATIONS;
  const externalActionsEnabled = Object.prototype.hasOwnProperty.call(options, 'externalActionsEnabled')
    ? options.externalActionsEnabled
    : false;
  const governance = Object.prototype.hasOwnProperty.call(options, 'agentGovernance')
    ? options.agentGovernance
    : inspectAgentGovernance();
  const radarSnapshot = Object.prototype.hasOwnProperty.call(options, 'radarSnapshot')
    ? options.radarSnapshot
    : null;
  const radarSnapshotValid = isRecord(radarSnapshot)
    && radarSnapshot.protocol === 'WLF-RADAR-SNAPSHOT/1'
    && radarSnapshot.source === 'src/data/radar-status.json'
    && radarSnapshot.freshness === 'last_committed_collection_not_live_probe'
    && Array.isArray(radarSnapshot.sources)
    && Number.isSafeInteger(radarSnapshot.activeSources)
    && Number.isSafeInteger(radarSnapshot.successfulSources)
    && radarSnapshot.activeSources === radarSnapshot.sources.length
    && radarSnapshot.successfulSources === radarSnapshot.sources.filter((source) => isRecord(source) && source.ok === true).length
    && radarSnapshot.successfulSources <= radarSnapshot.activeSources;

  if (typeof workerRequestObserved !== 'boolean'
    || !isRecord(integrationsInput)
    || typeof externalActionsEnabled !== 'boolean'
    || !isRecord(governance)
    || !['valid', 'invalid', 'unavailable'].includes(governance.status)
    || typeof governance.valid !== 'boolean'
    || governance.valid !== (governance.status === 'valid')
    || governance.readOnly !== true
    || governance.executionState !== 'not_observed'
    || governance.executionStarted !== false) {
    return unavailableResult();
  }

  const errors = [];
  /** @type {Record<'queue' | 'database' | 'radar' | 'model', Readonly<{state: string, source: string}>>} */
  const integrationDiagnostics = {
    queue: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    database: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    radar: Object.freeze({ state: 'unknown', source: 'unavailable' }),
    model: Object.freeze({ state: 'unknown', source: 'unavailable' }),
  };
  for (const [key, declaredState] of Object.entries(DECLARED_INTEGRATIONS)) {
    const suppliedState = integrationsInput[key] ?? declaredState;
    const known = key === 'database'
      ? [declaredState, 'binding_present_not_verified'].includes(suppliedState)
      : key === 'radar'
        ? [declaredState, 'read_only_snapshot_available'].includes(suppliedState) && (suppliedState !== 'read_only_snapshot_available' || radarSnapshotValid)
        : suppliedState === declaredState;
    integrationDiagnostics[key] = Object.freeze({
      state: known ? suppliedState : 'unknown',
      source: !known ? 'unrecognized_declaration'
        : key === 'radar' && suppliedState === 'read_only_snapshot_available' ? 'versioned_radar_snapshot'
          : suppliedState === 'binding_present_not_verified' ? 'runtime_binding_presence'
            : 'declared_configuration',
    });
    if (!known) errors.push('unknown_integration_state:' + key);
  }

  if (Object.keys(integrationsInput).some((key) => !Object.hasOwn(DECLARED_INTEGRATIONS, key))) {
    errors.push('unexpected_integration_key');
  }

  const worker = Object.freeze({
    state: workerRequestObserved ? 'responding_for_this_request' : 'not_observed',
    source: 'current_worker_request',
    scope: 'current_authenticated_request',
  });
  const integrations = Object.freeze(integrationDiagnostics);
  const radarCollector = Object.freeze({
    state: radarSnapshotValid ? 'read_only_snapshot_available' : 'not_verified',
    source: radarSnapshotValid ? radarSnapshot.source : 'unavailable',
    freshness: radarSnapshotValid ? radarSnapshot.freshness : 'unavailable',
    successfulSources: radarSnapshotValid ? radarSnapshot.successfulSources : null,
    activeSources: radarSnapshotValid ? radarSnapshot.activeSources : null,
    uniqueItemsInIndex: radarSnapshotValid && Number.isSafeInteger(radarSnapshot.uniqueItemsInIndex) ? radarSnapshot.uniqueItemsInIndex : null,
    lastCompleteCollectionAt: radarSnapshotValid ? radarSnapshot.lastCompleteCollectionAt : null,
    nextScheduledCollectionAt: radarSnapshotValid ? radarSnapshot.nextScheduledCollectionAt : null,
    readOnly: true,
  });
  const audit = Object.freeze({
    state: 'not_observed',
    source: 'local_d1_smoke_only',
    scope: 'production_worker',
    remoteBinding: 'not_configured',
  });
  const agentGovernance = Object.freeze({
    status: governance.status,
    registeredAgentCount: Number.isSafeInteger(governance.registeredAgentCount)
      ? governance.registeredAgentCount
      : null,
    agentApprovalPermissionCount: Number.isSafeInteger(governance.agentApprovalPermissionCount)
      ? governance.agentApprovalPermissionCount
      : null,
    humanOwnerRouteCount: Number.isSafeInteger(governance.humanOwnerRouteCount)
      ? governance.humanOwnerRouteCount
      : null,
    executionState: 'not_observed',
  });
  const externalActions = Object.freeze({
    state: externalActionsEnabled ? 'enabled_review_required' : 'disabled',
    source: 'declared_configuration',
  });

  if (!workerRequestObserved) errors.push('worker_request_not_observed');
  if (governance.status !== 'valid') errors.push('agent_governance_not_valid');

  const uniqueErrors = Object.freeze([...new Set(errors)].sort());
  const status = uniqueErrors.length > 0 || externalActionsEnabled ? 'degraded' : 'partial';
  const checks = Object.freeze([
    freezeCheck('worker', worker.state, worker.source, worker.scope),
    freezeCheck('queue', integrations.queue.state, integrations.queue.source, 'declared_configuration'),
    freezeCheck('database', integrations.database.state, integrations.database.source, 'declared_configuration'),
    freezeCheck('radar', integrations.radar.state, integrations.radar.source, integrations.radar.source === 'versioned_radar_snapshot' ? 'versioned_snapshot' : 'declared_configuration'),
    freezeCheck('model', integrations.model.state, integrations.model.source, 'declared_configuration'),
    freezeCheck('audit', audit.state, audit.source, audit.scope),
    freezeCheck('agent_governance', agentGovernance.status, 'static_contract', 'catalog_only'),
    freezeCheck('external_actions', externalActions.state, externalActions.source, 'declared_configuration'),
  ]);

  return Object.freeze({
    version: 'WLF-HEALTH/1.0',
    status,
    scope: 'authenticated_request_and_declared_configuration',
    readOnly: true,
    executionState: 'not_observed',
    executionStarted: false,
    remoteDatabaseUsed: false,
    worker,
    integrations,
    radarCollector,
    audit,
    agentGovernance,
    externalActions,
    checks,
    errors: uniqueErrors,
  });
}
