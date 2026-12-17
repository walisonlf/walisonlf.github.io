import assert from 'node:assert/strict';

const endpoint = process.env.ASSISTANT_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev';
const pageUrl = process.env.ASSISTANT_PAGE
  ?? 'https://wlfsolucoesfiscais.online/ferramentas/assistente-fiscal';
const origin = 'https://wlfsolucoesfiscais.online';

let pageResponse;
let html = '';
for (let attempt = 1; attempt <= 12; attempt += 1) {
  pageResponse = await fetch(pageUrl, {
    headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Privacy-Smoke/1.0' },
    signal: AbortSignal.timeout(20000),
  });
  html = await pageResponse.text();
  if (pageResponse.status === 200
    && html.includes('Análise de XML de NF-e temporariamente suspensa')
    && !html.includes('data-assistente-xml')) break;
  if (attempt < 12) await new Promise((resolve) => setTimeout(resolve, 5000));
}
assert.equal(pageResponse?.status, 200, 'A página pública do Assistente não respondeu HTTP 200.');
for (const marker of [
  'O que você precisa resolver?',
  'data-assistente-modo="pesquisa"',
  'data-assistente-modo="operacao"',
  'data-assistente-modo="reforma"',
  'Iniciar análise',
  'Análise de XML de NF-e temporariamente suspensa',
  'Modo protegido temporário',
]) assert.ok(html.includes(marker), 'Marcador ausente na página pública: ' + marker);
assert.equal(html.includes('data-assistente-xml'), false, 'A interface ainda expõe upload de XML.');
assert.equal(/type=["']file["']/.test(html), false, 'A interface ainda expõe um seletor de arquivo.');
console.log('APROVADO: consulta local segue disponível e upload XML não aparece.');

const preflight = await fetch(endpoint, {
  method: 'OPTIONS',
  headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' },
  signal: AbortSignal.timeout(15000),
});
assert.equal(preflight.status, 204, 'CORS preflight falhou.');
assert.equal(preflight.headers.get('access-control-allow-origin'), origin);

const get = await fetch(endpoint, { method: 'GET', headers: { origin }, signal: AbortSignal.timeout(15000) });
assert.equal(get.status, 405, 'Worker não rejeitou GET.');

for (const payload of [
  '{}',
  JSON.stringify({
    pergunta: 'SENTINELA_CONFIDENCIAL_TESTE', trechos: [], historico: [],
    documento: { tipo: 'NFE_XML', modelo: '55' }, locale: 'pt-BR', schemaVersao: 1,
  }),
]) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json', origin }, body: payload,
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 503, 'Worker não bloqueou POST em modo protegido.');
  const body = await response.text();
  assert.ok(body.includes('ia_temporariamente_desativada'));
  assert.equal(body.includes('SENTINELA_CONFIDENCIAL_TESTE'), false);
}
console.log('APROVADO: Worker rejeita POST sem chamar o provedor.');
console.log('RESULTADO: CONSULTA LOCAL OPERACIONAL; XML E IA EXTERNA BLOQUEADOS.');
