import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createModelRouter, MODEL_PROVIDER_PROTOCOL } from '../wlf-ai-os/model-router.mjs';
const createRouter = createModelRouter as unknown as (options?: any) => any;
const testBudgetStore = { async reserve() { return { allowed: true }; } };

function fixture(providerId: string, modelId: string, { quality = 90, reliability = 95, complete, ...overrides }: { quality?: number; reliability?: number; complete?: (request: any) => any; [key: string]: any } = {}) {
  return {
    providerId, modelId,
    adapter: { providerId, modelId, async complete(request: any) {
      if (complete) return complete(request);
      return { content: 'Resposta sintética exclusiva deste teste local.', finishReason: 'stop' };
    } },
    capabilities: ['text-generation', 'json-output'],
    qualityScore: quality, reliabilityScore: reliability,
    authorized: true, enabled: true, freeTierVerified: true,
    costMicrosPer1kTokens: 0, remainingDailyTokens: 10000,
    maxInputTokens: 8192, maxOutputTokens: 1024, ...overrides,
  };
}
const request = () => ({
  protocol: MODEL_PROVIDER_PROTOCOL, requestId: 'test-request-001',
  messages: [{ role: 'user', content: 'Explique o conceito de crédito tributário em termos gerais.' }],
  parameters: { maxOutputTokens: 128, temperature: 0.2, responseFormat: 'text' },
});
const policy = (overrides: Record<string, any> = {}) => ({
  enabled: true, maxCostMicros: 0, maxDailyTokens: 5000, dailyTokensUsed: 0,
  authorizedProviderIds: ['provider-a', 'provider-b'], minQualityScore: 70,
  minReliabilityScore: 90, maxInputTokens: 8192, maxOutputTokens: 1024, ...overrides,
});

test('production defaults are disabled, cost-capped at zero and provider-free', async () => {
  const router = createRouter();
  const result = await router.route(request());
  assert.equal(result.status, 'fallback');
  assert.equal(result.reason, 'router_disabled');
  assert.equal(router.getStatus().costCeilingMicros, 0);
  assert.equal(router.getStatus().authorizedProviderCount, 0);
  assert.equal(router.getStatus().configuredProviderCount, 0);
});

test('selects by capability, quality and reliability with deterministic ordering', () => {
  const router = createRouter({ policy: policy(), providers: [
    fixture('provider-a', 'model-a', { quality: 82, reliability: 98 }),
    fixture('provider-b', 'model-b', { quality: 95, reliability: 96 }),
  ], budgetStore: testBudgetStore });
  assert.deepEqual(router.select(request(), ['text-generation']).map((item: { providerId: string }) => item.providerId), ['provider-b', 'provider-a']);
  assert.deepEqual(router.select(request(), ['vision']), []);
});

test('requires explicit authorization, enablement, allowlisting, verified free tier and quotas', () => {
  const rejected = [
    fixture('provider-a', 'model-a', { authorized: false }),
    fixture('provider-a', 'model-a', { enabled: false }),
    fixture('provider-a', 'model-a', { freeTierVerified: false }),
    fixture('provider-a', 'model-a', { costMicrosPer1kTokens: 1 }),
    fixture('provider-a', 'model-a', { costMicrosPer1kTokens: null }),
    fixture('provider-a', 'model-a', { remainingDailyTokens: 0 }),
    fixture('provider-a', 'model-a', { quality: 69 }),
    fixture('provider-a', 'model-a', { reliability: 89 }),
  ];
  for (const provider of rejected) {
    assert.deepEqual(createRouter({ policy: policy(), providers: [provider], budgetStore: testBudgetStore }).select(request(), ['text-generation']), []);
  }
  assert.deepEqual(createRouter({ policy: policy({ authorizedProviderIds: ['provider-b'] }), providers: [fixture('provider-a', 'model-a')], budgetStore: testBudgetStore }).select(request(), ['text-generation']), []);
  assert.deepEqual(createRouter({ policy: policy({ maxDailyTokens: 100 }), providers: [fixture('provider-a', 'model-a')], budgetStore: testBudgetStore }).select(request(), ['text-generation']), []);
});

