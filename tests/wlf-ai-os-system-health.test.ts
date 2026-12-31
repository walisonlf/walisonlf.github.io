import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectAgentGovernance } from '../wlf-ai-os/agent-diagnostics.mjs';
import { inspectSystemHealth } from '../wlf-ai-os/system-health.mjs';
import { buildRadarSnapshot } from '../wlf-ai-os/radar-snapshot.mjs';
import RADAR_STATUS from '../src/data/radar-status.json' with { type: 'json' };

// Fixture determinística de coleta completa: o snapshot real pode estar
// parcial (fonte fora do ar) e isso não pode quebrar teste nem deploy.
const RADAR_STATUS_COMPLETO = {
  ...RADAR_STATUS,
  statusExecucao: 'completa',
  fontesOk: RADAR_STATUS.fontesAtivas,
  fontesFalhas: [],
  fontes: RADAR_STATUS.fontes.map((fonte) => ({ ...fonte, ok: true, erro: null })),
};

const databaseSnapshot = {
  state: 'connected_audited', source: 'current_worker_d1_binding', readOnly: true,
  executionStarted: false, remoteWrites: false, auditValid: true,
  migrationCount: 23, requiredMigrationCount: 23, missingMigrations: [],
  auditRecordCount: 12,
};
const cycleRecords = Array.from({ length: 9 }, (_, index) => ({
  agentId: ['central','fiscal','radar','sales','service','marketing','product','finance','audit'][index],
  status: index === 1 ? 'WAITING_FOR_EVIDENCE' : 'COMPLETED',
  completedAt: 1_798_000_000_000 + index,
}));
const cycleLedger = { state: 'VALID', valid: true, totalRecords: 9, records: cycleRecords };

test('system health: defaults remain honest when only static declarations are available', () => {
  const health = inspectSystemHealth();
  assert.equal(health.status, 'partial');
  assert.equal(health.readOnly, true);
  assert.equal(health.executionStarted, false);
  assert.equal(health.executionObserved, false);
  assert.equal(health.remoteDatabaseUsed, false);
  assert.equal(health.remoteWrites, false);
  assert.equal(health.worker.state, 'responding_for_this_request');
  assert.equal(health.worker.scope, 'current_authenticated_preview_request');
  assert.equal(health.integrations.queue.state, 'not_connected');
  assert.equal(health.integrations.queue.source, 'declared_configuration');
  assert.equal(health.integrations.database.state, 'not_provisioned');
  assert.equal(health.integrations.database.source, 'declared_configuration');
  assert.equal(health.integrations.radar.state, 'read_only_not_connected');
  assert.equal(health.integrations.model.state, 'not_enabled');
  assert.equal(health.audit.state, 'not_observed');
  assert.equal(health.audit.scope, 'preview_worker');
  assert.equal(health.agentGovernance.status, 'valid');
  assert.equal(health.agentGovernance.executionState, 'not_observed');
  assert.equal(health.agentGovernance.registeredAgentCount, 9);
  assert.equal(health.checks.length, 10);
  assert.deepEqual(health.errors, []);
});

test('system health: combines verified D1 audit and persisted agent-cycle evidence without claiming a live execution', () => {
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'connected_audited', radar: 'read_only_snapshot_available', model: 'not_enabled' },
    databaseSnapshot,
    agentCycleLedger: cycleLedger,
    agentCycleConfig: { enabled: true, killSwitch: 'OFF', activationScope: 'deterministic_internal_cycles_only' },
    routineLedger: { valid: true, totalRecords: 2 },
    radarSnapshot: (() => { const now = new Date(Date.parse(RADAR_STATUS_COMPLETO.ultimaTentativa) + 60_000); return buildRadarSnapshot(RADAR_STATUS_COMPLETO, { now, retrievedAt: new Date(now.getTime() + 1_000).toISOString() }); })(),
  });
  assert.equal(health.integrations.database.state, 'connected_audited');
  assert.equal(health.integrations.database.source, 'current_worker_d1_binding');
  assert.equal(health.audit.state, 'valid');
  assert.equal(health.audit.source, 'current_worker_d1_binding');
  assert.equal(health.audit.scope, 'preview_worker');
  assert.equal(health.audit.auditRecordCount, 12);
  assert.equal(health.remoteDatabaseUsed, true);
  assert.equal(health.remoteWrites, false);
  assert.equal(health.executionStarted, false);
  assert.equal(health.executionObserved, true);
  assert.equal(health.executionState, 'internal_cycles_observed');
  assert.equal(health.agentGovernance.executionState, 'internal_cycles_observed');
  assert.equal(health.agentGovernance.cyclesObservedCount, 9);
  assert.equal(health.agentGovernance.agentsWithCycleCount, 9);
  assert.equal(health.agentCycles.ledgerState, 'valid');
  assert.equal(health.agentCycles.recordsObserved, 9);
  assert.equal(health.routines.ledgerState, 'valid');
  assert.equal(health.routines.recordsObserved, 2);
  assert.equal(health.checks.find((check) => check.id === 'database')?.scope, 'current_worker_d1_binding');
  assert.equal(health.checks.find((check) => check.id === 'agent_cycles')?.state, 'internal_cycles_observed');
});

