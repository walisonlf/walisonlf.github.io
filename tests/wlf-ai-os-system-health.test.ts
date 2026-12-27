import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectAgentGovernance } from '../wlf-ai-os/agent-diagnostics.mjs';
import { inspectSystemHealth } from '../wlf-ai-os/system-health.mjs';
import { inspectRadarSnapshot } from '../wlf-ai-os/radar-snapshot.mjs';

test('system health: separates this authenticated response from declarations and unobserved runtime state', () => {
  const health = inspectSystemHealth();

  assert.equal(health.status, 'partial');
  assert.equal(health.readOnly, true);
  assert.equal(health.executionStarted, false);
  assert.equal(health.remoteDatabaseUsed, false);
  assert.equal(health.worker.state, 'responding_for_this_request');
  assert.equal(health.worker.scope, 'current_authenticated_request');
  assert.equal(health.integrations.queue.state, 'not_connected');
  assert.equal(health.integrations.queue.source, 'declared_configuration');
  assert.equal(health.integrations.database.state, 'not_provisioned');
  assert.equal(health.integrations.database.source, 'declared_configuration');
  assert.equal(health.integrations.radar.state, 'read_only_not_connected');
  assert.equal(health.integrations.model.state, 'not_enabled');
  assert.equal(health.audit.state, 'not_observed');
  assert.equal(health.audit.source, 'local_d1_smoke_only');
  assert.equal(health.agentGovernance.status, 'valid');
  assert.equal(health.agentGovernance.executionState, 'not_observed');
  assert.equal(health.agentGovernance.registeredAgentCount, 9);
  assert.equal(health.externalActions.state, 'disabled');
  assert.equal(health.checks.length, 8);
  assert.deepEqual(health.errors, []);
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

  const unknown = inspectSystemHealth({
    integrations: { queue: 'available' },
  });
  assert.equal(unknown.status, 'degraded');
  assert.equal(unknown.integrations.queue.state, 'unknown');
  assert.ok(unknown.errors.includes('unknown_integration_state:queue'));
});

test('system health: does not mutate supplied declarations and returns frozen snapshots', () => {
  const integrations = {
    queue: 'not_connected',
    database: 'not_provisioned',
    radar: 'read_only_not_connected',
    model: 'not_enabled',
  };
  const original = structuredClone(integrations);
  const health = inspectSystemHealth({ integrations });

  assert.deepEqual(integrations, original);
  assert.equal(Object.isFrozen(health), true);
  assert.equal(Object.isFrozen(health.integrations), true);
  assert.equal(Object.isFrozen(health.checks), true);
  assert.equal(Object.isFrozen(health.errors), true);
});


test('system health: reports a configured D1 binding as present but not connected', () => {
  const health = inspectSystemHealth({
    integrations: {
      queue: 'not_connected',
      database: 'binding_present_not_verified',
      radar: 'read_only_not_connected',
      model: 'not_enabled',
    },
  });
  assert.equal(health.integrations.database.state, 'binding_present_not_verified');
  assert.equal(health.integrations.database.source, 'runtime_binding_presence');
  assert.equal(health.remoteDatabaseUsed, false);
  assert.equal(health.executionStarted, false);
});


test('system health: distinguishes the versioned real Radar collector snapshot from agent activation', () => {
  const radarSnapshot = inspectRadarSnapshot();
  const health = inspectSystemHealth({
    integrations: { queue: 'not_connected', database: 'not_provisioned', radar: 'read_only_snapshot_available', model: 'not_enabled' },
    radarSnapshot,
  });
  assert.equal(health.integrations.radar.state, 'read_only_snapshot_available');
  assert.equal(health.integrations.radar.source, 'versioned_radar_snapshot');
  const radarCheck = health.checks.find((check) => check.id === 'radar');
  assert.ok(radarCheck);
  assert.equal(radarCheck.scope, 'versioned_snapshot');
  assert.equal(health.radarCollector.state, 'read_only_snapshot_available');
  assert.equal(health.radarCollector.readOnly, true);
  assert.equal(health.radarCollector.activeSources, radarSnapshot.activeSources);
  assert.equal(health.radarCollector.successfulSources, radarSnapshot.successfulSources);
  assert.equal(health.radarCollector.uniqueItemsInIndex, radarSnapshot.uniqueItemsInIndex);
  assert.equal(health.executionStarted, false);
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
