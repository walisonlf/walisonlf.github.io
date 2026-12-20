import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
const apiToken = process.env.CLOUDFLARE_API_TOKEN ?? '';
const origin = 'https://wlfsolucoesfiscais.online';
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
assert.ok(accountId, 'CLOUDFLARE_ACCOUNT_ID ausente no ambiente de CI.');
assert.ok(apiToken, 'CLOUDFLARE_API_TOKEN ausente no ambiente de CI.');

let erroProvedor = '';
const ai = {
  async run(modelName, options) {
    assert.equal(modelName, model);
    const url = 'https://api.cloudflare.com/client/v4/accounts/' + accountId + '/ai/run/' + modelName;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + apiToken,
        'content-type': 'application/json',
      },
      body: JSON.stringify(options),
      signal: AbortSignal.timeout(120000),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.success !== true || !body?.result) {
      erroProvedor = 'HTTP ' + response.status + ': ' + (Array.isArray(body?.errors)
        ? body.errors.map((item) => String(item?.message ?? 'erro')).join('; ')
        : 'resposta inválida da API Cloudflare');
      throw new Error('workers_ai_rest_failed');
    }
    return body.result;
  },
};

// Pergunta genérica e trecho público da WLF. Nenhum dado de cliente,
// documento, histórico ou conteúdo privado participa deste teste.
const payload = {
  pergunta: 'O que é o IBS e qual é a competência tributária compartilhada?',
  trechos: [{
    id: 'reforma-tributo-ibs',
    titulo: 'Imposto sobre Bens e Serviços (IBS)',
    texto: 'O IBS é tributo de competência compartilhada entre estados, Distrito Federal e municípios.',
    tipo: 'legislacao',
    data: '2026-12-15',
    fonteNome: 'Planalto — LC 214/2025',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  }],
  locale: 'pt-BR',
  schemaVersao: 1,
};

const handler = criarHandler({
  env: {
    AI_PUBLIC_ENABLED: 'true',
    AI_PROVIDER: 'cloudflare',
    AI_MODEL: model,
    AI_MAX_TOKENS: '900',
    AI_DAILY_GLOBAL_LIMIT: '20',
    ALLOWED_ORIGIN: origin,
    REQUIRE_DURABLE_RATE_LIMITER: 'false',
    AI: ai,
  },
});

const request = new Request('https://wlf-assistente-fiscal.test/', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify(payload),
});
const response = await handler(request);
const data = await response.json().catch(() => null);
assert.equal(
  response.status,
  200,
  'Inferência real não validada. HTTP ' + response.status
    + '; erro=' + String(data?.erro ?? 'resposta_invalida')
    + '; provedor=' + erroProvedor,
);
assert.ok(data && typeof data === 'object' && data.resposta && typeof data.resposta === 'object');
assert.equal(data.modelo, model);
assert.equal(typeof data.resposta.resposta, 'string');
assert.ok(data.resposta.resposta.trim().length >= 20);
assert.ok(Array.isArray(data.resposta.fontes));
assert.ok(data.resposta.fontes.includes('reforma-tributo-ibs'));
assert.equal(data.resposta.validacaoHumana, true);
assert.equal(data.pesquisaExterna, false);
assert.deepEqual(data.fontesExternas, []);
assert.equal(data.documentoRecebido, null);
assert.ok(Number.isFinite(data.duracaoMs) && data.duracaoMs >= 0);

console.log('APROVADO: API REST real Workers AI, JSON estruturado, validação WLF e citação da fonte selecionada.');