test('system health: failed or incomplete D1 probes are not promoted to connected', () => {
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'migrations_incomplete', radar: 'read_only_not_connected', model: 'not_enabled' },
    databaseSnapshot: { ...databaseSnapshot, state: 'migrations_incomplete', auditValid: false, migrationCount: 22, missingMigrations: ['0023_wlf_ai_os_model_usage_budget.sql'] },
  });
  assert.equal(health.status, 'degraded');
  assert.equal(health.integrations.database.state, 'migrations_incomplete');
  assert.equal(health.audit.state, 'not_verified');
  assert.ok(health.errors.includes('preview_d1_probe_not_connected'));
  assert.equal(health.remoteDatabaseUsed, true);
  assert.equal(health.remoteWrites, false);
});

test('system health: does not claim execution when no valid agent ledger is supplied', () => {
  const health = inspectSystemHealth({ agentCycleLedger: { state: 'UNAVAILABLE', valid: false, records: [] } });
  assert.equal(health.executionObserved, false);
  assert.equal(health.executionState, 'not_observed');
  assert.equal(health.agentGovernance.cyclesObservedCount, 0);
});

test('system health: never calls an unobserved process healthy or running', () => {
  const health = inspectSystemHealth({ workerRequestObserved: false });
  assert.equal(health.status, 'degraded');
  assert.equal(health.worker.state, 'not_observed');
  assert.equal(health.audit.state, 'not_observed');
  assert.equal(health.agentGovernance.executionState, 'not_observed');
  assert.equal(health.executionStarted, false);
  assert.ok(!JSON.stringify(health).includes('"state":"healthy"'));
  assert.ok(!JSON.stringify(health).includes('"state":"running"'));
});

test('system health: propagates invalid static governance as degraded without promoting execution', () => {
  const governance = { ...inspectAgentGovernance(), status: 'invalid', valid: false };
  const health = inspectSystemHealth({ agentGovernance: governance });
  assert.equal(health.status, 'degraded');
  assert.equal(health.agentGovernance.status, 'invalid');
  assert.equal(health.worker.state, 'responding_for_this_request');
  assert.equal(health.agentGovernance.executionState, 'not_observed');
  assert.equal(health.executionStarted, false);
});

test('system health: rejects malformed overrides and unknown integration states fail closed', () => {
  const malformed = inspectSystemHealth(null as unknown as object);
  assert.equal(malformed.status, 'unavailable');
  assert.equal(malformed.readOnly, true);
  assert.equal(malformed.executionStarted, false);
  assert.ok(malformed.errors.includes('invalid_health_input'));
  const unknown = inspectSystemHealth({ integrations: { queue: 'available' } });
  assert.equal(unknown.status, 'degraded');
  assert.equal(unknown.integrations.queue.state, 'unknown');
  assert.ok(unknown.errors.includes('unknown_integration_state:queue'));
});

test('system health: does not mutate supplied declarations and returns frozen snapshots', () => {
  const integrations = { queue: 'not_connected', database: 'not_provisioned', radar: 'read_only_not_connected', model: 'not_enabled' };
  const original = structuredClone(integrations);
  const health = inspectSystemHealth({ integrations });
  assert.deepEqual(integrations, original);
  assert.equal(Object.isFrozen(health), true);
  assert.equal(Object.isFrozen(health.integrations), true);
  assert.equal(Object.isFrozen(health.checks), true);
  assert.equal(Object.isFrozen(health.errors), true);
});

test('system health: recognizes binding presence without promoting it to an audited connection', () => {
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'binding_present_not_verified', radar: 'read_only_not_connected', model: 'not_enabled' },
  });
  assert.equal(health.integrations.database.state, 'binding_present_not_verified');
  assert.equal(health.integrations.database.source, 'runtime_binding_presence');
  assert.equal(health.remoteDatabaseUsed, false);
  assert.equal(health.audit.state, 'not_observed');
});

test('system health: distinguishes the versioned real Radar collector snapshot from agent activation', () => {
  const radarNow = new Date(Date.parse(RADAR_STATUS_COMPLETO.ultimaTentativa) + 60_000);
  const radarSnapshot = buildRadarSnapshot(RADAR_STATUS_COMPLETO, { now: radarNow, retrievedAt: new Date(radarNow.getTime() + 1_000).toISOString() });
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'not_provisioned', radar: 'read_only_snapshot_available', model: 'not_enabled' },
    radarSnapshot,
  });
  assert.equal(health.integrations.radar.state, 'read_only_snapshot_available');
  assert.equal(health.integrations.radar.source, 'live_public_site_status_endpoint');
  assert.equal(health.radarCollector.state, 'read_only_snapshot_available');
  assert.equal(health.radarCollector.readOnly, true);
  assert.equal(health.radarCollector.activeSources, radarSnapshot.activeSources);
  assert.equal(health.radarCollector.successfulSources, radarSnapshot.successfulSources);
  assert.equal(health.radarCollector.uniqueItemsInIndex, radarSnapshot.uniqueItemsInIndex);
});

test('system health: refuses to promote an invalid Radar snapshot', () => {
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'not_provisioned', radar: 'read_only_snapshot_available', model: 'not_enabled' },
    radarSnapshot: { protocol: 'WLF-RADAR-SNAPSHOT/1', source: 'untrusted', freshness: 'live', activeSources: 9, successfulSources: 9, sources: [] },
  });
  assert.equal(health.integrations.radar.state, 'unknown');
  assert.equal(health.radarCollector.state, 'not_verified');
  assert.ok(health.errors.includes('unknown_integration_state:radar'));
});