test('falls back to the next authorized zero-cost provider after a sanitized failure', async () => {
  let secondCalled = 0;
  const first = fixture('provider-a', 'model-a', { quality: 99, complete: async () => { throw new Error('private key must never escape'); } });
  const second = fixture('provider-b', 'model-b', { quality: 95, complete: async () => {
    secondCalled += 1;
    return { content: 'Resposta aprovada para teste local.', finishReason: 'stop' };
  } });
  const router = createRouter({ policy: policy(), providers: [first, second], budgetStore: testBudgetStore });
  const result = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(result.status, 'completed');
  assert.equal(result.providerId, 'provider-b');
  assert.equal(secondCalled, 1);
  assert.equal(router.getStatus().metrics.providerFailures, 1);
});

test('failed authorized providers produce a truthful fallback after attempted inference', async () => {
  const failing = (providerId: string) => fixture(providerId, 'model-' + providerId, {
    complete: async () => { throw new Error('provider unavailable'); },
  });
  const router = createRouter({ policy: policy(), providers: [failing('provider-a'), failing('provider-b')], budgetStore: testBudgetStore });
  const result = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(result.status, 'fallback');
  assert.equal(result.reason, 'authorized_providers_unavailable');
  assert.match(result.fallback.message, /não concluíram uma resposta/i);
  assert.doesNotMatch(result.fallback.message, /nenhuma inferência foi executada/i);
  assert.equal(router.getStatus().metrics.providerFailures, 2);
});

test('refuses to call any provider when an atomic budget store is absent', async () => {
  let calls = 0;
  const provider = fixture('provider-a', 'model-a', { complete: async () => {
    calls += 1;
    return { content: 'não deve executar', finishReason: 'stop' };
  } });
  const router = createRouter({ policy: policy(), providers: [provider] });
  const result = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(result.status, 'fallback');
  assert.equal(result.reason, 'budget_store_unavailable');
  assert.equal(router.getStatus().budgetStoreConfigured, false);
  assert.equal(calls, 0);
});

test('atomic quota denial blocks the provider before any inference call', async () => {
  let calls = 0;
  const provider = fixture('provider-a', 'model-a', { complete: async () => {
    calls += 1;
    return { content: 'não deve executar', finishReason: 'stop' };
  } });
  const budgetStore = { async reserve() { return { allowed: false }; } };
  const router = createRouter({ policy: policy(), providers: [provider], budgetStore });
  const result = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(result.status, 'fallback');
  assert.equal(result.reason, 'budget_reservation_rejected');
  assert.equal(router.getStatus().metrics.budgetRejected, 1);
  assert.equal(calls, 0);
});

test('no authorized provider yields an honest local-source fallback', async () => {
  const result = await createRouter({ policy: policy(), providers: [], budgetStore: testBudgetStore }).route(request());
  assert.equal(result.status, 'fallback');
  assert.equal(result.reason, 'no_authorized_provider');
  assert.equal(result.fallback.kind, 'local_public_sources');
  assert.match(result.fallback.message, /nenhuma inferência foi executada/i);
});

test('reserves cumulative daily token budget and stops before exceeding the cap', async () => {
  const router = createRouter({
    policy: policy({ maxDailyTokens: 200 }),
    providers: [fixture('provider-a', 'model-a')],
    budgetStore: testBudgetStore,
  });
  const first = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(first.status, 'completed');
  const used = router.getStatus().dailyTokensUsed;
  assert.ok(used > 0 && used <= 200);
  const second = await router.route(request(), { requiredCapabilities: ['text-generation'] });
  assert.equal(second.status, 'fallback');
  assert.equal(second.reason, 'daily_budget_exhausted');
  assert.equal(router.getStatus().dailyTokensUsed, used);
});

test('metrics are aggregate-only and do not retain prompt, response, IDs or secrets', async () => {
  const router = createRouter({ policy: policy(), providers: [] });
  await router.route({ ...request(), messages: [{ role: 'user', content: 'WLF-PRIVATE-CUSTOMER-92831' }] });
  const metrics = JSON.stringify(router.getStatus().metrics);
  assert.doesNotMatch(metrics, /WLF-PRIVATE-CUSTOMER-92831|requestId|providerId|prompt|content|secret/i);
  assert.equal(router.getStatus().metrics.requests, 1);
  assert.equal(router.getStatus().metrics.fallbacks, 1);
  assert.ok(router.getStatus().metrics.estimatedInputTokens > 0);
});

test('production router module has no network, environment, persistence or credentials', async () => {
  const source = await readFile(new URL('../wlf-ai-os/model-router.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /fetch\s*\(|globalThis\.fetch|process\.env|API_KEY|Bearer\s|https:\/\//i);
  assert.doesNotMatch(source, /local-simulated|fixture-v1|synthetic-provider/i);
});
