import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { extrairResumoNFe } from '../src/lib/nfe-xml.ts';

// Teste real com o provedor externo: só roda quando houver autorização e
// contrato de tratamento de dados aprovados. Nunca é executado por npm test.
if (process.env.ALLOW_LIVE_NVIDIA_TESTS !== 'true') {
  throw new Error(
    'Teste real da NVIDIA desabilitado. Defina ALLOW_LIVE_NVIDIA_TESTS=true somente após aprovação formal e revisão do plano de reativação (docs/plano-reativacao-ia.md).',
  );
}

const endpoint = process.env.ASSISTANT_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev';
const modelEsperado = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
async function consultar(nome, payload) {
  const inicio = Date.now();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://wlfsolucoesfiscais.online',
      'user-agent': 'WLF-Live-Assistant-Smoke/1.0',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(170000),
  });
  const texto = await response.text();
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error(`${nome}: HTTP ${response.status}; resposta não JSON: ${texto.slice(0, 1000)}`);
  }
  if (!response.ok) {
    throw new Error(`${nome}: HTTP ${response.status}; erro=${dados.erro ?? 'desconhecido'}; detalhe=${dados.detalhe ?? ''}; statusProvedor=${dados.status ?? ''}; finish=${dados.finishReason ?? ''}; tokensEntrada=${dados.tokensEntrada ?? ''}; tokensSaida=${dados.tokensSaida ?? ''}; maxTokens=${dados.maxTokens ?? ''}; motivoValidacao=${dados.motivoValidacao ?? ''}; diagnostico=${JSON.stringify(dados.diagnostico ?? null)}`);
  }
  assert.ok(dados.resposta && typeof dados.resposta === 'object', `${nome}: resposta estruturada ausente`);
  assert.ok(typeof dados.resposta.resposta === 'string' && dados.resposta.resposta.trim().length >= 40, `${nome}: conclusão executiva vazia`);
  for (const campo of ['fundamentacao', 'aplicacaoPratica', 'pontosAtencao', 'informacoesPendentes', 'fontes']) {
    assert.ok(Array.isArray(dados.resposta[campo]), `${nome}: campo ${campo} inválido`);
  }
  assert.ok(dados.resposta.fundamentacao.length, `${nome}: fundamentação vazia`);
  assert.ok(dados.resposta.aplicacaoPratica.length, `${nome}: aplicação prática vazia`);
  assert.ok(dados.resposta.pontosAtencao.length, `${nome}: pontos de atenção vazios`);
  assert.ok(dados.resposta.fontes.length, `${nome}: nenhuma fonte citada`);
  assert.equal(dados.modelo, modelEsperado, `${nome}: modelo inesperado: ${dados.modelo}`);
  assert.ok(Number(dados.uso?.tokensEntrada) > 0, `${nome}: provedor não reportou tokens de entrada`);
  assert.ok(Number(dados.uso?.tokensSaida) > 0, `${nome}: provedor não reportou tokens de saída`);
  assert.ok(Number(dados.duracaoMs) > 0, `${nome}: duração de inferência ausente`);

  const externas = Array.isArray(dados.fontesExternas) ? dados.fontesExternas : [];
  const encontradas = Array.isArray(dados.fontesExternasEncontradas) ? dados.fontesExternasEncontradas : [];
  assert.equal(dados.pesquisaExterna, true, `${nome}: pesquisa externa não retornou resultado`);
  assert.ok(encontradas.length > 0, `${nome}: a busca externa real não recuperou fontes`);
  const resumoFontesEncontradas = encontradas.map((fonte) => ({
    nome: fonte.nome,
    host: new URL(fonte.url).hostname,
    recuperacao: fonte.fonteContexto,
  }));
  assert.ok(
    encontradas.some((fonte) => /(^|\.)gov\.br$/i.test(new URL(fonte.url).hostname)
      && fonte.fonteContexto === 'conteúdo textual da página recuperado'),
    `${nome}: nenhuma fonte oficial teve o texto da página recuperado. Fontes: ${JSON.stringify(resumoFontesEncontradas)}`,
  );
  for (const fonte of encontradas) {
    assert.ok(/^https:\/\//.test(fonte.url), `${nome}: fonte externa sem HTTPS`);
    assert.ok(
      ['conteúdo textual da página recuperado', 'título e resumo do índice de busca'].includes(fonte.fonteContexto),
      `${nome}: transparência do nível de recuperação da fonte ausente`,
    );
  }

  const idsRecebidos = new Set(externas.map((fonte) => fonte.id));
  assert.ok(dados.resposta.fontes.every((id) => idsRecebidos.has(id)), `${nome}: fonte citada não foi recebida`);
  for (const grupo of ['fundamentacao', 'aplicacaoPratica', 'pontosAtencao']) {
    for (const item of dados.resposta[grupo]) {
      assert.ok(Array.isArray(item.fontes) && item.fontes.length > 0, `${nome}: item em ${grupo} sem citação`);
      assert.ok(item.fontes.every((id) => dados.resposta.fontes.includes(id)), `${nome}: citação de ${grupo} não consta na lista raiz`);
    }
  }
  return { dados, totalMs: Date.now() - inicio };
}

