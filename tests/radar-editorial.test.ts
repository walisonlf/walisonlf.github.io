import test from 'node:test';
import assert from 'node:assert/strict';

import { parseNoticiaMarkdown } from '../radar/lib/noticias-md.mjs';
import {
  agruparPorCategoria,
  dataSaoPauloISO,
  gerarResumoMarkdown,
  intervaloSemana,
  selecionarNoticiasDaSemana,
} from '../radar/lib/resumo-semanal.mjs';
import {
  montarRascunhoBase,
  normalizarRascunhoEditorial,
  noticiasDoTema,
  renderizarRascunhoEditorial,
  validarRascunhoEditorial,
} from '../radar/lib/editorial.mjs';

const noticiaSemana = {
  id: '2026-12-15-ato-teste',
  titulo: 'Ato atualiza obrigatoriedade da NFS-e para IBS e CBS',
  fonte: 'Portal Nacional da NFS-e',
  orgao: 'CGNFS-e',
  url: 'https://exemplo.gov.br/ato',
  publicadoEm: '2026-12-15T12:00:00.000Z',
  coletadoEm: '2026-12-15T12:05:00.000Z',
  categoria: 'NFS-e',
  relevancia: 'Relevante',
  resumo: 'Ato published atualiza o cronograma.',
  resumoOficial: 'Texto oficial.',
  oQueMudou: 'Cronograma de emissão da NFS-e foi atualizado.',
  prazo: '1º de março de 2027',
  acaoSugerida: 'Conferir a hipótese aplicável.',
  verificado: false,
};

const noticiaFora = {
  id: '2026-12-01-fora',
  titulo: 'Publicação anterior à semana',
  fonte: 'Receita Federal',
  orgao: 'Receita Federal',
  url: 'https://exemplo.gov.br/antigo',
  publicadoEm: '2026-12-01T12:00:00.000Z',
  coletadoEm: '2026-12-01T12:00:00.000Z',
  categoria: 'IBS',
  relevancia: 'Informativo',
  resumo: 'Fora do período.',
  resumoOficial: 'Fora do período.',
  oQueMudou: '',
  prazo: null,
  acaoSugerida: '',
  verificado: true,
};

test('parser de notícias: lê frontmatter JSON, booleanos, listas e mantém id do arquivo', () => {
  const md = [
    '---',
    'id: "2026-12-15-exemplo"',
    'titulo: "Título com \\"aspas\\""',
    'url: "https://exemplo.gov.br/x"',
    'publicadoEm: "2026-12-15T12:00:00.000Z"',
    'categoria: "NFS-e"',
    'relevancia: "Relevante"',
    'quemAfetado: ["Serviços","Tecnologia/ERP"]',
    'prazo: null',
    'verificado: true',
    '---',
    '',
    'Corpo da publicação.',
  ].join('\n');
  const noticia = parseNoticiaMarkdown(md, 'arquivo.md');
  assert.equal(noticia.id, '2026-12-15-exemplo');
  assert.equal(noticia.titulo, 'Título com "aspas"');
  assert.deepEqual(noticia.quemAfetado, ['Serviços', 'Tecnologia/ERP']);
  assert.equal(noticia.prazo, null);
  assert.equal(noticia.verificado, true);
  assert.match(noticia.corpo, /Corpo da publicação/);
});

test('resumo semanal: semana civil de segunda a domingo em São Paulo', () => {
  assert.deepEqual(intervaloSemana('2026-12-15'), {
    inicio: '2026-12-14',
    fim: '2026-12-20',
    dataReferencia: '2026-12-15',
  });
  assert.equal(intervaloSemana('2026-12-14').inicio, '2026-12-14');
  assert.equal(intervaloSemana('2026-12-20').fim, '2026-12-20');
  assert.throws(() => intervaloSemana('2026-13-01'));
  assert.equal(dataSaoPauloISO(new Date('2026-12-15T02:30:00.000Z')), '2026-12-14');
});

test('resumo semanal: seleção usa data de São Paulo e agrupa por categoria', () => {
  const atrasadaUTC = {
    ...noticiaFora,
    id: 'limite-fuso',
    publicadoEm: '2026-12-14T02:00:00.000Z', // 13/12 23h em São Paulo
    coletadoEm: '2026-12-14T02:00:00.000Z',
  };
  const selecionadas = selecionarNoticiasDaSemana(
    [noticiaSemana, noticiaFora, atrasadaUTC],
    '2026-12-14',
    '2026-12-20',
  );
  assert.deepEqual(selecionadas.map((n) => n.id), ['2026-12-15-ato-teste']);
  const grupos = agruparPorCategoria(selecionadas);
  assert.equal(grupos.length, 1);
  assert.equal(grupos[0]!.categoria, 'NFS-e');
});

