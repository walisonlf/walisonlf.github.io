import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { runSyntheticRadarDemo } from '../wlf-ai-os/synthetic-radar-demo.mjs';

const runDemo = (options: any = {}) => runSyntheticRadarDemo(options) as Promise<any>;

test('synthetic Radar demo is disabled by default and fails closed without crypto', async () => {
  assert.equal((await runDemo({ cryptoApi: webcrypto })).reason, 'demo_kill_switch_disabled');
  assert.equal((await runDemo({ enabled: true, cryptoApi: {} })).reason, 'cryptographic_hash_unavailable');
});

test('synthetic Radar demo uses one fixed R0 allowlisted fixture and no real agent activation', async () => {
  const result = await runDemo({ enabled: true, cryptoApi: webcrypto });
  assert.equal(result.status, 'SIMULATED');
  assert.equal(result.synthetic, true);
  assert.equal(result.agent.id, 'radar');
  assert.equal(result.agent.mode, 'simulation_only');
  assert.equal(result.agent.activated, false);
  assert.equal(result.agent.realAgentExecution, false);
  assert.deepEqual(result.mapping, {
    agentId: 'radar',
    action: 'classify_public_item',
    tool: 'classify_cached_public_item',
    resource: 'cached_public_items',
    operation: 'read',
    risk: 'R0',
  });
  assert.equal(result.risk, 'R0');
  assert.equal(result.input.demoId, 'WLF-DEMO-RADAR-001');
  assert.ok(result.input.labels.includes('SINTÉTICO'));
  assert.equal(result.result.classification, 'INFORMATIVO_DEMONSTRATIVO');
  assert.match(result.payloadHash, /^[a-f0-9]{64}$/);
  assert.equal(result.controls.executionStarted, false);
  assert.equal(result.controls.sideEffects, false);
  assert.equal(result.controls.persisted, false);
  assert.equal(result.controls.remoteD1Used, false);
  assert.equal(result.controls.queueUsed, false);
  assert.equal(result.controls.modelCalls, 0);
  assert.equal(result.controls.externalRequests, 0);
  assert.equal(result.controls.paidSpendUsd, 0);
  assert.equal(result.controls.externalActions, false);
});

test('synthetic Radar demo is deterministic and safe under concurrent requests and replay', async () => {
  const results = await Promise.all(Array.from({ length: 32 }, () =>
    runDemo({ enabled: true, cryptoApi: webcrypto })));
  assert.ok(results.every((result) => result.status === 'SIMULATED'));
  assert.equal(new Set(results.map((result) => result.payloadHash)).size, 1);
  assert.equal(new Set(results.map((result) => result.input.demoId)).size, 1);
  assert.ok(results.every((result) => result.controls.replaySafe === true));
  assert.ok(results.every((result) => result.controls.persisted === false));
});

test('synthetic Radar demo output is bounded to one fixture and declares a hard response ceiling', async () => {
  const result = await runDemo({ enabled: true, cryptoApi: webcrypto });
  assert.equal(result.controls.maxItemsPerRequest, 1);
  assert.equal(result.controls.maxInputBytes, 0);
  assert.equal(result.controls.maxOutputBytes, 4096);
  assert.ok(Buffer.byteLength(JSON.stringify(result)) <= 4096);
});

test('synthetic Radar demo kill switch overrides the same valid request', async () => {
  const result = await runDemo({ enabled: false, cryptoApi: webcrypto });
  assert.deepEqual(result, {
    status: 'unavailable',
    allowed: false,
    reason: 'demo_kill_switch_disabled',
    synthetic: true,
    executionStarted: false,
    sideEffects: false,
  });
});
