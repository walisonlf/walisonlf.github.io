import assert from 'node:assert/strict';
import { fetchWithRetry, mapWithConcurrency } from '../scripts/public-smoke-http.mjs';

// Smoke de privacidade: confere consulta e arquivos locais, pesquisa externa consentida,
// resposta assistida com autorização de uso único e rejeição das antigas rotas genéricas.
const endpoint = process.env.ASSISTANT_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev';
const pageUrl = process.env.ASSISTANT_PAGE
  ?? 'https://wlfsolucoesfiscais.online/ferramentas/assistente-fiscal';
const origin = 'https://wlfsolucoesfiscais.online';

let pageResponse;
let html = '';
for (let attempt = 1; attempt <= 20; attempt += 1) {
  pageResponse = await fetch(pageUrl, {
    headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Privacy-Smoke/1.0' },
    signal: AbortSignal.timeout(20000),
  });
  html = await pageResponse.text();
  if (pageResponse.status === 200
    && html.includes('Sua pergunta não fica salva')
    && html.includes('data-assistente-xml')
    && html.includes('data-assistente-pesquisa-consentimento')
    && html.includes('data-model-router-panel')) break;
  if (attempt < 20) await new Promise((resolve) => setTimeout(resolve, 5000));
}
assert.equal(pageResponse?.status, 200, 'A página pública do Assistente não respondeu HTTP 200.');
assert.match(html, /data-model-router-panel/, 'O painel do Model Router deve estar visível.');
assert.doesNotMatch(html, /data-assistente-ia-consentimento|data-assistente-ia-gerar/, 'A geração não pode ser oferecida sem provedor autorizado.');
assert.match(html, /inferência generativa está bloqueada por política/i, 'A indisponibilidade deve ser explicada honestamente.');
for (const marker of [
  'PESQUISA TRIBUTÁRIA',
  'data-assistente-modo="pesquisa"',
  'data-assistente-modo="operacao"',
  'data-assistente-modo="reforma"',
  'Pesquisar legislação e fontes',
  'Sua pergunta não fica salva',
  'Análise local de XML de NF-e',
  'data-assistente-xml',
]) assert.ok(html.includes(marker), 'Marcador ausente na página pública: ' + marker);

// XML local preservado, porém sem qualquer promessa de envio ou consentimento.
assert.equal(html.includes('data-assistente-xml-consentimento'), false, 'A página ainda oferece consentimento de envio de XML.');
assert.equal(html.includes('data-assistente-xml-autorizacao'), false, 'A página ainda expõe autorização de envio de XML.');
assert.equal(html.includes('Autorizo o envio'), false, 'A página ainda promete envio do resumo fiscal.');
assert.equal(html.includes('Cloudflare/NVIDIA'), false, 'A página ainda associa XML a envio Cloudflare/NVIDIA.');
const endpointBase = endpoint.replace(/\/+$/, '');
const endpointPesquisa = endpointBase + '/pesquisar';
const endpointIa = endpointBase + '/responder-ia';
const endpointStatus = endpointBase + '/model-router/status';
const htmlSemRotasWorker = html.replaceAll(endpointPesquisa, '').replaceAll(endpointStatus, '');
assert.equal(htmlSemRotasWorker.includes(endpointBase), false,
  'A página não deve expor a raiz do Worker nem endpoints não documentados.');
assert.ok(html.includes(endpointPesquisa), 'A página deve expor a rota dedicada de pesquisa pública.');
assert.ok(html.includes(endpointStatus), 'A página deve consultar o status read-only do Model Router.');
assert.equal(html.includes(endpointIa), false, 'A página não deve expor a rota de inferência desativada.');
assert.ok(html.includes('data-assistente-pesquisa-consentimento'), 'A pesquisa pública precisa de autorização explícita.');
for (const tipo of ['todas', 'legislacao', 'regulamentacao', 'guia', 'glossario', 'radar', 'outros']) {
  assert.ok(html.includes('data-assistente-resultado-filtro="' + tipo + '"'), 'Filtro de referência ausente: ' + tipo);
}
assert.match(html, /nenhum provedor simulado é usado em produção/i, 'A interface deve declarar que não usa provedor simulado.');
console.log('APROVADO: consulta local e leitura local de XML estão disponíveis; pesquisa externa exige autorização explícita.');

