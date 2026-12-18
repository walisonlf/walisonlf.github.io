import assert from 'node:assert/strict';

// Smoke de privacidade do modo protegido. Não chama o provedor de IA: apenas
// confere que a página pública mantém a consulta local e a leitura local de
// XML sem consentimento de envio e que o Worker rejeita POST (fail-closed).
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
    && html.includes('Modo protegido temporário')
    && html.includes('data-assistente-xml')) break;
  if (attempt < 12) await new Promise((resolve) => setTimeout(resolve, 5000));
}
assert.equal(pageResponse?.status, 200, 'A página pública do Assistente não respondeu HTTP 200.');
for (const marker of [
  'O que você precisa resolver?',
  'data-assistente-modo="pesquisa"',
  'data-assistente-modo="operacao"',
  'data-assistente-modo="reforma"',
  'Iniciar análise',
  'Modo protegido temporário',
  'Análise local de XML de NF-e',
  'data-assistente-xml',
]) assert.ok(html.includes(marker), 'Marcador ausente na página pública: ' + marker);

// XML local preservado, porém sem qualquer promessa de envio ou consentimento.
assert.equal(html.includes('data-assistente-xml-consentimento'), false, 'A página ainda oferece consentimento de envio de XML.');
assert.equal(html.includes('data-assistente-xml-autorizacao'), false, 'A página ainda expõe autorização de envio de XML.');
assert.equal(html.includes('Autorizo o envio'), false, 'A página ainda promete envio do resumo fiscal.');
assert.equal(html.includes('Cloudflare/NVIDIA'), false, 'A página ainda associa XML a envio Cloudflare/NVIDIA.');
const endpointPesquisa = endpoint.replace(/\/+$/, '') + '/pesquisar';
const htmlSemRotaPesquisa = html.replaceAll(endpointPesquisa, '');
assert.equal(
  htmlSemRotaPesquisa.includes(endpoint),
  false,
  'A página não deve embutir o endpoint generativo do Worker.',
);
assert.ok(html.includes(endpointPesquisa), 'A página deve expor apenas a rota dedicada de pesquisa pública.');
assert.ok(html.includes('data-assistente-pesquisa-consentimento'), 'A pesquisa pública precisa de autorização explícita.');
assert.ok(html.includes('Histórico, XML, CSV e SPED não são enviados.'), 'A interface deve declarar o limite de dados enviados.');
console.log('APROVADO: consulta local e leitura local de XML estão disponíveis; pesquisa externa exige autorização explícita.');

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

const searchResponse = await fetch(endpointPesquisa, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify({ consulta: 'Lei Complementar 214/2025 IBS CBS texto oficial' }),
  signal: AbortSignal.timeout(45000),
});
assert.equal(searchResponse.status, 200, 'A pesquisa pública não respondeu HTTP 200.');
const searchData = await searchResponse.json();
assert.equal(searchData.pesquisaExecutada, true);
assert.ok(Array.isArray(searchData.resultados), 'Resposta de pesquisa sem lista de resultados.');
assert.ok(searchData.resultados.length > 0, 'A pesquisa real não localizou nenhuma fonte externa.');
assert.ok(searchData.resultados.length <= 4, 'A pesquisa excedeu o limite de quatro fontes.');
const dominiosPermitidos = [
  'gov.br', 'planalto.gov.br', 'confaz.fazenda.gov.br', 'sped.rfb.gov.br',
  'in.gov.br', 'www8.receita.fazenda.gov.br', 'contabeis.com.br',
  'conjur.com.br', 'jota.info', 'migalhas.com.br', 'econeteditora.com.br',
  'iob.com.br', 'taxgroup.com.br', 'portaltributario.com.br',
];
for (const fonte of searchData.resultados) {
  const url = new URL(fonte.url);
  assert.equal(url.protocol, 'https:');
  assert.ok(
    dominiosPermitidos.some((dominio) => url.hostname === dominio || url.hostname.endsWith('.' + dominio)),
    'A pesquisa retornou domínio não autorizado: ' + url.hostname,
  );
  assert.ok(['oficial', 'complementar'].includes(fonte.categoria));
  assert.ok(typeof fonte.titulo === 'string' && fonte.titulo.length > 0);
  assert.ok(typeof fonte.resumo === 'string' && fonte.resumo.length > 0);
}
assert.equal('modelo' in searchData, false, 'A pesquisa de fontes não deve invocar modelo generativo.');
assert.equal('uso' in searchData, false, 'A pesquisa de fontes não deve transmitir métricas de tokens de IA.');
console.log('APROVADO: pesquisa externa real retornou fontes HTTPS permitidas, sem chamada ao modelo generativo.');

console.log('APROVADO: Worker rejeita POST sem chamar o provedor.');
console.log('RESULTADO: CONSULTA LOCAL OPERACIONAL; XML LOCAL SEM ENVIO; PESQUISA PÚBLICA EXTERNA OPERACIONAL; IA GENERATIVA BLOQUEADA.');