test('resumo semanal: Markdown é rascunho, cita fontes e não inclui item fora da semana', () => {
  const resultado = gerarResumoMarkdown({
    noticias: [noticiaSemana, noticiaFora],
    dataReferencia: '2026-12-15',
    geradoEm: '2026-12-15T18:00:00.000Z',
  });
  assert.equal(resultado.total, 1);
  assert.equal(resultado.inicio, '2026-12-14');
  assert.equal(resultado.fim, '2026-12-20');
  const md = resultado.markdown;
  assert.match(md, /status: "rascunho"/);
  assert.match(md, /revisado: false/);
  assert.match(md, /publicado: false/);
  assert.match(md, /totalSelecionados: 1/);
  assert.doesNotMatch(md, /^totalItens:/m);
  assert.match(md, /RASCUNHO PARA REVISÃO EDITORIAL/);
  assert.match(md, /https:\/\/exemplo\.gov\.br\/ato/);
  assert.match(md, /\/radar-tributario\/2026-12-15-ato-teste/);
  assert.match(md, /1º de março de 2027/);
  assert.match(md, /Checklist editorial obrigatório/);
  assert.equal(md.includes('Publicação anterior à semana'), false);
  assert.match(md, /não verificado/);
});

test('resumo semanal: semana vazia é tratada com honestidade', () => {
  const resultado = gerarResumoMarkdown({
    noticias: [noticiaFora],
    dataReferencia: '2026-12-15',
    geradoEm: '2026-12-15T18:00:00.000Z',
  });
  assert.equal(resultado.total, 0);
  assert.match(resultado.markdown, /Nenhuma publicação do acervo foi localizada nessa semana/);
});

test('editorial: rascunho determinístico cita notícias e mantém marcação de rascunho', () => {
  const rascunho = montarRascunhoBase({
    noticias: [noticiaSemana, noticiaFora],
    tema: 'NFS-e e IBS/CBS',
  });
  assert.ok(rascunho.titulo.includes('NFS-e e IBS/CBS'));
  assert.ok(rascunho.secoes.length >= 3);
  const validacao = validarRascunhoEditorial(rascunho);
  assert.equal(validacao.ok, true, validacao.erros.join('; '));

  const rascunhoUnico = montarRascunhoBase({
    noticias: [noticiaSemana],
    tema: 'NFS-e e IBS/CBS',
  });
  const renderizado = renderizarRascunhoEditorial({
    rascunho: rascunhoUnico,
    noticias: [noticiaSemana],
    tema: 'NFS-e e IBS/CBS',
    geradoEm: '2026-12-15T18:00:00.000Z',
    iaUtilizada: false,
    iaModelo: null,
  });
  assert.match(renderizado.markdown, /status: "rascunho"/);
  assert.match(renderizado.markdown, /revisado: false/);
  assert.match(renderizado.markdown, /publicado: false/);
  assert.match(renderizado.markdown, /iaUtilizada: false/);
  assert.match(renderizado.markdown, /RASCUNHO ASSISTIDO PARA REVISÃO EDITORIAL/);
  assert.match(renderizado.markdown, /https:\/\/exemplo\.gov\.br\/ato/);
  assert.equal(renderizado.markdown.includes('anterior à semana'), false);
  assert.equal(renderizado.fontes.length, 1);
});

test('editorial: normalização e validação rejeitam formato inválido e URLs inventadas', () => {
  assert.equal(normalizarRascunhoEditorial(null), null);
  assert.equal(normalizarRascunhoEditorial({ titulo: 'curto', abertura: 'curta', secoes: [] }), null);

  const valido = normalizarRascunhoEditorial({
    titulo: 'Título editorial de teste',
    linhaFina: 'Linha fina do rascunho.',
    abertura: 'Abertura suficientemente longa para um rascunho editorial de teste.',
    secoes: [{ titulo: 'Seção', paragrafos: ['Parágrafo de teste.'], itens: ['Item de teste.'] }],
    perguntasRevisao: ['Conferiu a fonte?'],
  });
  assert.ok(valido);
  assert.equal(validarRascunhoEditorial(valido).ok, true);

  const comUrl = {
    ...valido,
    abertura: 'Veja em https://site-inventado.example tudo sobre o assunto e confira.',
  };
  const resultado = validarRascunhoEditorial(comUrl);
  assert.equal(resultado.ok, false);
  assert.match(resultado.erros.join(' '), /URLs/);
});

test('editorial: filtro por tema seleciona notícias relacionadas quando houver correspondência', () => {
  const relacionadas = noticiasDoTema([noticiaSemana, noticiaFora], 'NFS-e');
  assert.deepEqual(relacionadas.map((n: { id: string }) => n.id), ['2026-12-15-ato-teste']);
  assert.equal(noticiasDoTema([noticiaSemana, noticiaFora], '').length, 2);
});
