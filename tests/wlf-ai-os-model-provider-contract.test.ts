import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  invokeModelProvider,
  MODEL_PROVIDER_PROTOCOL,
  ModelProviderError,
  normalizeModelProviderRequest,
  normalizeModelProviderResponse,
  inspectModelProviderAdapter,
} from '../wlf-ai-os/model-provider-contract.mjs';

const REQUEST = Object.freeze({
  protocol: MODEL_PROVIDER_PROTOCOL,
  requestId: 'local-test-001',
  messages: Object.freeze([
    Object.freeze({ role: 'system', content: 'Responda de forma objetiva.' }),
    Object.freeze({ role: 'user', content: 'Explique o conceito de IBS.' }),
  ]),
  parameters: Object.freeze({
    maxOutputTokens: 256,
    temperature: 0,
    responseFormat: 'text',
  }),
});

// Deliberately test-local: this fixture is never imported by application code.
function createLocalSimulatedProvider(overrides = {}) {
  let calls = 0;
  const provider = {
    providerId: 'local-simulated',
    modelId: 'fixture-v1',
    async complete(request: Record<string, any>, options: { signal?: unknown }) {
      calls += 1;
      assert.equal(Object.isFrozen(request), true);
      assert.equal(Object.isFrozen(request.messages), true);
      assert.deepEqual(Object.keys(request).sort(), ['messages', 'parameters', 'protocol', 'requestId']);
      assert.deepEqual(Object.keys(options), ['signal']);
      assert.equal(request.protocol, MODEL_PROVIDER_PROTOCOL);
      return {
        content: 'Resposta simulada exclusivamente para teste local.',
        finishReason: 'stop',
        usage: { inputTokens: 12, outputTokens: 9, totalTokens: 21 },
        ...overrides,
      };
    },
  };
  return { provider, get calls() { return calls; } };
}

test('contrato universal normaliza a requisição e aplica limites portáveis', () => {
  const request = normalizeModelProviderRequest(REQUEST);
  assert.equal(request.protocol, 'WLF-MODEL/1.0');
  assert.equal(request.parameters.maxOutputTokens, 256);
  assert.equal(Object.isFrozen(request), true);
  assert.equal(Object.isFrozen(request.messages[0]), true);
});

test('provedor simulado local satisfaz o contrato e retorna somente campos portáveis', async () => {
  const fixture = createLocalSimulatedProvider();
  const result = await invokeModelProvider(fixture.provider, REQUEST);
  assert.equal(fixture.calls, 1);
  assert.deepEqual(result, {
    protocol: MODEL_PROVIDER_PROTOCOL,
    providerId: 'local-simulated',
    modelId: 'fixture-v1',
    content: 'Resposta simulada exclusivamente para teste local.',
    finishReason: 'stop',
    usage: { inputTokens: 12, outputTokens: 9, totalTokens: 21 },
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal('raw' in result, false);
  assert.equal('headers' in result, false);
});

test('requisição rejeita campos extras que poderiam transportar segredos ou dados laterais', () => {
  assert.throws(() => normalizeModelProviderRequest({
    ...REQUEST,
    apiKey: 'must-never-cross-the-contract',
  }), { message: 'invalid_model_provider_request' });
  assert.throws(() => normalizeModelProviderRequest({
    ...REQUEST,
    messages: [{ role: 'user', content: 'Pergunta', customerRecord: { taxId: 'synthetic-only' } }],
  }), { message: 'invalid_model_provider_request' });
});

test('requisição rejeita limites, papéis e parâmetros inválidos', () => {
  assert.throws(() => normalizeModelProviderRequest({ ...REQUEST, messages: [] }),
    { message: 'invalid_model_provider_request' });
  assert.throws(() => normalizeModelProviderRequest({ ...REQUEST, messages: new Array(1) }),
    { message: 'invalid_model_provider_request' });
  assert.throws(() => normalizeModelProviderRequest({
    ...REQUEST,
    messages: [{ role: 'tool', content: 'not supported' }],
  }), { message: 'invalid_model_provider_request' });
  assert.throws(() => normalizeModelProviderRequest({
    ...REQUEST,
    parameters: { maxOutputTokens: 5000 },
  }), { message: 'invalid_model_provider_request' });
});

test('adaptador inválido é recusado antes de qualquer invocação', async () => {
  let calls = 0;
  const adapter = { providerId: 'bad provider', modelId: 'fixture-v1', complete: async () => { calls += 1; } };
  assert.deepEqual(inspectModelProviderAdapter(adapter), {
    valid: false,
    reason: 'invalid_model_provider_adapter',
  });
  await assert.rejects(() => invokeModelProvider(adapter, REQUEST), {
    message: 'invalid_model_provider_adapter',
  });
  assert.equal(calls, 0);
});

test('sinal abortado impede a chamada ao provedor', async () => {
  const fixture = createLocalSimulatedProvider();
  await assert.rejects(() => invokeModelProvider(fixture.provider, REQUEST, {
    signal: { aborted: true },
  }), (error) => error instanceof ModelProviderError && error.code === 'aborted');
  assert.equal(fixture.calls, 0);
});

test('erros do provedor são reduzidos a códigos seguros sem propagar mensagem ou segredo', async () => {
  const adapter = {
    providerId: 'local-simulated',
    modelId: 'fixture-v1',
    async complete() {
      throw Object.assign(new Error('credential=private-value'), { code: 'timeout' });
    },
  };
  await assert.rejects(() => invokeModelProvider(adapter, REQUEST), (error: unknown) => {
    if (!(error instanceof ModelProviderError)) return false;
    assert.equal(error.code, 'timeout');
    assert.equal(error.message, 'model_provider_timeout');
    assert.equal(error.message.includes('private-value'), false);
    return true;
  });
});

test('resposta rejeita payload bruto e contagem de tokens inconsistente', () => {
  assert.throws(() => normalizeModelProviderResponse({
    content: 'ok',
    finishReason: 'stop',
    rawPayload: { authorization: 'private' },
  }, { providerId: 'local-simulated', modelId: 'fixture-v1' }), {
    message: 'invalid_model_provider_response',
  });
  assert.throws(() => normalizeModelProviderResponse({
    content: 'ok',
    finishReason: 'stop',
    usage: { inputTokens: 1, outputTokens: 2, totalTokens: 9 },
  }, { providerId: 'local-simulated', modelId: 'fixture-v1' }), {
    message: 'invalid_model_provider_response',
  });
});

test('módulo de produção não contém cliente HTTP, leitura de ambiente ou credenciais', async () => {
  const source = await readFile(new URL('../wlf-ai-os/model-provider-contract.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /fetch\s*\(|globalThis\.fetch|process\.env|API_KEY|Bearer\s|https:\/\//i);
  assert.doesNotMatch(source, /node:child_process|child_process|spawnSync|execSync/);
});


test('contrato aceita identificadores namespaced de modelo iniciados por @', () => {
  const adapter = {
    providerId: 'cloudflare-workers-ai',
    modelId: '@cf/google/gemma-4-26b-a4b-it',
    complete: async () => ({ content: 'ok', finishReason: 'stop' }),
  };
  assert.equal(inspectModelProviderAdapter(adapter).valid, true);
});
