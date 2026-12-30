import test from 'node:test';
import assert from 'node:assert/strict';

import {
  contemTermo,
  dataNoticiaOrdenacao,
  eventosRelacionados,
  normalizarTextoConteudo,
  noticiasRelacionadas,
  noticiasRelacionadas as relacionarNoticias,
  type EventoRelacionavel,
  type NoticiaRelacionavel,
} from '../src/lib/conteudo-relacionado.ts';
import { hubs } from '../src/data/hubs.ts';
import { guias } from '../src/data/guias.ts';
import { eventosCalendario } from '../src/data/calendario.ts';
import { ferramentas } from '../src/config/ferramentas.ts';
import { CATEGORIAS } from '../radar/sources.config.mjs';

const noticiasBase: NoticiaRelacionavel[] = [
  {
    id: 'a',
    titulo: 'Ato atualiza cronograma da NFS-e para IBS e CBS',
    categoria: 'NFS-e',
    resumo: 'Mudança no escalonamento de emissão.',
    resumoOficial: 'Ato conjunto atualiza prazos.',
    publicadoEm: '2026-11-13T03:00:00.000Z',
    coletadoEm: '2026-12-14T16:02:05.275Z',
    orgao: 'CGNFS-e',
  },
  {
    id: 'b',
    titulo: 'Split payment entra em fase facultativa',
    categoria: 'Split Payment',
    resumo: 'Regras de retenção na liquidação.',
    publicadoEm: '2026-10-01T12:00:00.000Z',
    coletadoEm: '2026-10-01T12:00:00.000Z',
    orgao: 'Receita Federal',
  },
  {
    id: 'c',
    titulo: 'Nota sobre IBS e créditos',
    categoria: 'IBS',
    resumo: 'Publicação sobre regimes específicos.',
    publicadoEm: '2026-12-01T12:00:00.000Z',
    coletadoEm: '2026-12-01T12:00:00.000Z',
  },
  {
    id: 'd',
    titulo: 'Notícia sem relação com o tema',
    categoria: 'Benefícios fiscais',
    resumo: 'Convênio de ICMS.',
    publicadoEm: '2026-12-10T12:00:00.000Z',
    coletadoEm: '2026-12-10T12:00:00.000Z',
  },
];

const eventosBase: EventoRelacionavel[] = [
  {
    id: 'ev-1',
    data: '2027-01-01',
    titulo: 'Início da CBS',
    descricao: 'PIS e Cofins deixam de ser cobrados.',
    categoria: 'Reforma Tributária',
    status: 'publicado',
  },
  {
    id: 'ev-2',
    data: '2026-12-01',
    titulo: 'Evento passado de NFS-e',
    descricao: 'Teste antigo.',
    categoria: 'NFS-e',
    status: 'publicado',
  },
  {
    id: 'ev-3',
    data: '2027-03-01',
    titulo: 'Prazo da NFS-e para IBS e CBS',
    descricao: 'Escalonamento.',
    categoria: 'NFS-e',
    status: 'publicado',
  },
];

test('relacionados: normalização e termo inteiro sem acento', () => {
  assert.equal(normalizarTextoConteudo('  NFS-e e IBS/CBS  '), 'nfs e e ibs cbs');
  assert.equal(contemTermo('Ato sobre NFS-e no Brasil', 'NFS-e'), true);
  assert.equal(contemTermo('Ato sobre NFS-e no Brasil', 'nfs e'), true);
  assert.equal(contemTermo('Operação com ibis', 'IBS'), false);
  assert.equal(contemTermo('', 'IBS'), false);
});

test('relacionados: notícias combinam por categoria ou termo e ordenam por data', () => {
  const porCategoria = relacionarNoticias(noticiasBase, { categorias: ['NFS-e'], termos: [] });
  assert.deepEqual(porCategoria.map((n) => n.id), ['a']);

  const porTermo = relacionarNoticias(noticiasBase, { categorias: [], termos: ['split payment'] });
  assert.deepEqual(porTermo.map((n) => n.id), ['b']);

  const amplo = relacionarNoticias(noticiasBase, {
    categorias: ['IBS'],
    termos: ['IBS'],
  });
  assert.deepEqual(amplo.map((n) => n.id), ['c', 'a']);
  assert.equal(amplo.some((n) => n.id === 'd'), false);
  assert.equal(noticiasRelacionadas(noticiasBase, { categorias: ['IBS'] }, 1).length, 1);
});

