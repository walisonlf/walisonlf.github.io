import assert from 'node:assert/strict';
import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import { buscarNaBase } from '../src/lib/assistente-fiscal.ts';

const token = process.env.AI_SMOKE_TOKEN ?? '';
const endpoint = process.env.AI_SMOKE_ENDPOINT
  ?? 'https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev/__ai_smoke';
const origin = 'https://wlfsolucoesfiscais.online';
const model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const preflight = process.argv.includes('--preflight');

const casos = [
  { id: 'ec132', pergunta: 'O que mudou com a EC 132/2023?', ids: ['glossario-ec-132'], esperado: ['EC 132', 'Emenda Constitucional'] },
  { id: 'lc214', pergunta: 'O que regulamenta a LC 214/2025?', ids: ['glossario-lc-214'], esperado: ['LC 214', 'Lei Complementar 214'] },
  { id: 'lc227', pergunta: 'Qual é o papel da LC 227/2026?', ids: ['glossario-lc-227'], esperado: ['LC 227', 'Comitê Gestor', 'Comite Gestor'] },
  { id: 'ibs', pergunta: 'O que é o IBS?', ids: ['reforma-tributo-ibs', 'glossario-ibs'], esperado: ['IBS', 'Bens e Serviços'] },
  { id: 'cbs', pergunta: 'O que é a CBS?', ids: ['reforma-tributo-cbs', 'glossario-cbs'], esperado: ['CBS', 'Contribuição sobre Bens e Serviços'] },
  { id: 'imposto-seletivo', pergunta: 'O que é o Imposto Seletivo?', ids: ['reforma-tributo-is', 'glossario-imposto-seletivo'], esperado: ['Imposto Seletivo', 'seletivo'] },
  { id: 'split-payment', pergunta: 'Como funciona o split payment?', ids: ['glossario-split-payment'], esperado: ['split payment', 'pagamento'] },
  { id: 'cclasstrib', pergunta: 'O que é cClassTrib?', ids: ['glossario-cclasstrib'], esperado: ['cClassTrib', 'classificação'] },
  { id: 'cgibs', pergunta: 'O que é o CGIBS?', ids: ['glossario-cgibs'], esperado: ['CGIBS', 'Comitê Gestor', 'Comite Gestor'] },
  { id: 'nao-cumulatividade', pergunta: 'O que é não cumulatividade?', ids: ['glossario-nao-cumulatividade'], esperado: ['cumulatividade'] },
  { id: 'creditos', pergunta: 'O que são créditos tributários?', ids: ['glossario-creditos-tributarios'], esperado: ['crédito', 'créditos'] },
  { id: 'transicao', pergunta: 'Como será a transição tributária?', ids: ['glossario-transicao'], esperado: ['transição', 'transicao'] },
  { id: 'cashback', pergunta: 'O que é cashback tributário?', ids: ['glossario-cashback'], esperado: ['cashback'] },
  { id: 'difal', pergunta: 'Como funciona o DIFAL?', ids: ['glossario-difal'], esperado: ['DIFAL', 'diferencial de alíquota'] },
  { id: 'icms-st', pergunta: 'O que é ICMS-ST?', ids: ['glossario-icms-st'], esperado: ['ICMS-ST', 'substituição tributária'] },
  { id: 'icms', pergunta: 'O que é ICMS?', ids: ['glossario-icms'], esperado: ['ICMS'] },
  { id: 'iss', pergunta: 'O que é ISS?', ids: ['glossario-iss'], esperado: ['ISS'] },
  { id: 'pis-cofins', pergunta: 'O que são PIS e COFINS?', ids: ['glossario-pis-cofins'], esperadoTodos: ['PIS', 'COFINS'] },
  { id: 'sped', pergunta: 'O que é SPED?', ids: ['glossario-sped'], esperado: ['SPED'] },
  { id: 'efd', pergunta: 'O que é EFD?', ids: ['glossario-efd'], esperado: ['EFD'] },
  { id: 'ncm', pergunta: 'O que é NCM?', ids: ['glossario-ncm'], esperado: ['NCM'] },
  { id: 'cest', pergunta: 'Para que serve o CEST?', ids: ['glossario-cest'], esperado: ['CEST'] },
  { id: 'cfop', pergunta: 'O que é CFOP?', ids: ['glossario-cfop'], esperado: ['CFOP'] },
  { id: 'cst', pergunta: 'O que é CST?', ids: ['glossario-cst'], esperado: ['CST'] },
  { id: 'nfe', pergunta: 'O que é NF-e?', ids: ['glossario-nfe'], esperado: ['NF-e', 'Nota Fiscal Eletrônica'] },
  { id: 'nfce', pergunta: 'O que é NFC-e?', ids: ['glossario-nfce'], esperado: ['NFC-e', 'Nota Fiscal de Consumidor'] },
  { id: 'nfse', pergunta: 'O que é NFS-e?', ids: ['glossario-nfse'], esperado: ['NFS-e', 'Nota Fiscal de Serviço'] },
  { id: 'simples', pergunta: 'O que é Simples Nacional?', ids: ['glossario-simples-nacional'], esperado: ['Simples Nacional'] },
  { id: 'lucro-real', pergunta: 'O que é Lucro Real?', ids: ['glossario-lucro-real'], esperado: ['Lucro Real'] },
  { id: 'lucro-presumido', pergunta: 'O que é Lucro Presumido?', ids: ['glossario-lucro-presumido'], esperado: ['Lucro Presumido'] },
];

