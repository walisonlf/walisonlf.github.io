import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import {
  buscarRelacionadosNoGrafo,
  construirGrafoConhecimento,
} from '../src/lib/assistente-grafo.ts';
import {
  buscarNaBase,
  selecionarContextoIa,
  type EntradaAssistente,
} from '../src/lib/assistente-fiscal.ts';

function documento(
  id: string,
  titulo: string,
  termos: string[],
  opcoes: Partial<EntradaAssistente> = {},
): EntradaAssistente {
  return {
    id,
    titulo,
    texto: 'Trecho público versionado para teste de recuperação contextual.',
    href: '/fontes-e-tabelas',
    fonteNome: 'Fonte pública de teste',
    fonteUrl: 'https://www.gov.br/receitafederal',
    tipo: 'regulamentacao',
    data: '2027-01-01',
    termos,
    ...opcoes,
  };
}

test('GraphRAG-Lite: página do Assistente alimenta o índice com a coleção real do Radar', () => {
  const pagina = readFileSync(
    new URL('../src/pages/ferramentas/assistente-fiscal.astro', import.meta.url),
    'utf8',
  );
  assert.match(pagina, /getCollection\('noticias'\)/);
  assert.match(pagina, /montarBaseAssistente\(\s*\{\s*noticias:\s*noticias\.map/);
  assert.match(pagina, /publicadoEm:\s*noticia\.data\.publicadoEm/);
  assert.match(pagina, /url:\s*noticia\.data\.url/);
});

test('GraphRAG-Lite: projeta a base WLF versionada real sem dados de demonstração', () => {
  const baseReal = montarBaseAssistente();
  const grafo = construirGrafoConhecimento(baseReal);

  assert.equal(grafo.versao, 'WLF-GRAPH/1');
  assert.equal(grafo.resumo.documentos, baseReal.length);
  assert.ok(grafo.resumo.termos > 0, 'a base real deve gerar nós de termos');
  assert.ok(grafo.resumo.fontes > 0, 'a base real deve gerar nós de fontes citadas');
  assert.equal(grafo.resumo.arestas, grafo.arestas.length);
  assert.ok(grafo.nos.some((no) => no.tipo === 'documento' && no.documentoId === 'reforma-visao-geral'));
  assert.ok(grafo.arestas.some((aresta) => aresta.de === 'doc:reforma-visao-geral'
    && aresta.tipo === 'INDEXED_BY_TERM' && aresta.evidencia === 'termos_cadastrados'));
  assert.ok(Object.isFrozen(grafo.nos));
  assert.ok(Object.isFrozen(grafo.arestas));
  assert.equal(grafo.nos.some((no) => no.tipo === 'termo' && no.rotulo.toLowerCase() === 'radar'), false);
});

test('GraphRAG-Lite: recupera documento relacionado por termo fiscal explicitamente indexado', () => {
  const base: EntradaAssistente[] = [
    documento('ato-2027', 'Ato 2027 sobre IBS', ['IBS', 'Ato 2027', 'Reforma Tributária'], {
      fonteOficial: { nome: 'Receita Federal', url: 'https://www.gov.br/receitafederal/ato-2027' },
    }),
    documento('orientacao-cadastro', 'Orientação cadastral para operações comerciais', ['IBS', 'Comércio'], {
      fonteOficial: { nome: 'CGIBS', url: 'https://www.cgibs.gov.br/orientacao-cadastro' },
    }),
    documento('guia-amplo', 'Guia geral da reforma', ['Reforma Tributária']),
    documento('assunto-distinto', 'Orientação sobre CBS', ['CBS']),
  ];

  const resultado = buscarNaBase('Ato 2027 IBS', base, { limite: 3 });
  const somenteDireto = buscarNaBase('Ato 2027 IBS', base, { limite: 1 });

  assert.equal(somenteDireto.entradas.length, 1);
  assert.equal(somenteDireto.entradas[0]?.id, 'ato-2027');
  assert.equal(somenteDireto.entradas[0]?.origemRecuperacao, 'lexical');
  assert.equal(resultado.encontrou, true);
  assert.equal(resultado.entradas[0]?.id, 'ato-2027');
  const relacionada = resultado.entradas.find((entrada) => entrada.id === 'orientacao-cadastro');
  assert.ok(relacionada, 'o grafo deve recuperar o documento conectado pelo termo IBS');
  assert.equal(relacionada.origemRecuperacao, 'grafo');
  assert.deepEqual(relacionada.relacoes, ['Termo fiscal indexado em comum: IBS']);
  assert.equal(resultado.entradas.some((entrada) => entrada.id === 'guia-amplo'), false,
    'o termo amplo Reforma Tributária não deve gerar expansão isolada');
  assert.equal(resultado.entradas.some((entrada) => entrada.id === 'assunto-distinto'), false);
  assert.match(resultado.resposta, /não implica vínculo jurídico/i);
});

test('GraphRAG-Lite: só conecta fontes pela mesma URL HTTPS exata', () => {
  const urlCompartilhada = 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm';
  const base = [
    documento('doc-a', 'Referência A', ['categoria ampla'], {
      fonteOficial: { nome: 'Planalto — LC 214/2025', url: urlCompartilhada },
    }),
    documento('doc-b', 'Referência B', ['outro assunto'], {
      fonteOficial: { nome: 'Planalto — LC 214/2025', url: urlCompartilhada },
    }),
    documento('doc-http', 'Referência insegura', ['IBS'], {
      fonteUrl: 'http://example.com/referencia',
      fonteOficial: undefined,
    }),
  ];

  const grafo = construirGrafoConhecimento(base);
  const relacionados = buscarRelacionadosNoGrafo(grafo, ['doc-a'], { limite: 3 });

  assert.equal(grafo.nos.filter((no) => no.tipo === 'fonte').some((no) => no.url?.startsWith('http://')), false);
  assert.equal(relacionados.length, 1);
  assert.equal(relacionados[0]?.documentoId, 'doc-b');
  assert.deepEqual(relacionados[0]?.relacoes, ['Fonte oficial citada em comum: Planalto — LC 214/2025']);
});

test('GraphRAG-Lite: não expande sem resultado lexical inicial e respeita limite e exclusões', () => {
  const base = [
    documento('doc-a', 'Ato 2027 sobre IBS', ['IBS', 'Ato 2027']),
    documento('doc-b', 'Orientação cadastral', ['IBS', 'Comércio']),
  ];
  const grafo = construirGrafoConhecimento(base);
  assert.deepEqual(buscarRelacionadosNoGrafo(grafo, [], { limite: 2 }), []);
  assert.deepEqual(buscarRelacionadosNoGrafo(grafo, ['doc-a'], { limite: 2, excluirIds: ['doc-b'] }), []);
  assert.equal(buscarRelacionadosNoGrafo(grafo, ['doc-a'], { limite: 99 }).length, 1);
});

test('GraphRAG-Lite: seleciona até um trecho contextual para IA, sem exceder quatro', () => {
  const entradas = [
    { ...documento('direto-1', 'Correspondência direta 1', ['IBS']), pontuacao: 15, correspondencias: ['ibs'], origemRecuperacao: 'lexical' as const },
    { ...documento('direto-2', 'Correspondência direta 2', ['CBS']), pontuacao: 12, correspondencias: ['cbs'], origemRecuperacao: 'lexical' as const },
    { ...documento('grafo-1', 'Contexto relacionado', ['IBS']), pontuacao: 0, correspondencias: [], origemRecuperacao: 'grafo' as const, relacoes: ['Termo fiscal indexado em comum: IBS'] },
    { ...documento('direto-3', 'Correspondência direta 3', ['DIFAL']), pontuacao: 10, correspondencias: ['difal'], origemRecuperacao: 'lexical' as const },
    { ...documento('grafo-2', 'Outro contexto relacionado', ['CBS']), pontuacao: 0, correspondencias: [], origemRecuperacao: 'grafo' as const, relacoes: ['Termo fiscal indexado em comum: CBS'] },
    { ...documento('direto-4', 'Correspondência direta 4', ['NCM']), pontuacao: 9, correspondencias: ['ncm'], origemRecuperacao: 'lexical' as const },
  ];

  const selecionadas = selecionarContextoIa(entradas, 4);
  assert.equal(selecionadas.length, 4);
  assert.deepEqual(selecionadas.map((entrada) => entrada.id), ['direto-1', 'direto-2', 'direto-3', 'grafo-1']);
  assert.equal(selecionadas.filter((entrada) => entrada.origemRecuperacao === 'grafo').length, 1);
});
