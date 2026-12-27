// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { createModelRouter } from '../wlf-ai-os/model-router.mjs';
import { createCloudflareWorkersAiAdapter } from '../wlf-ai-os/cloudflare-workers-ai-adapter.mjs';
import { createCloudflareAiBudgetStore, recordCloudflareAiSuccess } from '../wlf-ai-os/d1-model-usage.mjs';
import { normalizeModelProviderRequest } from '../wlf-ai-os/model-provider-contract.mjs';

const request = normalizeModelProviderRequest({
  protocol: 'WLF-MODEL/1.0',
  requestId: 'diagnostic.router-001',
  messages: [
    { role: 'system', content: 'Agente fiscal em teste sintético.' },
    { role: 'user', content: 'Explique evidência, hipótese e execução.' },
  ],
  parameters: { maxOutputTokens: 256, temperature: 0.2, responseFormat: 'text' },
});

function makeDatabase() {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        bind(...values) {
          calls.push({ sql, values });
          return {
            first: async () => ({ reserved_neurons: 80 }),
            run: async () => ({ success: true, meta: { changes: 1 } }),
          };
        },
      };
    },
  };
}

function makeRouter({ ai, budgetStore, enabled = true, recordSuccess } = {}) {
  const adapter = createCloudflareWorkersAiAdapter({
    ai,
    agentId: 'fiscal',
    enabled,
    routerEnabled: true,
    providerAuthorized: true,
    killSwitch: 'OFF',
    freePlanConfirmed: true,
    recordSuccess: recordSuccess || (async () => true),
  });
  return createModelRouter({
    policy: {
      enabled,
      authorizedProviderIds: ['cloudflare-workers-ai'],
      minQualityScore: 70,
      minReliabilityScore: 90,
      maxInputTokens: 8192,
      maxOutputTokens: 256,
      maxDailyTokens: 10000,
    },
    providers: [{
      providerId: adapter.providerId,
      modelId: adapter.modelId,
      adapter,
      authorized: true,
      enabled: true,
      freeTierVerified: true,
      costMicrosPer1kTokens: 0,
      remainingDailyTokens: 10000,
      maxInputTokens: 8192,
      maxOutputTokens: 256,
      qualityScore: 85,
      reliabilityScore: 95,
      capabilities: ['text', 'reasoning'],
    }],
    budgetStore,
  });
}

test('real Workers AI adapter is invoked only through the universal Model Router and its D1 budgetStore', async () => {
  let calls = 0;
  const db = makeDatabase();
  const router = makeRouter({
    ai: { run: async () => { calls++; return { response: 'Raciocínio sintético real.', usage: { prompt_tokens: 20, completion_tokens: 10 } }; } },
    budgetStore: createCloudflareAiBudgetStore(db, () => Date.parse('2026-12-27T12:00:00Z')),
    recordSuccess: (metadata) => recordCloudflareAiSuccess(db, { ...metadata, agentId: 'fiscal' }),
  });
  const routed = await router.route(request, { requiredCapabilities: ['text', 'reasoning'] });
  assert.equal(routed.status, 'completed');
  assert.equal(routed.providerId, 'cloudflare-workers-ai');
  assert.equal(routed.response.content, 'Raciocínio sintético real.');
  assert.equal(calls, 1);
  assert.equal(db.calls.length, 2);
  assert.match(db.calls[0].sql, /ON CONFLICT\(utc_day\) DO UPDATE/);
  assert.match(db.calls[1].sql, /successful_calls = successful_calls \+ 1/);
  assert.equal(router.getStatus().metrics.completed, 1);
  assert.equal(router.getStatus().costCeilingMicros, 0);
});

test('router budget rejection prevents any Workers AI call and reports local fallback', async () => {
  let calls = 0;
  const router = makeRouter({
    ai: { run: async () => { calls++; return { response: 'must not run' }; } },
    budgetStore: { reserve: async () => ({ allowed: false }) },
  });
  const routed = await router.route(request, { requiredCapabilities: ['text', 'reasoning'] });
  assert.equal(routed.status, 'fallback');
  assert.equal(routed.reason, 'budget_reservation_rejected');
  assert.equal(calls, 0);
  assert.equal(router.getStatus().metrics.budgetRejected, 1);
});

test('disabled router cannot invoke an otherwise authorized Cloudflare provider', async () => {
  let calls = 0;
  const router = makeRouter({
    enabled: false,
    ai: { run: async () => { calls++; return { response: 'must not run' }; } },
    budgetStore: { reserve: async () => ({ allowed: true }) },
  });
  const routed = await router.route(request, { requiredCapabilities: ['text', 'reasoning'] });
  assert.equal(routed.status, 'fallback');
  assert.equal(routed.reason, 'router_disabled');
  assert.equal(calls, 0);
});
