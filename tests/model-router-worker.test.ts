import assert from 'node:assert/strict';
import test from 'node:test';
import { criarHandler } from '../ia-proxy/handler.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
const request = (path: string, method = 'GET', body?: unknown) => new Request('https://worker.example.test' + path, {
  method, headers: { origin: ORIGIN, ...(body ? { 'content-type': 'application/json' } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});

test('status endpoint exposes only effective flags and zero-cost aggregate state', async () => {
  const handler = criarHandler({ env: { ALLOWED_ORIGIN: ORIGIN, AI_ENABLED: 'false', GROQ_ENABLED: 'false' } });
  const response = await handler(request('/model-router/status'));
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.protocol, 'WLF-ROUTER/1.0');
  assert.equal(body.router.enabled, false);
  assert.equal(body.router.costCeilingMicros, 0);
  assert.equal(body.router.authorizedProviderCount, 0);
  assert.equal(body.router.configuredProviderCount, 0);
  assert.equal(body.router.state, 'disabled_by_policy');
  assert.equal(body.inference.modelRouterFlagEnabled, false);
  assert.equal(body.inference.configuredCostCeilingMicros, 0);
  assert.equal(body.inference.publicRouteEnabled, false);
  assert.equal(body.inference.groqFallbackEnabled, false);
  assert.equal(JSON.stringify(body).includes('API_KEY'), false);
});

test('inference remains fail-closed even if the legacy AI flag is changed', async () => {
  let providerCalled = false;
  const handler = criarHandler({ env: {
    ALLOWED_ORIGIN: ORIGIN, AI_ENABLED: 'true', GROQ_ENABLED: 'false',
    AI: { run: async () => { providerCalled = true; } },
  } });
  const response = await handler(request('/responder-ia', 'POST', {
    consentimento: true,
    pergunta: 'Explique o conceito de crédito tributário em termos gerais.',
    trechos: [{ id: 'x', titulo: 'Fonte pública', orgao: 'WLF', data: '2026-12-27',
      url: 'https://wlfsolucoesfiscais.online/guia',
      trecho: 'Trecho público didático com mais de vinte e cinco caracteres.' }],
  }));
  assert.equal(response.status, 503);
  assert.equal(providerCalled, false);
  const body = await response.json();
  assert.equal(body.erro, 'provedor_ia_nao_autorizado');
  assert.equal(body.fallback, 'local_public_sources');
});

test('status endpoint rejects other origins and writes', async () => {
  const handler = criarHandler({ env: { ALLOWED_ORIGIN: ORIGIN } });
  const denied = await handler(new Request('https://worker.example.test/model-router/status', { headers: { origin: 'https://evil.example' } }));
  assert.equal(denied.status, 403);
  assert.equal((await handler(request('/model-router/status', 'POST', {}))).status, 405);
});
