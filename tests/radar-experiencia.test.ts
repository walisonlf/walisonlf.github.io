import test from 'node:test';
import assert from 'node:assert/strict';

import {
  alternarSalvo,
  correspondeFiltros,
  criarPreferenciasMeuRadar,
  filtrosComPreferencias,
  parsePreferenciasMeuRadar,
  parseSalvos,
  parametroFiltroPublicoRadar,
  pontuarRelacionada,
  selecionarRelacionadas,
  serializarPreferenciasMeuRadar,
  serializarSalvos,
  type FiltrosRadar,
  type ItemRadarFiltravel,
  type NoticiaRelacionavel,
} from '../src/lib/radar-filtros.ts';
import { escaparXml, gerarRss, limparSinopseFeed } from '../src/lib/radar-rss.ts';
import { avaliarPrioridadeEmpresarial } from '../src/lib/radar-prioridade.ts';

const AGORA = Date.parse('2026-12-15T12:00:00Z');

const itemBase: ItemRadarFiltravel = {
  id: 'noticia-1',
  categoria: 'Reforma Tributária',
  relevancia: 'Relevante',
  data: '2026-12-10T12:00:00Z',
  busca: 'ibs cbs split payment industria',
  afetados: ['Indústria', 'Lucro Real'],
  prazo: true,
  acao: true,
};

test('triagem empresarial: não transforma análise externa ou proposta em obrigação', () => {
  const analise = avaliarPrioridadeEmpresarial({
    categoria: 'IBS',
    naturezaFonte: 'analise_juridica',
    naturezaConteudo: 'analise',
  });
  assert.equal(analise.nivel, 'contexto');
  assert.match(analise.primeiroPasso, /fonte oficial/i);

  const proposta = avaliarPrioridadeEmpresarial({
    categoria: 'Split Payment',
    naturezaFonte: 'oficial',
    naturezaConteudo: 'proposta',
    statusVerificacao: 'confirmada_fonte_oficial',
  });
  assert.equal(proposta.nivel, 'contexto');
  assert.equal(proposta.rotulo, 'Monitorar tramitação');
  assert.match(proposta.primeiroPasso, /não altere a operação/i);
});

test('triagem empresarial: exige confirmação antes de recomendar ação operacional', () => {
  const pendente = avaliarPrioridadeEmpresarial({
    categoria: 'NF-e',
    naturezaFonte: 'oficial',
    statusVerificacao: 'fonte_original_localizada',
    prazo: 'Prazo citado no ato',
    acaoSugerida: 'Atualizar o cadastro fiscal.',
  });
  assert.equal(pendente.nivel, 'validar');
  assert.equal(pendente.rotulo, 'Confirmar antes de agir');
  assert.match(pendente.primeiroPasso, /não altere/i);
});

test('triagem empresarial: prioriza prazo confirmado e mapeia problema por categoria', () => {
  const prazo = avaliarPrioridadeEmpresarial({
    categoria: 'NFS-e',
    naturezaFonte: 'oficial',
    naturezaConteudo: 'norma',
    statusVerificacao: 'confirmada_fonte_oficial',
    prazo: '1º de março de 2027',
  });
  assert.equal(prazo.nivel, 'prioritario');
  assert.equal(prazo.rotulo, 'Prioridade: conferir prazo');
  assert.match(prazo.problema, /ISS e integração/i);
  assert.match(prazo.primeiroPasso, /prazo citado/i);

  const operacional = avaliarPrioridadeEmpresarial({
    categoria: 'Split Payment',
    naturezaFonte: 'oficial',
    naturezaConteudo: 'norma',
    statusVerificacao: 'confirmada_fonte_oficial',
  });
  assert.equal(operacional.nivel, 'planejar');
  assert.match(operacional.problema, /fluxo de caixa/i);
});