function resumoHistorico(resposta) {
  return [
    resposta.resposta,
    ...resposta.fundamentacao.map((item) => item.titulo + ': ' + item.descricao),
    ...resposta.aplicacaoPratica.map((item) => item.acao + ': ' + item.detalhe),
    ...resposta.pontosAtencao.map((item) => 'Ponto de atenção: ' + item.descricao),
  ].join('\n').slice(0, 1500);
}

const origem = 'https://wlfsolucoesfiscais.online';
const marcadoresPagina = [
  'data-assistente-historico',
  'O que você precisa resolver?',
  'data-assistente-modo="pesquisa"',
  'data-assistente-modo="operacao"',
  'data-assistente-modo="reforma"',
  'Iniciar análise',
  'data-assistente-xml',
  'data-assistente-xml-autorizacao',
];
let pagina = null;
let htmlPagina = '';
let ultimoErroPagina = '';
for (let tentativa = 1; tentativa <= 12; tentativa += 1) {
  try {
    pagina = await fetch(origem + '/ferramentas/assistente-fiscal', {
      headers: {
        'user-agent': 'WLF-Live-Assistant-Smoke/1.0',
        'cache-control': 'no-cache',
      },
      signal: AbortSignal.timeout(20000),
    });
    htmlPagina = await pagina.text();
    const publicada = pagina.status === 200
      && marcadoresPagina.every((marcador) => htmlPagina.includes(marcador));
    if (publicada) break;
    ultimoErroPagina = 'HTTP ' + pagina.status + '; versão publicada ainda sem todos os marcadores da nova interface.';
  } catch (erro) {
    ultimoErroPagina = erro instanceof Error ? erro.message : 'falha de rede';
  }
  if (tentativa < 12) {
    console.log('Aguardando propagação do GitHub Pages: tentativa ' + tentativa + '/12.');
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
assert.ok(pagina && pagina.status === 200, 'A página pública do Assistente não respondeu HTTP 200. ' + ultimoErroPagina);
for (const marcador of marcadoresPagina) {
  assert.ok(htmlPagina.includes(marcador), 'A página pública ainda não contém o marcador: ' + marcador + '. ' + ultimoErroPagina);
}
console.log('APROVADO: página pública do Assistente respondeu HTTP 200 com a versão e os controles de XML publicados.');

const preflight = await fetch(endpoint, {
  method: 'OPTIONS',
  headers: {
    origin: origem,
    'access-control-request-method': 'POST',
    'access-control-request-headers': 'content-type',
  },
  signal: AbortSignal.timeout(15000),
});
assert.equal(preflight.status, 204, 'CORS preflight falhou.');
assert.equal(preflight.headers.get('access-control-allow-origin'), origem, 'CORS não autorizou o domínio público.');
console.log('APROVADO: CORS preflight real.');

const metodo = await fetch(endpoint, {
  method: 'GET',
  headers: { origin: origem },
  signal: AbortSignal.timeout(15000),
});
assert.equal(metodo.status, 405, 'O Worker não rejeitou GET como esperado.');
console.log('APROVADO: método HTTP não permitido rejeitado.');

const origemBloqueada = await fetch(endpoint, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://origin-nao-autorizada.example' },
  body: '{}',
  signal: AbortSignal.timeout(15000),
});
assert.equal(origemBloqueada.status, 403, 'O Worker aceitou uma origem não autorizada.');
console.log('APROVADO: origem não autorizada rejeitada.');

const payloadInvalido = await fetch(endpoint, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: origem },
  body: JSON.stringify({ locale: 'pt-BR', schemaVersao: 1, pergunta: 'xx', trechos: [] }),
  signal: AbortSignal.timeout(15000),
});
assert.equal(payloadInvalido.status, 400, 'O Worker não rejeitou um payload incompleto.');
console.log('APROVADO: validação real de payload inválido.');