// Smoke das páginas públicas de maior circulação: evita que um deploy seja
// considerado saudável quando apenas o Assistente estiver acessível.
const siteOrigin = new URL(pageUrl).origin;
const verificarSiteCompleto = process.env.CHECK_PUBLIC_SITE !== 'false';
const publicRoutes = [
  { path: '/', label: 'início' },
  { path: '/consultoria-fiscal', label: 'consultoria fiscal' },
  { path: '/servicos-e-planos', label: 'serviços e planos' },
  { path: '/contato', label: 'contato' },
  { path: '/ferramentas', label: 'ferramentas' },
  { path: '/ferramentas/analisador-fiscal', label: 'analisador fiscal' },
  { path: '/ferramentas/assistente-fiscal', label: 'assistente fiscal' },
  { path: '/ferramentas/calculadora-retrabalho-fiscal', label: 'calculadora de retrabalho fiscal' },
  { path: '/ferramentas/calculadora-split-payment', label: 'calculadora de split payment' },
  { path: '/ferramentas/busca-ncm-cclasstrib', label: 'busca NCM e cClassTrib' },
  { path: '/ferramentas/calendario-obrigacoes-fiscais', label: 'calendário de obrigações fiscais' },
  { path: '/ferramentas/consulta-iss', label: 'consulta ISS' },
  { path: '/ferramentas/checklist-erp-cadastro', label: 'checklist de ERP e cadastro' },
  { path: '/ferramentas/checklist-reforma-2027', label: 'checklist Reforma 2027' },
  { path: '/ferramentas/checklist-imposto-seletivo', label: 'checklist do Imposto Seletivo 2027' },
  { path: '/ferramentas/checklist-saude-fiscal', label: 'checklist de saúde fiscal' },
  { path: '/ferramentas/consulta-cnae-ibge', label: 'consulta CNAE IBGE' },
  { path: '/ferramentas/gerador-relatorio', label: 'gerador de relatório' },
  { path: '/ferramentas/glossario', label: 'glossário fiscal' },
  { path: '/ferramentas/organizador-documentos', label: 'organizador de documentos' },
  { path: '/ferramentas/plano-preparacao-reforma', label: 'plano de preparação da Reforma' },
  { path: '/ferramentas/radar-complexidade-operacional', label: 'radar de complexidade operacional' },
  { path: '/ferramentas/simulador-cbs-ibs-margem', label: 'simulador CBS IBS e margem' },
  { path: '/ferramentas/diagnostico-guiado', label: 'diagnóstico guiado' },
  { path: '/ferramentas/diagnostico-guiado/relatorio', label: 'relatório do diagnóstico guiado' },
  { path: '/central-fiscal', label: 'Central Fiscal' },
  { path: '/ferramentas/dossie-pesquisa', label: 'dossiê de pesquisa' },
  { path: '/fontes-e-tabelas', label: 'fontes e tabelas' },
  { path: '/radar-tributario', label: 'Radar Tributário' },
  { path: '/radar-tributario/mapa-de-preparacao', label: 'Mapa de preparação fiscal' },
  { path: '/radar-tributario/mapa-de-preparacao/iniciado/', label: 'Etapa iniciada do mapa fiscal' },
  { path: '/radar-tributario/mapa-de-preparacao/concluido/', label: 'Etapa concluída do mapa fiscal' },
  { path: '/radar-tributario/2026-12-23-comite-gestor-do-ibs-e-receita-federal-emitem-comunicado-conjunto-so-a90f7015', label: 'comunicado conjunto RFB/CGIBS' },
  { path: '/radar-tributario/2026-12-23-implantacao-do-emissor-nacional-web-para-os-novos-fatos-geradores-da-b6833ea3', label: 'Emissor Nacional Web da NFS-e' },
  { path: '/reforma-tributaria', label: 'Reforma Tributária' },
  { path: '/politica-de-privacidade', label: 'política de privacidade' },
  { path: '/termos-de-uso', label: 'termos de uso' },
  { path: '/sobre', label: 'sobre a WLF' },
  { path: '/metodo-wlf', label: 'Método WLF' },
];
const rotasParaVerificar = verificarSiteCompleto
  ? publicRoutes
  : publicRoutes.filter(({ path }) => path !== '/ferramentas/dossie-pesquisa');
