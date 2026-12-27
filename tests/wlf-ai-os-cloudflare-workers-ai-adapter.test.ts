// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS,
  CLOUDFLARE_WORKERS_AI_MODEL,
  createCloudflareWorkersAiAdapter,
  estimateCloudflareAiNeurons,
  inspectCloudflareWorkersAiConfiguration,
} from '../wlf-ai-os/cloudflare-workers-ai-adapter.mjs';
import { ModelProviderError, invokeModelProvider, normalizeModelProviderRequest } from '../wlf-ai-os/model-provider-contract.mjs';

const request = normalizeModelProviderRequest({
  protocol: 'WLF-MODEL/1.0',
  requestId: 'diagnostic.test-001',
  messages: [
    { role: 'system', content: 'Agente fiscal em teste sintético.' },
    { role: 'user', content: 'Explique evidência, hipótese e execução.' },
  ],
  parameters: { maxOutputTokens: 256, temperature: 0.2, responseFormat: 'text' },
});

function configured(overrides = {}) {
  return createCloudflareWorkersAiAdapter({
    ai: { run: async () => ({ response: 'Resposta sintética.', usage: { prompt_tokens: 12, completion_tokens: 8 } }) },
    agentId: 'fiscal',
    enabled: true,
    routerEnabled: true,
    providerAuthorized: true,
    killSwitch: 'OFF',
    freePlanConfirmed: true,
    recordSuccess: async () => true,
    now: () => 1_798_000_000_000,
    ...overrides,
  });
}

test('Workers AI configuration fails closed unless the free-plan, kill switch and binding gates are all true', () => {
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: false, killSwitch: 'OFF', freePlanConfirmed: true, ai: { run() {} }, budgetStoreAvailable: true }).state, 'disabled');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: false, providerAuthorized: true, killSwitch: 'OFF', freePlanConfirmed: true, ai: { run() {} }, budgetStoreAvailable: true }).state, 'router_disabled');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: true, providerAuthorized: false, killSwitch: 'OFF', freePlanConfirmed: true, ai: { run() {} }, budgetStoreAvailable: true }).state, 'provider_not_authorized');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'ON', freePlanConfirmed: true, ai: { run() {} }, budgetStoreAvailable: true }).state, 'kill_switch_on');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'OFF', freePlanConfirmed: false, ai: { run() {} }, budgetStoreAvailable: true }).state, 'free_plan_unconfirmed');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'OFF', freePlanConfirmed: true, ai: null, budgetStoreAvailable: true }).state, 'binding_missing');
  assert.equal(inspectCloudflareWorkersAiConfiguration({ enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'OFF', freePlanConfirmed: true, ai: { run() {} }, budgetStoreAvailable: false }).state, 'budget_store_unavailable');
});

test('adapter never calls Workers AI while disabled or while the kill switch is on', async () => {
  let calls = 0;
  for (const options of [
    { enabled: false, routerEnabled: true, providerAuthorized: true, killSwitch: 'OFF' },
    { enabled: true, routerEnabled: false, providerAuthorized: true, killSwitch: 'OFF' },
    { enabled: true, routerEnabled: true, providerAuthorized: false, killSwitch: 'OFF' },
    { enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'ON' },
    { enabled: true, routerEnabled: true, providerAuthorized: true, killSwitch: 'OFF', freePlanConfirmed: false },
  ]) {
    const adapter = configured({ ai: { run: async () => { calls++; return { response: 'unexpected' }; } }, ...options });
    await assert.rejects(invokeModelProvider(adapter, request), (error) => error instanceof ModelProviderError && error.code === 'unavailable');
  }
  assert.equal(calls, 0);
});

test('adapter returns normalized evidence after one real provider call', async () => {
  let calls = 0;
  let recorded = null;
  const adapter = configured({
    ai: { run: async (model, input) => {
      calls++;
      assert.equal(model, CLOUDFLARE_WORKERS_AI_MODEL);
      assert.equal(input.max_tokens, 256);
      return { response: 'Evidência é um fato observado; hipótese é uma explicação possível; execução exige evento comprovado.', usage: { prompt_tokens: 18, completion_tokens: 22 } };
    } },
    recordSuccess: async (metadata) => { recorded = metadata; return true; },
  });
  const result = await invokeModelProvider(adapter, request);
  assert.equal(calls, 1);
  assert.equal(recorded.providerId, 'cloudflare-workers-ai');
  assert.equal(recorded.modelId, CLOUDFLARE_WORKERS_AI_MODEL);
  assert.equal(recorded.at, 1_798_000_000_000);
  assert.equal('content' in recorded, false);
  assert.equal(result.providerId, 'cloudflare-workers-ai');
  assert.equal(result.modelId, CLOUDFLARE_WORKERS_AI_MODEL);
  assert.equal(result.usage.totalTokens, 40);
});

test('failed evidence persistence never reports a verified inference', async () => {
  let calls = 0;
  const unrecorded = configured({
    ai: { run: async () => { calls++; return { response: 'model answered' }; } },
    recordSuccess: async () => false,
  });
  await assert.rejects(invokeModelProvider(unrecorded, request), (error) => error.code === 'unavailable');
  assert.equal(calls, 1);
});

test('estimate is bounded and reserves no more than the daily internal cap', () => {
  const estimate = estimateCloudflareAiNeurons(request);
  assert.ok(Number.isSafeInteger(estimate) && estimate > 0);
  assert.ok(estimate <= CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS);
  assert.equal(CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS, 8000);
});