console.log('TESTE REAL: Worker público → pesquisa web → NVIDIA → validação de fontes.');
console.log('Endpoint:', endpoint);
console.log('Modelo esperado:', modelEsperado);
console.log('Quatro consultas abaixo geram inferências reais e consomem tokens do provedor, incluindo análise de XML de teste.');

const perguntaInicial = 'Pesquise diretamente em atos normativos oficiais vigentes e explique a diferença entre IBS e CBS quanto à competência tributária e à fixação das alíquotas. Separe o que decorre expressamente da norma do que é explicação operacional. Responda em português brasileiro e cite as fontes em cada tópico.';
const primeira = await consultar('Consulta 1 — análise e pesquisa', {
  pergunta: perguntaInicial,
  trechos: [],
  historico: [],
  locale: 'pt-BR',
  schemaVersao: 1,
});
const texto1 = primeira.dados.resposta.resposta.toLowerCase();
assert.ok(texto1.includes('ibs') && texto1.includes('cbs'), 'Consulta 1: não comparou IBS e CBS.');
console.log('APROVADA — consulta real inicial.');
console.log('Modelo:', primeira.dados.modelo);
console.log('Tokens reportados pelo provedor:', JSON.stringify(primeira.dados.uso));
console.log('Inferência no Worker:', primeira.dados.duracaoMs, 'ms; ida e volta:', primeira.totalMs, 'ms');
console.log('Fontes externas reais:', primeira.dados.fontesExternasEncontradas.map((f) => ({ nome: f.nome, url: f.url, recuperacao: f.fonteContexto })));
console.log('Conclusão:', primeira.dados.resposta.resposta.slice(0, 700));

const perguntaComplementar = 'Considerando a diferença entre IBS e CBS explicada anteriormente, como funciona a fixação das alíquotas estaduais e municipais do IBS e qual é o papel do Distrito Federal?';
const segunda = await consultar('Consulta 2 — continuidade', {
  pergunta: perguntaComplementar,
  trechos: [],
  historico: [
    { role: 'user', content: perguntaInicial },
    { role: 'assistant', content: resumoHistorico(primeira.dados.resposta) },
  ],
  locale: 'pt-BR',
  schemaVersao: 1,
});
const texto2 = segunda.dados.resposta.resposta.toLowerCase();
assert.ok(texto2.includes('ibs'), 'Consulta 2: não retomou o IBS.');
assert.ok(/al[ií]quota|percentual/.test(texto2), 'Consulta 2: não tratou da fixação das alíquotas.');
console.log('APROVADA — consulta real de continuidade com histórico enviado.');
console.log('Modelo:', segunda.dados.modelo);
console.log('Tokens reportados pelo provedor:', JSON.stringify(segunda.dados.uso));
console.log('Inferência no Worker:', segunda.dados.duracaoMs, 'ms; ida e volta:', segunda.totalMs, 'ms');
console.log('Fontes externas reais:', segunda.dados.fontesExternasEncontradas.map((f) => ({ nome: f.nome, url: f.url, recuperacao: f.fonteContexto })));
console.log('Conclusão:', segunda.dados.resposta.resposta.slice(0, 700));
const perguntaEmpresarial = 'Analise os impactos da Reforma Tributária em 2027 para uma distribuidora no Lucro Real. Separe o que está confirmado na legislação do que depende de dados da empresa. Aborde créditos, formação de preço e margem, fluxo de caixa, contratos, cadastro fiscal, NCM/cClassTrib e parametrização do ERP. Termine com um plano de validação prático. Não invente alíquotas, créditos ou economias.';
const terceira = await consultar('Consulta 3 — cenário empresarial complexo', {
  pergunta: perguntaEmpresarial,
  trechos: [],
  historico: [
    { role: 'user', content: perguntaInicial },
    { role: 'assistant', content: resumoHistorico(primeira.dados.resposta) },
    { role: 'user', content: perguntaComplementar },
    { role: 'assistant', content: resumoHistorico(segunda.dados.resposta) },
  ],
  locale: 'pt-BR',
  schemaVersao: 1,
});
const conteudoEmpresarial = [
  terceira.dados.resposta.resposta,
  ...terceira.dados.resposta.fundamentacao.map((item) => item.descricao),
  ...terceira.dados.resposta.aplicacaoPratica.map((item) => item.acao + ' ' + item.detalhe),
  ...terceira.dados.resposta.pontosAtencao.map((item) => item.descricao),
  ...terceira.dados.resposta.informacoesPendentes,
].join(' ').toLowerCase();
const criteriosEmpresariais = [
  /distribuidora|distribui/,
  /cr[eé]dit/,
  /pre[cç]o|margem/,
  /caixa|capital de giro/,
  /erp|cadastro|cclasstrib|ncm/,
  /contrat/,
];
const criteriosAtendidos = criteriosEmpresariais.filter((criterio) => criterio.test(conteudoEmpresarial)).length;
assert.ok(criteriosAtendidos >= 3, 'Consulta 3: análise não abordou ao menos três dimensões empresariais solicitadas.');
assert.ok(terceira.dados.resposta.informacoesPendentes.length > 0, 'Consulta 3: não identificou dados empresariais necessários para concluir.');
console.log('APROVADA — consulta real de cenário empresarial complexo.');
console.log('Critérios empresariais atendidos:', criteriosAtendidos, '/', criteriosEmpresariais.length);
console.log('Tokens reportados pelo provedor:', JSON.stringify(terceira.dados.uso));
console.log('Inferência no Worker:', terceira.dados.duracaoMs, 'ms; ida e volta:', terceira.totalMs, 'ms');
console.log('Fontes oficiais recuperadas:', terceira.dados.fontesExternasEncontradas.map((f) => ({ nome: f.nome, url: f.url, recuperacao: f.fonteContexto })));
console.log('Conclusão:', terceira.dados.resposta.resposta.slice(0, 700));

