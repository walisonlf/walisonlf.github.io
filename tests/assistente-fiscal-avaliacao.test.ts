import test from 'node:test';
import assert from 'node:assert/strict';
import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import { buscarNaBase } from '../src/lib/assistente-fiscal.ts';

/**
 * Golden set de avaliação baseado em perguntas fiscais reais e documentos
 * públicos já incorporados à base WLF. Este arquivo existe apenas em tests/;
 * nunca é importado pelo site nem pela base operacional.
 *
 * A relevância é julgada por IDs de documentos previamente definidos após
 * conferência das fontes oficiais listadas em cada caso.
 */
const CASOS_POSITIVOS = [
  {
    pergunta: 'O que é o IBS e qual é sua competência?',
    idFonteEsperada: 'reforma-tributo-ibs',
    idsRelevantes: ['reforma-tributo-ibs', 'glossario-ibs', 'reforma-pergunta-1'],
    dominioFonte: 'planalto.gov.br',
    urlFonteEsperada: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  },
  {
    pergunta: 'O que significa cClassTrib no cadastro fiscal do IBS e da CBS?',
    idFonteEsperada: 'guia-guia-cadastro-fiscal-visao',
    idsRelevantes: ['guia-guia-cadastro-fiscal-visao', 'guia-guia-cadastro-fiscal-secao-3', 'guia-guia-cadastro-fiscal-secao-2', 'glossario-cclasstrib'],
    dominioFonte: 'dfe-portal.svrs.rs.gov.br',
    urlFonteEsperada: 'https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria',
  },
  {
    pergunta: 'Como o split payment afeta o fluxo de caixa e o capital de giro?',
    idFonteEsperada: 'guia-guia-split-payment-visao',
    idsRelevantes: ['guia-guia-split-payment-visao', 'guia-guia-split-payment-secao-4', 'guia-guia-split-payment-secao-1', 'glossario-split-payment'],
    dominioFonte: 'planalto.gov.br',
    urlFonteEsperada: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  },
  {
    pergunta: 'Como funciona o DIFAL em uma venda interestadual para consumidor final não contribuinte?',
    idFonteEsperada: 'glossario-difal',
    idsRelevantes: ['glossario-difal'],
    dominioFonte: 'planalto.gov.br',
    urlFonteEsperada: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp190.htm',
  },
  {
    pergunta: 'Quais são os indicadores e a vigência do código cCredPres 4?',
    idFonteEsperada: 'credito-presumido-4',
    idsRelevantes: ['credito-presumido-4'],
    dominioFonte: 'dfe-portal.svrs.rs.gov.br',
    urlFonteEsperada: 'https://dfe-portal.svrs.rs.gov.br/CFF/TabelaCreditoPresumido',
  },
  {
    pergunta: 'Como funciona o recolhimento estimado de CBS e IBS no Ato Conjunto RFB/CGIBS nº 15/2026?',
    idFonteEsperada: 'reforma-ato-transitorio-2027',
    idsRelevantes: ['reforma-ato-transitorio-2027'],
    dominioFonte: 'normas.receita.fazenda.gov.br',
    urlFonteEsperada: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=155141',
  },
  {
    pergunta: 'Quando entram em produção os campos e as regras de validação do Imposto Seletivo na NT 2026.013?',
    idFonteEsperada: 'reforma-nt-2026-013-imposto-seletivo',
    idsRelevantes: ['reforma-nt-2026-013-imposto-seletivo', 'reforma-tributo-is', 'glossario-imposto-seletivo'],
    dominioFonte: 'nfe.fazenda.gov.br',
    urlFonteEsperada: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=BEIigWk%2BJUg%3D',
  },
] as const;

const CASOS_RECUSA = [
  'Qual é a dose diária recomendada de vitamina D para adultos?',
  'Qual a taxa de inflação projetada para o Japão em 2027?',
  'Como calcular a distância orbital entre Marte e Júpiter?',
] as const;

function dominio(url: string): string {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
}

