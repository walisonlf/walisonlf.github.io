import assert from 'node:assert/strict';

const endpoint = process.env.ASSISTANT_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev';
const modelEsperado = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const fonteLegal = {
  id: 'lc214-2025-ibs-cbs',
  titulo: 'Lei Complementar nº 214/2025 — texto compilado',
  texto: 'Art. 1º, inciso I: fica instituído o IBS, de competência compartilhada entre Estados, Municípios e Distrito Federal, nos termos do art. 156-A da Constituição Federal. Art. 14: a União fixa a alíquota da CBS; cada Estado e cada Município fixa sua alíquota do IBS; o Distrito Federal exerce as competências estadual e municipal.',
  tipo: 'legislacao',
  data: '2025-01-16',
  fonteNome: 'Planalto — Lei Complementar nº 214/2025 (texto compilado)',
  fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm',
};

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
    signal: AbortSignal.timeout(140000),
  });
  const texto = await response.text();
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw new Error(`${nome}: HTTP ${response.status}; resposta não JSON: ${texto.slice(0, 1000)}`);
  }
  if (!response.ok) {
    throw new Error(`${nome}: HTTP ${response.status}; erro=${dados.erro ?? 'desconhecido'}; detalhe=${dados.detalhe ?? ''}; statusProvedor=${dados.status ?? ''}; finish=${dados.finishReason ?? ''}; tokensEntrada=${dados.tokensEntrada ?? ''}; tokensSaida=${dados.tokensSaida ?? ''}; maxTokens=${dados.maxTokens ?? ''}; diagnostico=${JSON.stringify(dados.diagnostico ?? null)}`);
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
  for (const fonte of encontradas) {
    assert.ok(/^https:\/\//.test(fonte.url), `${nome}: fonte externa sem HTTPS`);
    assert.ok(
      ['conteúdo textual da página recuperado', 'título e resumo do índice de busca'].includes(fonte.fonteContexto),
      `${nome}: transparência do nível de recuperação da fonte ausente`,
    );
  }

  const idsRecebidos = new Set([fonteLegal.id, ...externas.map((fonte) => fonte.id)]);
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
const pagina = await fetch(origem + '/ferramentas/assistente-fiscal', {
  headers: { 'user-agent': 'WLF-Live-Assistant-Smoke/1.0' },
  signal: AbortSignal.timeout(20000),
});
assert.equal(pagina.status, 200, 'A página pública do Assistente não respondeu HTTP 200.');
const htmlPagina = await pagina.text();
assert.ok(htmlPagina.includes('data-assistente-historico'), 'A página pública não contém a área de conversa atualizada.');
assert.ok(htmlPagina.includes('Enviar pergunta'), 'A página pública não contém o formulário atualizado.');
console.log('APROVADO: página pública do Assistente respondeu HTTP 200.');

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
console.log('As duas consultas abaixo geram inferências reais e consomem tokens do provedor.');

const perguntaInicial = 'Com base no texto legal indicado e na legislação compilada vigente, explique a diferença entre IBS e CBS quanto à competência tributária e à fixação das alíquotas. Separe o que decorre expressamente da lei do que é explicação operacional. Responda em português brasileiro e cite as fontes em cada tópico.';
const primeira = await consultar('Consulta 1 — análise e pesquisa', {
  pergunta: perguntaInicial,
  trechos: [fonteLegal],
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
  trechos: [fonteLegal],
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
console.log('RESULTADO: DUAS INFERÊNCIAS REAIS APROVADAS.');