function normalizar(texto) {
  return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function trechoPublico(entrada) {
  const href = entrada.fonteUrl;
  const fonteUrl = /^https:\/\/\S+$/i.test(href)
    ? href
    : /^\/(?!\/)/.test(href)
      ? new URL(href, 'https://wlfsolucoesfiscais.online').href
      : 'https://wlfsolucoesfiscais.online/';
  return {
    id: entrada.id,
    titulo: entrada.titulo,
    texto: entrada.texto,
    tipo: entrada.tipo,
    data: entrada.data,
    fonteNome: entrada.fonteNome,
    fonteUrl,
  };
}
async function aguardar(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

const base = montarBaseAssistente();
const preparados = casos.map((caso) => {
  const resultado = buscarNaBase(caso.pergunta, base, { limite: 6 });
  const idsEncontrados = (resultado.entradas ?? []).map((entrada) => entrada.id);
  const esperadoEncontrado = caso.ids.some((id) => idsEncontrados.includes(id));
  assert.ok(
    resultado.encontrou && esperadoEncontrado,
    'Busca local não recuperou a referência esperada para ' + caso.id
      + '. IDs retornados: ' + idsEncontrados.join(', '),
  );
  const trechos = resultado.entradas.slice(0, 6).map(trechoPublico);
  assert.ok(trechos.length > 0 && trechos.length <= 6);
  return { caso, trechos, idsSelecionados: trechos.map((item) => item.id) };
});

if (preflight) {
  console.log('PRÉ-AVALIAÇÃO APROVADA: ' + preparados.length + '/' + casos.length + ' perguntas recuperam as referências esperadas na base local WLF.');
  process.exit(0);
}
assert.ok(token, 'Token temporário do smoke não foi fornecido.');

const resultados = [];
for (let indice = 0; indice < preparados.length; indice += 1) {
  const { caso, trechos, idsSelecionados } = preparados[indice];
  const payload = {
    pergunta: caso.pergunta,
    trechos,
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
    if (response.status === 404 && tentativa < 11) {
      await aguardar(1000);
      continue;
    }
    // Workers AI pode devolver falha transitória de rede/capacidade. Repetimos
    // apenas erros 502/503/504, com espera progressiva; erros funcionais não
    // são mascarados e continuam falhando imediatamente.
    if ([502, 503, 504].includes(response.status) && tentativa < 3) {
      console.warn('Falha transitória HTTP ' + response.status + ' em ' + caso.id + '; nova tentativa ' + (tentativa + 1) + '/3.');
      await aguardar(1500 * (tentativa + 1));
      continue;
    }
    break;
  }

  assert.equal(
    response.status,
    200,
    'Caso ' + caso.id + ' falhou. HTTP ' + response.status
      + '; erro=' + String(data?.erro ?? 'resposta_invalida')
      + '; detalhe=' + String(data?.detalhe ?? '')
      + '; motivoValidacao=' + String(data?.motivoValidacao ?? '')
      + '; diagnostico=' + JSON.stringify(data?.diagnostico ?? null),
  );
  assert.ok(data && typeof data === 'object' && data.resposta && typeof data.resposta === 'object');
  assert.equal(data.modelo, model);
  assert.equal(typeof data.resposta.resposta, 'string');
  assert.ok(data.resposta.resposta.trim().length >= 20);
  assert.ok(!/^[\\s:;,.–—-]/.test(data.resposta.resposta), 'Resposta começa com pontuação solta em ' + caso.id);
  assert.ok(!/^(?:the|this|these|those|which|what|it is|is a|are a)\\b/i.test(data.resposta.resposta.trim()), 'Resposta começou em inglês em ' + caso.id + ': ' + data.resposta.resposta);
  assert.ok(!/^(?:A\\s+(?:SPED|CFOP|CST|CEST|cClassTrib|IBS|PIS)|A\\s+cashback\\s+tributário|O\\s+(?:CBS|EFD|NCM|COFINS))\\b/i.test(data.resposta.resposta.trim()), 'Resposta com artigo incompatível com a sigla/conceito em ' + caso.id + ': ' + data.resposta.resposta);
  assert.ok(!/^(?:the|this|these|those|which|what|it is|is a|are a)\\b/i.test(data.resposta.resposta.trim()), 'Resposta começou em inglês em ' + caso.id + ': ' + data.resposta.resposta);
  assert.ok(!/^(?:a pergunta atual busca entender|a pergunta trata de)\\b/i.test(data.resposta.resposta.trim()), 'Resposta começou com metatexto genérico em ' + caso.id);
  assert.ok(!/\\ba cashback tributário\\b/i.test(data.resposta.resposta), 'Gênero gramatical incorreto em ' + caso.id);
  assert.ok(!/\\bé regulamentada por suas próprias regras\\b/i.test(data.resposta.resposta), 'Resposta circular em ' + caso.id);
  assert.ok(Array.isArray(data.resposta.fontes));
  assert.ok(data.resposta.fontes.some((id) => idsSelecionados.includes(id)), 'Sem citação de fonte selecionada em ' + caso.id);
  assert.equal(data.resposta.validacaoHumana, true);
  assert.equal(data.pesquisaExterna, false);
  assert.deepEqual(data.fontesExternas, []);
  assert.equal(data.documentoRecebido, null);

  const respostaNormalizada = normalizar(data.resposta.resposta);
  if (caso.esperado) {
    assert.ok(
      caso.esperado.some((termo) => respostaNormalizada.includes(normalizar(termo))),
      'Resposta sem o conceito esperado em ' + caso.id + ': ' + data.resposta.resposta,
    );
  }
  if (caso.esperadoTodos) {
    for (const termo of caso.esperadoTodos) {
      assert.ok(respostaNormalizada.includes(normalizar(termo)), 'Resposta sem ' + termo + ' em ' + caso.id);
    }
  }

  resultados.push({
    id: caso.id,
    duracaoMs: data.duracaoMs,
    certeza: data.resposta.certeza,
    uso: data.uso ?? null,
    fontes: data.resposta.fontes,
    resposta: data.resposta.resposta.replace(/\s+/g, ' ').slice(0, 520),
  });
  console.log(JSON.stringify(resultados[resultados.length - 1]));
  if (indice < preparados.length - 1) await aguardar(500);
}

const mediaMs = Math.round(resultados.reduce((soma, item) => soma + Number(item.duracaoMs ?? 0), 0) / resultados.length);
const baixa = resultados.filter((item) => item.certeza === 'baixa').map((item) => item.id);
console.log('AVALIAÇÃO REAL CONCLUÍDA: ' + resultados.length + '/' + casos.length + ' casos; duração média ' + mediaMs + ' ms; certeza baixa: ' + (baixa.join(', ') || 'nenhuma') + '.');
assert.equal(resultados.length, 30);
