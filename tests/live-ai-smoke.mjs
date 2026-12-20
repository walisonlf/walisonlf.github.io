import assert from 'node:assert/strict';

const token = process.env.AI_SMOKE_TOKEN ?? '';
const endpoint = process.env.AI_SMOKE_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev/__ai_smoke';
const origin = 'https://wlfsolucoesfiscais.online';
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
assert.ok(token, 'Token temporário do smoke não foi fornecido.');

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

let response;
let data = null;
for (let tentativa = 0; tentativa < 12; tentativa += 1) {
  response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin,
      'x-wlf-smoke-token': token,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(120000),
  });
  data = await response.json().catch(() => null);
  // A versão com o segredo pode levar alguns segundos para propagar na borda.
  if (response.status !== 404) break;
  if (tentativa < 11) await new Promise((resolve) => setTimeout(resolve, 1000));
}
assert.equal(
  response.status,
  200,
  'Inferência real não validada. HTTP ' + response.status
    + '; erro=' + String(data?.erro ?? 'resposta_invalida'),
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

console.log('APROVADO: inferência real pelo binding do Worker, JSON estruturado, validação WLF e citação da fonte selecionada.');