test('filtros: combina categoria, relevância, busca, afetado, regime, prazo e ação', () => {
  assert.equal(correspondeFiltros(itemBase, {}, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { natureza: 'oficiais' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { natureza: 'analises' }, AGORA), false);
  const analise = { ...itemBase, naturezaFonte: 'analise_juridica' };
  assert.equal(correspondeFiltros(analise, {}, AGORA), false);
  assert.equal(correspondeFiltros(analise, { natureza: 'oficiais' }, AGORA), false);
  assert.equal(correspondeFiltros(analise, { natureza: 'analises' }, AGORA), true);
  assert.equal(correspondeFiltros(analise, { natureza: 'todas' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { natureza: 'todas' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { categoria: 'Reforma Tributária' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { categoria: 'NF-e' }, AGORA), false);
  assert.equal(correspondeFiltros(itemBase, { relevancia: 'Relevante' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { busca: 'SPLIT payment' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { busca: 'nfs-e' }, AGORA), false);
  assert.equal(correspondeFiltros(itemBase, { afetado: 'Indústria' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { afetado: 'Comércio' }, AGORA), false);
  assert.equal(correspondeFiltros(itemBase, { regime: 'Lucro Real' }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { regime: 'Simples Nacional' }, AGORA), false);
  assert.equal(correspondeFiltros(itemBase, { comPrazo: true }, AGORA), true);
  assert.equal(correspondeFiltros(itemBase, { exigeAcao: true }, AGORA), true);
  assert.equal(correspondeFiltros({ ...itemBase, prazo: false, acao: false }, { comPrazo: true }, AGORA), false);
  assert.equal(correspondeFiltros({ ...itemBase, prazo: false, acao: false }, { exigeAcao: true }, AGORA), false);
});

test('links por público encaminham regimes e enquadramentos ao filtro correto', () => {
  assert.equal(parametroFiltroPublicoRadar('MEI'), 'regime');
  assert.equal(parametroFiltroPublicoRadar('Simples Nacional'), 'regime');
  assert.equal(parametroFiltroPublicoRadar('Lucro Presumido'), 'regime');
  assert.equal(parametroFiltroPublicoRadar('Lucro Real'), 'regime');
  assert.equal(parametroFiltroPublicoRadar('Indústria'), 'afetado');
  assert.equal(parametroFiltroPublicoRadar('Serviços'), 'afetado');
});

test('filtros: período e salvos respeitam data e lista local', () => {
  assert.equal(correspondeFiltros(itemBase, { periodoDias: 7 }, AGORA), true);
  assert.equal(
    correspondeFiltros({ ...itemBase, data: '2026-11-01T12:00:00Z' }, { periodoDias: 7 }, AGORA),
    false,
  );
  assert.equal(correspondeFiltros(itemBase, { periodoDias: 30 }, AGORA), true);

  assert.equal(
    correspondeFiltros(itemBase, { apenasSalvos: true, salvos: ['noticia-1'] }, AGORA),
    true,
  );
  assert.equal(
    correspondeFiltros(itemBase, { apenasSalvos: true, salvos: ['outra'] }, AGORA),
    false,
  );
  assert.equal(correspondeFiltros(itemBase, { apenasSalvos: false, salvos: [] }, AGORA), true);
});

test('meu radar: preferências fazem round-trip e descartam JSON inválido', () => {
  const filtros: FiltrosRadar = {
    busca: 'ignorada',
    categoria: 'NF-e',
    relevancia: 'Atenção',
    periodoDias: 90,
    afetado: 'Serviços',
    regime: 'Simples Nacional',
    comPrazo: true,
    exigeAcao: true,
    apenasSalvos: false,
    salvos: [],
  };
  const prefs = criarPreferenciasMeuRadar(filtros, '2026-12-15T12:00:00.000Z');
  const roundTrip = parsePreferenciasMeuRadar(serializarPreferenciasMeuRadar(prefs));
  assert.deepEqual(roundTrip, prefs);

  const aplicados = filtrosComPreferencias(
    { ...filtros, busca: 'termo atual', apenasSalvos: true, salvos: ['x'] },
    prefs,
  );
  assert.equal(aplicados.busca, 'termo atual');
  assert.equal(aplicados.apenasSalvos, true);
  assert.deepEqual(aplicados.salvos, ['x']);
  assert.equal(aplicados.categoria, 'NF-e');
  assert.equal(aplicados.afetado, 'Serviços');
  assert.equal(aplicados.regime, 'Simples Nacional');
  assert.equal(aplicados.comPrazo, true);

  assert.equal(parsePreferenciasMeuRadar(null), null);
  assert.equal(parsePreferenciasMeuRadar('{quebrado'), null);
  assert.equal(parsePreferenciasMeuRadar('{"versao":99}'), null);
  assert.equal(parsePreferenciasMeuRadar('[]'), null);

  // Preferências antigas sem natureza passam a ler o padrão oficial.
  const antigas = JSON.parse(serializarPreferenciasMeuRadar(prefs));
  delete antigas.natureza;
  assert.equal(parsePreferenciasMeuRadar(JSON.stringify(antigas))?.natureza, 'oficiais');
});

test('meu radar: período inválido cai para todo o histórico', () => {
  const prefs = criarPreferenciasMeuRadar({ periodoDias: 999 });
  assert.equal(prefs.periodoDias, 0);
});

test('salvos: alterna, deduplica e ignora conteúdo inválido', () => {
  assert.deepEqual(parseSalvos(null), []);
  assert.deepEqual(parseSalvos('não é json'), []);
  assert.deepEqual(parseSalvos('{"id":"x"}'), []);
  assert.deepEqual(parseSalvos('["a","b","a",2,"  "]'), ['a', 'b']);
  assert.equal(serializarSalvos(['a', 'b', 'a']), '["a","b"]');

  let ids = alternarSalvo([], 'noticia-1');
  assert.deepEqual(ids, ['noticia-1']);
  ids = alternarSalvo(ids, 'noticia-2');
  assert.deepEqual(ids, ['noticia-1', 'noticia-2']);
  ids = alternarSalvo(ids, 'noticia-1');
  assert.deepEqual(ids, ['noticia-2']);
});

test('relacionadas: prioriza afinidade de tema e público, não só categoria', () => {
  const base: NoticiaRelacionavel = {
    id: 'base',
    titulo: 'Nova regra de split payment no IBS para indústria',
    resumo: 'Mudança no recolhimento do IBS afeta indústria e fluxo de caixa.',
    categoria: 'Reforma Tributária',
    quemAfetado: ['Indústria', 'Lucro Real'],
    publicadoEm: '2026-12-10T12:00:00Z',
  };
  const mesmaCategoriaSemTema: NoticiaRelacionavel = {
    id: 'categoria',
    titulo: 'Resumo semanal de publicações',
    resumo: 'Notícias diversas sem relação temática.',
    categoria: 'Reforma Tributária',
    quemAfetado: [],
    publicadoEm: '2026-12-14T12:00:00Z',
  };
  const outroTemaComAfinidade: NoticiaRelacionavel = {
    id: 'afinidade',
    titulo: 'Split payment e fluxo de caixa na indústria',
    resumo: 'Como o recolhimento do IBS impacta a indústria.',
    categoria: 'IBS',
    quemAfetado: ['Indústria'],
    publicadoEm: '2026-12-01T12:00:00Z',
  };
  const irrelevante: NoticiaRelacionavel = {
    id: 'irrelevante',
    titulo: 'Agenda administrativa do órgão',
    resumo: 'Reunião interna sem pauta fiscal.',
    categoria: 'Benefícios fiscais',
    quemAfetado: [],
    publicadoEm: '2026-12-15T12:00:00Z',
  };

  assert.equal(pontuarRelacionada(base, base), -1);
  assert.ok(pontuarRelacionada(base, outroTemaComAfinidade) > pontuarRelacionada(base, mesmaCategoriaSemTema));

  const selecionadas = selecionarRelacionadas(base, [
    mesmaCategoriaSemTema,
    outroTemaComAfinidade,
    irrelevante,
  ]);
  assert.deepEqual(
    selecionadas.map((n) => n.id),
    ['afinidade', 'categoria'],
  );
  assert.equal(selecionarRelacionadas(base, [irrelevante]).length, 0);
});

test('rss: gera XML escapado com links, categorias e limite de itens', () => {
  assert.equal(escaparXml('A & B <C> "D"'), 'A &amp; B &lt;C&gt; &quot;D&quot;');

  const xml = gerarRss({
    siteUrl: 'https://wlfsolucoesfiscais.online/',
    siteNome: 'WLF Soluções Fiscais',
    titulo: 'Radar — NF-e',
    descricao: 'Feed de teste & validação',
    link: 'https://wlfsolucoesfiscais.online/radar-tributario/categoria/nf-e',
    selfLink: 'https://wlfsolucoesfiscais.online/radar-tributario/rss/nf-e.xml',
    limite: 1,
    noticias: [
      {
        id: 'noticia-a',
        titulo: 'NF-e & NFC-e: mudança <relevante>',
        categoria: 'NF-e',
        publicadoEm: '2026-12-10T12:00:00Z',
        coletadoEm: '2026-12-11T12:00:00Z',
        resumoOficial: 'Resumo com & e <tags>.',
        resumo: 'Outro resumo',
        quemAfetado: ['Indústria'],
      },
      {
        id: 'noticia-b',
        titulo: 'Segunda notícia',
        categoria: 'NF-e',
        coletadoEm: '2026-12-11T12:00:00Z',
        resumo: 'Não deve aparecer por causa do limite.',
      },
    ],
  });

  assert.match(xml, /<title>Radar — NF-e<\/title>/);
  assert.match(xml, /<atom:link href="https:\/\/wlfsolucoesfiscais\.online\/radar-tributario\/rss\/nf-e\.xml"/);
  assert.match(xml, /<title>NF-e &amp; NFC-e: mudança &lt;relevante&gt;<\/title>/);
  assert.match(xml, /<link>https:\/\/wlfsolucoesfiscais\.online\/radar-tributario\/noticia-a<\/link>/);
  assert.match(xml, /<category>Indústria<\/category>/);
  assert.match(xml, /<dc:creator>WLF Soluções Fiscais<\/dc:creator>/);
  assert.doesNotMatch(xml, /noticia-b/);
});

test('rss: separa natureza, fonte externa e resumo exibível em itens de análise', () => {
  assert.equal(
    limparSinopseFeed(
      'Texto da sinopse do feed. O post Título apareceu primeiro em Consultor Jurídico .',
    ),
    'Texto da sinopse do feed.',
  );
  assert.equal(limparSinopseFeed('Sinopse sem rodapé.'), 'Sinopse sem rodapé.');

  const xml = gerarRss({
    siteUrl: 'https://wlfsolucoesfiscais.online',
    siteNome: 'WLF Soluções Fiscais',
    titulo: 'Radar — ConJur',
    descricao: 'Feed de teste',
    link: 'https://wlfsolucoesfiscais.online/radar-tributario',
    selfLink: 'https://wlfsolucoesfiscais.online/radar-tributario/rss.xml',
    noticias: [
      {
        id: 'analise-a',
        titulo: 'Análise jurídica de teste',
        categoria: 'Reforma Tributária',
        coletadoEm: '2026-12-16T12:00:00Z',
        resumoOficial: 'Sinopse bruta do feed. O post Análise apareceu primeiro em Consultor Jurídico .',
        resumo: 'Resumo com apoio de IA sobre a análise.',
        naturezaFonte: 'analise_juridica',
        origemResumo: 'ia',
        fonte: 'ConJur — Tributário',
        orgao: 'ConJur — Consultor Jurídico',
        url: 'https://conjur.com.br/analise-a',
        quemAfetado: ['Serviços'],
      },
      {
        id: 'analise-regras',
        titulo: 'Análise jurídica gerada por regras',
        categoria: 'Legislação federal',
        coletadoEm: '2026-12-16T13:00:00Z',
        resumoOficial: 'Sinopse do feed.',
        resumo: 'Resumo genérico por regras que não deve aparecer.',
        naturezaFonte: 'analise_juridica',
        origemResumo: 'automatico',
        fonte: 'ConJur — Tributário',
        orgao: 'ConJur — Consultor Jurídico',
        url: 'https://conjur.com.br/analise-regras',
        quemAfetado: [],
      },
      {
        id: 'oficial-b',
        titulo: 'Publicação oficial de teste',
        categoria: 'CBS',
        coletadoEm: '2026-12-16T12:00:00Z',
        resumoOficial: 'Trecho oficial da fonte.',
        resumo: 'Resumo próprio da WLF sobre a publicação.',
        naturezaFonte: 'oficial',
        quemAfetado: [],
      },
    ],
  });

  assert.ok(
    xml.includes(
      '<description>Análise jurídica complementar (fonte externa; não é ato oficial). Resumo com apoio de IA sobre a análise.</description>',
    ),
  );
  assert.ok(!xml.includes('Sinopse bruta do feed'));
  assert.ok(!xml.includes('apareceu primeiro em'));
  assert.ok(xml.includes('<dc:creator>ConJur — Consultor Jurídico</dc:creator>'));
  assert.ok(xml.includes('<source url="https://conjur.com.br/analise-a">ConJur — Consultor Jurídico</source>'));
  assert.ok(!xml.includes('Resumo genérico por regras que não deve aparecer'));
  assert.ok(
    xml.includes(
      '<description>Análise jurídica complementar publicada por ConJur — Consultor Jurídico (fonte externa). Não é ato oficial e não confirma obrigação tributária por si só. Link original: https://conjur.com.br/analise-regras</description>',
    ),
  );
  assert.ok(xml.includes('<description>Trecho oficial da fonte.</description>'));
  assert.ok(xml.includes('<dc:creator>WLF Soluções Fiscais</dc:creator>'));
});