test('avaliação real: mede recall@3, MRR, cobertura de fonte e ruído contextual do grafo', () => {
  // Sem notícias artificiais: usa a base versionada real disponível no módulo.
  const base = montarBaseAssistente();
  const ranking: Array<{ pergunta: string; rank: number; topIds: string[] }> = [];
  let hits = 0;
  let reciprocalRank = 0;
  let relevantesNoTop3 = 0;
  let totalRecuperados = 0;
  let fontesVerificaveis = 0;
  let grafoTotal = 0;
  let grafoComTermoDaPergunta = 0;

  for (const caso of CASOS_POSITIVOS) {
    const resultado = buscarNaBase(caso.pergunta, base, { limite: 3 });
    console.log('[WLF case]', JSON.stringify({ pergunta: caso.pergunta, encontrou: resultado.encontrou, entradas: resultado.entradas.map((entrada) => ({ id: entrada.id, origem: entrada.origemRecuperacao, correspondencias: entrada.correspondencias, relacoes: entrada.relacoes })), fontes: resultado.fontes }));
    const idsRelevantes = caso.idsRelevantes as readonly string[];
    const rank = resultado.entradas.findIndex((entrada) =>
      idsRelevantes.includes(entrada.id),
    );
    relevantesNoTop3 += resultado.entradas.filter((entrada) => idsRelevantes.includes(entrada.id)).length;
    totalRecuperados += resultado.entradas.length;
    ranking.push({
      pergunta: caso.pergunta,
      rank: rank < 0 ? 0 : rank + 1,
      topIds: resultado.entradas.map((entrada) => entrada.id),
    });

    if (rank >= 0) {
      hits += 1;
      reciprocalRank += 1 / (rank + 1);
    }

    const esperada = base.find((entrada) => entrada.id === caso.idFonteEsperada);
    assert.ok(esperada, 'ID de relevância não existe na base: ' + caso.idsRelevantes.join(','));
    assert.equal(resultado.encontrou, true, 'recusou pergunta fiscal coberta: ' + caso.pergunta);
    assert.ok(rank >= 0, 'documento relevante ausente do top 3: ' + caso.pergunta);
    assert.ok(esperada.fonteOficial, 'documento esperado sem fonte oficial: ' + esperada.id);
    assert.equal(
      dominio(esperada.fonteOficial.url),
      caso.dominioFonte,
      'domínio oficial mudou; revisar golden set: ' + esperada.id,
    );
    assert.equal(
      esperada.fonteOficial.url,
      caso.urlFonteEsperada,
      'fonte específica mudou; revisar golden set: ' + esperada.id,
    );
    assert.ok(
      resultado.fontes.some((fonte) => fonte.url === esperada.fonteOficial!.url),
      'fonte do documento relevante não foi apresentada: ' + caso.pergunta,
    );
    fontesVerificaveis += 1;

    for (const entrada of resultado.entradas.filter((item) => item.origemRecuperacao === 'grafo')) {
      grafoTotal += 1;
      const relacoes = (entrada.relacoes ?? []).join(' ').toLowerCase();
      const termosDaPergunta = ['ibs', 'cbs', 'difal', 'cclasstrib', 'split payment', 'ccredpres', 'imposto seletivo', 'nt 2026.013'];
      if (termosDaPergunta.some((termo) => relacoes.includes(termo) && caso.pergunta.toLowerCase().includes(termo))) {
        grafoComTermoDaPergunta += 1;
      }
    }
  }

  const recallAt3 = hits / CASOS_POSITIVOS.length;
  const mrr = reciprocalRank / CASOS_POSITIVOS.length;
  const precisionAt3 = totalRecuperados === 0 ? 0 : relevantesNoTop3 / totalRecuperados;
  const sourceCoverage = fontesVerificaveis / CASOS_POSITIVOS.length;
  const graphTermPrecision = grafoTotal === 0 ? 1 : grafoComTermoDaPergunta / grafoTotal;

  console.log('[WLF retrieval-eval]', JSON.stringify({
    corpus: 'montarBaseAssistente() sem notícias fixture',
    positiveCases: CASOS_POSITIVOS.length,
    recallAt3: Number(recallAt3.toFixed(3)),
    precisionAt3: Number(precisionAt3.toFixed(3)),
    mrr: Number(mrr.toFixed(3)),
    exactOfficialSourceCoverage: Number(sourceCoverage.toFixed(3)),
    graphContextCount: grafoTotal,
    graphContextWithQueryTerm: grafoComTermoDaPergunta,
    graphQueryTermPrecision: Number(graphTermPrecision.toFixed(3)),
    ranking,
  }));

  assert.equal(recallAt3, 1, 'recall@3 deve cobrir todos os casos positivos');
  assert.ok(precisionAt3 >= 0.7, 'precision@3 abaixo do mínimo de relevância: ' + precisionAt3);
  assert.equal(mrr, 1, 'o documento mais relevante deve ocupar a primeira posição');
  assert.equal(sourceCoverage, 1, 'nem todos os casos apresentaram a URL oficial específica');
  assert.equal(graphTermPrecision, 1, 'o contexto do grafo não deve trazer relação sem termo da pergunta');
});

test('avaliação real: recusa perguntas sem cobertura fiscal verificável', () => {
  const base = montarBaseAssistente();
  let recusasCorretas = 0;

  for (const pergunta of CASOS_RECUSA) {
    const resultado = buscarNaBase(pergunta, base);
    console.log('[WLF refusal case]', JSON.stringify({ pergunta, encontrou: resultado.encontrou, entradas: resultado.entradas.map((entrada) => ({ id: entrada.id, titulo: entrada.titulo, correspondencias: entrada.correspondencias, origem: entrada.origemRecuperacao })), fontes: resultado.fontes }));
    assert.equal(resultado.encontrou, false, 'falso positivo em pergunta fora da base: ' + pergunta);
    assert.equal(resultado.entradas.length, 0);
    assert.equal(resultado.fontes.length, 0);
    assert.ok(resultado.motivoRecusa, 'recusa sem motivo explícito: ' + pergunta);
    recusasCorretas += 1;
  }

  const taxaRecusaCorreta = recusasCorretas / CASOS_RECUSA.length;
  console.log('[WLF refusal-eval]', JSON.stringify({
    refusalCases: CASOS_RECUSA.length,
    correctRefusals: recusasCorretas,
    correctRefusalRate: Number(taxaRecusaCorreta.toFixed(3)),
    falseAccepts: CASOS_RECUSA.length - recusasCorretas,
  }));
  assert.equal(taxaRecusaCorreta, 1);
});