const paginasPublicas = await mapWithConcurrency(rotasParaVerificar, 4, async ({ path, label }) => {
  const response = await fetchWithRetry(
    new URL(path, siteOrigin),
    () => ({
      headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
      signal: AbortSignal.timeout(20000),
    }),
    { attempts: 3, baseDelayMs: 400 },
  );
  const body = await response.text();
  assert.equal(response.status, 200, 'Página pública indisponível (' + label + '): HTTP ' + response.status);
  assert.match(body, /<html\b[^>]*\blang=["']pt-BR["']/i, 'Idioma ausente ou incorreto em ' + path);
  assert.match(body, /<title>\s*[^<]+\s*<\/title>/i, 'Título SEO ausente em ' + path);
  assert.match(body, /<meta\b[^>]*name=["']description["'][^>]*content=["'][^"']{20,}["']/i, 'Descrição SEO ausente ou curta em ' + path);
  const canonicalMatch = body.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
  assert.ok(canonicalMatch, 'Canonical ausente em ' + path);
  const canonical = new URL(canonicalMatch[1]);
  assert.equal(canonical.origin, siteOrigin, 'Canonical aponta para outro domínio em ' + path);
  const normalizar = (pathname) => pathname.replace(/\/+$/, '') || '/';
  assert.equal(normalizar(canonical.pathname), normalizar(path), 'Canonical aponta para outra rota em ' + path);
  assert.match(body, /<main\b[^>]*id=["']conteudo["']/i, 'Conteúdo principal/skip target ausente em ' + path);
  assert.match(body, /<nav\b[^>]*aria-label=["']Navegação principal["']/i, 'Navegação principal ausente em ' + path);
  assert.match(body, /<footer\b/i, 'Rodapé ausente em ' + path);
  if (path.endsWith('/2026-12-23-comite-gestor-do-ibs-e-receita-federal-emitem-comunicado-conjunto-so-a90f7015')) {
    assert.ok(body.includes('início da incidência da CBS, do IBS e do Imposto Seletivo'), 'Página do comunicado RFB/CGIBS sem título esperado.');
    assert.ok(body.includes('1º de março de 2027'), 'Página do comunicado RFB/CGIBS sem a data de início informada.');
  }
  if (path.endsWith('/2026-12-23-implantacao-do-emissor-nacional-web-para-os-novos-fatos-geradores-da-b6833ea3')) {
    assert.ok(body.includes('quatro novos grupos de operações'), 'Página da NFS-e sem título esperado.');
    assert.ok(body.includes('99.03'), 'Página da NFS-e não lista os códigos anunciados.');
  }
  return { path, status: response.status };
});
console.log('APROVADO: ' + paginasPublicas.length + ' páginas públicas responderam HTTP 200 com idioma, SEO, canonical, navegação, conteúdo principal e rodapé.');
if (verificarSiteCompleto) {
  const centralResponse = await fetch(new URL('/central-fiscal', siteOrigin), {
    headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(centralResponse.status, 200, 'Central Fiscal indisponível.');
  const centralHtml = await centralResponse.text();
  const linksInternos = [...centralHtml.matchAll(/href=["']([^"']+)["']/gi)]
    .map((match) => match[1])
    .filter((href) => href.startsWith('/') && !href.startsWith('//'))
    .map((href) => new URL(href, siteOrigin))
    .filter((url) => url.origin === siteOrigin)
    .map((url) => url.pathname)
    .filter((path, index, paths) => paths.indexOf(path) === index);
  const verificacoesLinks = [];
  for (const path of linksInternos) {
    let response = null;
    for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
      response = await fetch(new URL(path, siteOrigin), {
        headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 200) break;
      if (tentativa < 3) await new Promise((resolve) => setTimeout(resolve, tentativa * 1200));
    }
    assert.equal(response?.status, 200,
      'Link interno da Central Fiscal indisponível após 3 tentativas: ' + path + ' (HTTP ' + response?.status + ')');
    verificacoesLinks.push(path);
  }
  console.log('APROVADO: ' + verificacoesLinks.length + ' destinos internos da Central Fiscal responderam HTTP 200.');
}
if (verificarSiteCompleto) {
  const dossieResponse = await fetch(new URL('/ferramentas/dossie-pesquisa', siteOrigin), {
    headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(dossieResponse.status, 200, 'Dossiê de Pesquisa Fiscal indisponível.');
  const dossieHtml = await dossieResponse.text();
  assert.match(dossieHtml, /Dossiê de Pesquisa Fiscal/i);
  assert.match(dossieHtml, /não armazena perguntas, histórico,\s*XML, CSV, SPED, dados pessoais/i);
  assert.match(dossieHtml, /armazenamento local deste navegador/i);
  assert.match(dossieHtml, /Exportar JSON/i);
  assert.match(dossieHtml, /Importar JSON/i);
  const scriptsDossie = [...dossieHtml.matchAll(/src=["']([^"']+\.js)["']/gi)].map((match) => match[1]);
  const bundlesDossie = await Promise.all(scriptsDossie.map(async (src) => {
    const url = new URL(src, siteOrigin);
    if (url.origin !== siteOrigin) return '';
    const response = await fetch(url, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15000) });
    return response.ok ? response.text() : '';
  }));
  assert.ok(bundlesDossie.some((bundle) => bundle.includes('Copiar referência')),
    'A ação Copiar referência não foi encontrada nos scripts publicados do Dossiê.');
  
}

const fontesResponse = await fetch(new URL('/fontes-e-tabelas', siteOrigin), {
  headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
  signal: AbortSignal.timeout(20000),
});
assert.equal(fontesResponse.status, 200, 'Página de fontes e tabelas indisponível.');
const fontesHtml = await fontesResponse.text();
assert.match(fontesHtml, /Ajuste SINIEF 39\/2025/i, 'Ajuste SINIEF 39/2025 não aparece na página pública de fontes.');
assert.match(fontesHtml, /Decreto.{0,20}47\.809\/2026/i, 'Decreto SEFAZ-PB 47.809/2026 não aparece no registro público.');
assert.match(fontesHtml, /Guia Prático EFD ICMS\/IPI/i, 'Referência atual do SPED não aparece no registro público.');
assert.match(fontesHtml, /NFS-e/i, 'Referência da NFS-e não aparece no registro público.');
assert.match(fontesHtml, /não integrada|não está integrada/i, 'Limitação de integração das tabelas não está explícita.');
assert.match(fontesHtml, /sefaz\.pb\.gov\.br/i, 'Link oficial estadual do CFOP não aparece no registro público.');
console.log('APROVADO: página de fontes publica CFOP, SPED e NFS-e com limitações explícitas.');

const assistantResponse = await fetch(new URL('/ferramentas/assistente-fiscal', siteOrigin), {
  headers: { 'cache-control': 'no-cache', 'user-agent': 'WLF-Public-Site-Smoke/1.0' },
  signal: AbortSignal.timeout(20000),
});
assert.equal(assistantResponse.status, 200, 'Assistente Fiscal indisponível.');
const assistantHtml = await assistantResponse.text();
assert.match(assistantHtml, /pesquisa pública externa é separada, opcional e só ocorre mediante autorização específica/i, 'A autorização específica para pesquisa externa deve estar explícita na Pesquisa Tributária.');
assert.match(assistantHtml, /pesquisa pública externa/i, 'Pesquisa externa opcional não está descrita na Pesquisa Tributária.');
assert.match(assistantHtml, /arquivos \(XML, CSV e SPED\) permanecem neste navegador por padrão e não são armazenados nem transmitidos/i, 'O processamento local e a não transmissão de arquivos devem estar explícitos na Pesquisa Tributária.');
assert.match(assistantHtml, /data-model-router-panel/, 'O painel de estado do roteador deve estar presente.');
assert.doesNotMatch(assistantHtml, /data-assistente-ia-consentimento|data-assistente-ia-gerar/, 'A interface não pode oferecer geração sem provedor autorizado.');
assert.match(assistantHtml, /inferência generativa está bloqueada por política/i, 'A página deve informar o bloqueio da inferência.');
assert.doesNotMatch(assistantHtml, /PUBLIC_IA_ENABLED|PUBLIC_IA_ENDPOINT|AI_PUBLIC_ENABLED|AI_MODEL|AI_API_KEY|API_KEY\s*[:=]|sk-[A-Za-z0-9]{20,}/i, 'Configuração interna ou possível segredo apareceu no HTML público.');
console.log('APROVADO: Pesquisa Tributária publica consentimento separado da IA e não expõe configurações/segredos.');


const preflight = await fetch(endpointPesquisa, {
  method: 'OPTIONS',
  headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' },
  signal: AbortSignal.timeout(15000),
});
assert.equal(preflight.status, 204, 'CORS preflight falhou.');
assert.equal(preflight.headers.get('access-control-allow-origin'), origin);

const get = await fetch(endpointPesquisa, { method: 'GET', headers: { origin }, signal: AbortSignal.timeout(15000) });
assert.equal(get.status, 405, 'Worker não rejeitou GET.');

let statusAttempts = 0;
const statusResponse = await fetchWithRetry(
  endpointStatus,
  () => ({
    method: 'GET',
    headers: { origin, 'cache-control': 'no-cache', accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  }),
  {
    // Cloudflare can briefly serve the previous Worker version from an edge
    // immediately after deploy. Retry 404 only for this versioned status route;
    // 401/403, 5xx and policy mismatches are never converted into success; exhausted network retries also fail the smoke.
    fetchImpl: async (url, options) => {
      statusAttempts += 1;
      const response = await fetch(url, options);
      if (response.status === 404) {
        console.warn('[Worker propagation] Model Router status returned HTTP 404 on attempt '
          + statusAttempts + '; retrying within the bounded propagation window.');
      }
      return response;
    },
    attempts: 10,
    baseDelayMs: 500,
    maxDelayMs: 5000,
    retryStatuses: [404],
  },
);
if (statusResponse.status !== 200) {
  const bodyPreview = (await statusResponse.clone().text()).replace(/\s+/g, ' ').slice(0, 300);
  console.error('[Worker status diagnostic]', JSON.stringify({
    attempts: statusAttempts,
    status: statusResponse.status,
    contentType: statusResponse.headers.get('content-type'),
    server: statusResponse.headers.get('server'),
    cfRay: statusResponse.headers.get('cf-ray'),
    bodyPreview,
  }));
}
assert.equal(statusResponse.status, 200,
  'Endpoint de status do Model Router indisponível após ' + statusAttempts
  + ' tentativas na janela de propagação; HTTP ' + statusResponse.status + '.');
const statusPayload = await statusResponse.json();
assert.equal(statusPayload.protocol, 'WLF-ROUTER/1.0');
assert.equal(statusPayload.router.enabled, false);
assert.equal(statusPayload.router.costCeilingMicros, 0);
assert.equal(statusPayload.router.authorizedProviderCount, 0);
assert.equal(statusPayload.router.configuredProviderCount, 0);
assert.equal(statusPayload.router.budgetStoreConfigured, false);
assert.equal(statusPayload.inference.modelRouterFlagEnabled, false);
assert.equal(statusPayload.inference.configuredCostCeilingMicros, 0);
assert.equal(statusPayload.inference.publicRouteEnabled, false);
assert.equal(statusPayload.inference.groqFallbackEnabled, false);
const iaGet = await fetch(endpointIa, { method: 'GET', headers: { origin }, signal: AbortSignal.timeout(15000) });
assert.equal(iaGet.status, 405, 'Worker não rejeitou GET na rota de IA.');

const iaSemConsentimento = await fetch(endpointIa, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify({ consentimento: false, pergunta: 'Explique o IBS', trechos: [] }),
  signal: AbortSignal.timeout(15000),
});
const iaSemConsentimentoBody = await iaSemConsentimento.text();
assert.equal(iaSemConsentimento.status, 503, 'A rota de inferência deve permanecer bloqueada.');
assert.match(iaSemConsentimentoBody, /resposta_ia_desativada/);
assert.equal(iaSemConsentimentoBody.includes('Explique o IBS'), false, 'Erros não devem devolver a pergunta enviada.');


const rotaGenerativa = await fetch(endpoint, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify({ pergunta: 'SENTINELA_CONFIDENCIAL_TESTE' }),
  signal: AbortSignal.timeout(15000),
});
assert.equal(rotaGenerativa.status, 404, 'A antiga rota generativa deve ter sido removida do Worker.');
assert.equal(await rotaGenerativa.text().then((body) => body.includes('SENTINELA_CONFIDENCIAL_TESTE')), false);

const searchResponse = await fetch(endpointPesquisa, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin },
  body: JSON.stringify({ consentimento: true, consulta: 'Lei Complementar 214/2025 IBS CBS texto oficial' }),
  signal: AbortSignal.timeout(45000),
});
const searchBody = await searchResponse.text();
assert.equal(searchResponse.status, 200, 'A pesquisa pública não respondeu HTTP 200: ' + searchBody.slice(0, 600));
const searchData = JSON.parse(searchBody);
assert.equal(searchData.pesquisaExecutada, true);
assert.ok(typeof searchData.consultadoEm === 'string' && !Number.isNaN(Date.parse(searchData.consultadoEm)), 'A pesquisa deve informar quando a consulta foi executada.');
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
console.log('APROVADO: pesquisa externa real retornou fontes HTTPS permitidas, sem usar o modelo generativo.');

console.log('APROVADO: Worker rejeita POST sem chamar o provedor.');
console.log('RESULTADO: CONSULTA LOCAL; ARQUIVOS LOCAIS; PESQUISA EXTERNA CONSENTIDA; MODEL ROUTER SEM PROVEDORES; INFERÊNCIA BLOQUEADA; ROTAS GENÉRICAS BLOQUEADAS.');
