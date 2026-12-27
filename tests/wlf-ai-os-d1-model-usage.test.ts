// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCloudflareAiBudgetStore,
  inspectCloudflareAiUsage,
  recordCloudflareAiSuccess,
  reserveCloudflareAiNeurons,
} from '../wlf-ai-os/d1-model-usage.mjs';

function database({ row = null, changes = 1, reserveRow = { reserved_neurons: 20 } } = {}) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values });
          return {
            first: async () => sql.startsWith('INSERT') ? reserveRow : row,
            run: async () => ({ success: true, meta: { changes } }),
          };
        },
      };
    },
  };
}

test('daily reservation is atomic, bounded and UTC-day scoped', async () => {
  const db = database({ reserveRow: { reserved_neurons: 120 } });
  assert.equal(await reserveCloudflareAiNeurons(db, 20, Date.parse('2026-12-27T23:59:00Z')), true);
  assert.match(db.calls[0].sql, /ON CONFLICT\(utc_day\) DO UPDATE/);
  assert.match(db.calls[0].sql, /RETURNING reserved_neurons/);
  assert.equal(db.calls[0].values[0], '2026-12-27');
  assert.equal(db.calls[0].values[1], 20);
  assert.equal(db.calls[0].values[3], 8000);
  assert.equal(await reserveCloudflareAiNeurons(db, 8001), false);
  assert.equal(await reserveCloudflareAiNeurons(null, 1), false);
});

test('successful inference records only agent/model metadata and no prompt or response', async () => {
  const db = database();
  assert.equal(await recordCloudflareAiSuccess(db, {
    at: Date.parse('2026-12-27T12:00:00Z'),
    providerId: 'cloudflare-workers-ai',
    modelId: '@cf/google/gemma-4-26b-a4b-it',
    agentId: 'fiscal',
  }), true);
  const call = db.calls[0];
  assert.match(call.sql, /successful_calls = successful_calls \+ 1/);
  assert.deepEqual(call.values.slice(0, 3), ['fiscal', 'cloudflare-workers-ai', '@cf/google/gemma-4-26b-a4b-it']);
  assert.equal(JSON.stringify(call).includes('prompt'), false);
  assert.equal(JSON.stringify(call).includes('response'), false);
});

test('unknown agents and unsuccessful D1 updates cannot produce model evidence', async () => {
  const db = database({ changes: 0 });
  assert.equal(await recordCloudflareAiSuccess(db, {
    at: 1_798_000_000_000, providerId: 'cloudflare-workers-ai',
    modelId: '@cf/google/gemma-4-26b-a4b-it', agentId: 'unregistered',
  }), false);
  assert.equal(db.calls.length, 0);
  assert.equal(await recordCloudflareAiSuccess(db, {
    at: 1_798_000_000_000, providerId: 'cloudflare-workers-ai',
    modelId: '@cf/google/gemma-4-26b-a4b-it', agentId: 'fiscal',
  }), false);
});

test('usage snapshot distinguishes no inference, validated inference and unavailable storage', async () => {
  const empty = await inspectCloudflareAiUsage(database());
  assert.equal(empty.state, 'available_no_inference');
  assert.equal(empty.successfulCalls, 0);
  const observed = await inspectCloudflareAiUsage(database({ row: {
    reserved_neurons: 300, successful_calls: 2, last_agent_id: 'fiscal',
    last_provider_id: 'cloudflare-workers-ai', last_model_id: '@cf/google/gemma-4-26b-a4b-it',
    last_success_at_ms: 1_798_000_000_000,
  } }));
  assert.equal(observed.state, 'valid');
  assert.equal(observed.successfulCalls, 2);
  assert.equal(observed.lastAgentId, 'fiscal');
  assert.equal((await inspectCloudflareAiUsage(null)).state, 'unavailable');
});


test('Model Router budgetStore reserves only zero-cost Cloudflare calls with a conservative Neurons estimate', async () => {
  const db = database({ reserveRow: { reserved_neurons: 100 } });
  const store = createCloudflareAiBudgetStore(db, () => Date.parse('2026-12-27T12:00:00Z'));
  const allowed = await store.reserve({
    providerId: 'cloudflare-workers-ai',
    estimatedInputTokens: 10,
    requestedOutputTokens: 256,
    maxCostMicros: 0,
  });
  assert.equal(allowed.allowed, true);
  assert.ok(allowed.reservedNeurons > 0);
  assert.equal(allowed.costMicros, 0);
  assert.equal(db.calls[0].values[0], '2026-12-27');

  const rejected = await store.reserve({
    providerId: 'groq',
    estimatedInputTokens: 10,
    requestedOutputTokens: 256,
    maxCostMicros: 0,
  });
  assert.equal(rejected.allowed, false);
  const paid = await store.reserve({
    providerId: 'cloudflare-workers-ai',
    estimatedInputTokens: 10,
    requestedOutputTokens: 256,
    maxCostMicros: 1,
  });
  assert.equal(paid.allowed, false);
});