const xmlTeste = await readFile(new URL('./fixtures/nfe-ficticia-55.xml', import.meta.url), 'utf8');
const documentoNFeTeste = extrairResumoNFe(xmlTeste);
assert.equal(documentoNFeTeste.modelo, '55');
assert.equal(documentoNFeTeste.quantidadeItens, 2);
assert.equal(documentoNFeTeste.gruposTributarios.length, 1);
const perguntaNFe = 'Analise o resumo extraído desta NF-e modelo 55. Identifique os dados efetivamente lidos, confira a consistência entre a soma dos itens e o total de produtos, examine NCM, CFOP, CST/cClassTrib e os valores de ICMS, PIS, COFINS, IPI, IBS e CBS que estiverem presentes. Separe leitura estrutural de validação legal; não conclua crédito ou irregularidade sem fundamento e dados suficientes. Informe o que o fiscal deve conferir.';
const quarta = await consultar('Consulta 4 — análise real de resumo XML NF-e', {
  pergunta: perguntaNFe,
  trechos: [],
  historico: [],
  documento: documentoNFeTeste,
  locale: 'pt-BR',
  schemaVersao: 1,
});
assert.equal(quarta.dados.documentoRecebido?.tipo, 'NFE_XML');
assert.equal(quarta.dados.documentoRecebido?.modelo, '55');
assert.equal(quarta.dados.documentoRecebido?.quantidadeItens, 2);
assert.equal(quarta.dados.documentoRecebido?.gruposTributariosEnviados, 1);
const conteudoNFe = [
  quarta.dados.resposta.resposta,
  ...quarta.dados.resposta.fundamentacao.map((item) => item.descricao),
  ...quarta.dados.resposta.aplicacaoPratica.map((item) => item.acao + ' ' + item.detalhe),
  ...quarta.dados.resposta.pontosAtencao.map((item) => item.descricao),
  ...quarta.dados.resposta.informacoesPendentes,
].join(' ').toLowerCase();
assert.ok(/ncm|cfop|icms|xml|nf-e/.test(conteudoNFe), 'Consulta 4: não analisou os dados fiscais extraídos da NF-e.');
assert.ok(/valida|confer|revis|document|xml/.test(conteudoNFe), 'Consulta 4: não indicou validação documental.');
console.log('APROVADA — inferência real com resumo estruturado de XML NF-e.');
console.log('Metadados recebidos pelo Worker:', quarta.dados.documentoRecebido);
console.log('Tokens reportados pelo provedor:', JSON.stringify(quarta.dados.uso));
console.log('Inferência no Worker:', quarta.dados.duracaoMs, 'ms; ida e volta:', quarta.totalMs, 'ms');
console.log('Fontes oficiais recuperadas:', quarta.dados.fontesExternasEncontradas.map((f) => ({ nome: f.nome, url: f.url, recuperacao: f.fonteContexto })));
console.log('Conclusão:', quarta.dados.resposta.resposta.slice(0, 700));
console.log('RESULTADO: QUATRO INFERÊNCIAS REAIS APROVADAS, INCLUINDO XML NF-e.');