test('relacionados: ordenação cai para a coleta quando a publicação é inválida', () => {
  const coletado = '2026-12-10T12:00:00.000Z';
  const invalida: NoticiaRelacionavel = {
    id: 'x',
    titulo: 'Nota',
    categoria: 'IBS',
    publicadoEm: 'data inválida',
    coletadoEm: coletado,
  };
  const semData: NoticiaRelacionavel = { id: 'y', titulo: 'Nota', categoria: 'IBS', publicadoEm: null, coletadoEm: '' };
  assert.equal(dataNoticiaOrdenacao(invalida), Date.parse(coletado));
  assert.equal(dataNoticiaOrdenacao(semData), 0);
});

test('relacionados: eventos filtram por data mínima e ordenam cronologicamente', () => {
  const nfse = eventosRelacionados(eventosBase, { categorias: ['NFS-e'] });
  assert.deepEqual(nfse.map((e) => e.id), ['ev-2', 'ev-3']);

  const futuros = eventosRelacionados(
    eventosBase,
    { categorias: ['NFS-e'], termos: ['CBS'] },
    { somenteAPartirDe: '2026-12-15', limite: 10 },
  );
  assert.deepEqual(futuros.map((e) => e.id), ['ev-1', 'ev-3']);

  assert.equal(eventosRelacionados(eventosBase, { termos: [] }, { limite: 0 }).length, 0);
});

test('hubs: dados possuem referências válidas para guias, ferramentas, eventos e fontes', () => {
  assert.ok(hubs.length >= 3);
  const slugs = new Set<string>();
  const guiaIds = new Set(guias.map((g) => g.id));
  const eventoIds = new Set(eventosCalendario.map((e) => e.id));
  const ferramentaSlugs = new Set(ferramentas.map((f) => f.slug));
  const categorias = new Set<string>(CATEGORIAS);

  for (const hub of hubs) {
    assert.ok(/^[a-z0-9-]+$/.test(hub.slug), `slug inválido: ${hub.slug}`);
    assert.equal(slugs.has(hub.slug), false, `hub duplicado: ${hub.slug}`);
    slugs.add(hub.slug);
    assert.ok(hub.nome.length > 2);
    assert.ok(hub.titulo.length > 10);
    assert.ok(hub.descricao.length > 20);
    assert.ok(hub.categorias.length > 0, `${hub.slug}: sem categorias`);
    for (const categoria of hub.categorias) {
      assert.equal(categorias.has(categoria), true, `${hub.slug}: categoria fora do Radar: ${categoria}`);
    }
    assert.ok(hub.termos.length > 0, `${hub.slug}: sem termos`);
    assert.ok(hub.guias.length > 0, `${hub.slug}: sem guias`);
    for (const id of hub.guias) assert.equal(guiaIds.has(id), true, `${hub.slug}: guia inexistente: ${id}`);
    assert.ok(hub.ferramentas.length > 0, `${hub.slug}: sem ferramentas`);
    for (const ferramenta of hub.ferramentas) {
      assert.equal(
        ferramentaSlugs.has(ferramenta.slug),
        true,
        `${hub.slug}: ferramenta inexistente: ${ferramenta.slug}`,
      );
      assert.equal(ferramenta.href, `/ferramentas/${ferramenta.slug}`);
      assert.ok(ferramenta.rotulo.length > 3);
    }
    assert.ok(hub.eventos.length > 0, `${hub.slug}: sem eventos`);
    for (const id of hub.eventos) assert.equal(eventoIds.has(id), true, `${hub.slug}: evento inexistente: ${id}`);
    assert.ok(hub.fontes.length > 0, `${hub.slug}: sem fontes`);
    for (const fonte of hub.fontes) {
      const url = new URL(fonte.url);
      assert.ok(url.protocol === 'http:' || url.protocol === 'https:');
    }
  }
});

test('guias: enriquecimento aponta para hubs e categorias existentes', () => {
  const hubSlugs = new Set(hubs.map((hub) => hub.slug));
  const categorias = new Set<string>(CATEGORIAS);
  for (const guia of guias) {
    assert.equal(hubSlugs.has(guia.hub), true, `${guia.id}: hub inexistente ${guia.hub}`);
    assert.ok(guia.categoriasRadar.length > 0, `${guia.id}: sem categorias do Radar`);
    for (const categoria of guia.categoriasRadar) {
      assert.equal(categorias.has(categoria), true, `${guia.id}: categoria inexistente ${categoria}`);
    }
    assert.ok(guia.termosRadar.length > 0, `${guia.id}: sem termos do Radar`);
  }
});
