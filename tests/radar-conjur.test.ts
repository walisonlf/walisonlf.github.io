import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

import { fontes, CATEGORIAS, RELEVANCIAS } from '../radar/sources.config.mjs';
import { limparRodapeWordPress } from '../radar/lib/limpeza-fonte.mjs';
import { parseFeed } from '../radar/lib/parse.mjs';
import { classificarItem, sugerirSegmentos } from '../radar/lib/classify.mjs';
import { SEGMENTOS_AFETADOS } from '../radar/lib/ai.mjs';
import * as ai from '../radar/lib/ai.mjs';
import {
  NATUREZAS_FONTE,
  STATUS_VERIFICACAO,
  derivarStatusVerificacao,
} from '../radar/lib/status.mjs';
import { montarFrontmatter } from '../radar/lib/store.mjs';

const FIXTURE = readFileSync(new URL('./fixtures/conjur-tributario.xml', import.meta.url), 'utf8');
const FONTE_CONJUR = fontes.find((fonte) => fonte.id === 'conjur-tributario')!;

function lerNoticiaPublicada(nome: string, dir: URL) {
  const texto = readFileSync(new URL(nome, dir), 'utf8');
  const corte = texto.indexOf('\n---\n', 4);
  assert.ok(corte > 0, `${nome}: frontmatter inválido`);
  const bloco = texto.slice(0, corte);
  const campos: Record<string, unknown> = {};
  for (const linha of bloco.split(/\r?\n/)) {
    const match = linha.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!match) continue;
    const bruto = match[2]!.trim();
    let valor: unknown = bruto;
    if (bruto.startsWith('"') && bruto.endsWith('"')) {
      try {
        valor = JSON.parse(bruto);
      } catch {
        valor = bruto.slice(1, -1);
      }
    } else if (bruto === 'true') {
      valor = true;
    } else if (bruto === 'false') {
      valor = false;
    } else if (bruto === 'null') {
      valor = null;
    }
    campos[match[1]!] = valor;
  }
  return { nome, texto, bloco, corpo: texto.slice(corte), campos };
}

const ORIGINAIS = [
  'rfb-noticias',
  'cgibs-noticias',
  'cgibs-atos-conjuntos',
  'cgibs-atos-tecnicos',
  'cgibs-resolucoes',
  'cgibs-regulamentos',
  'nfse-noticias',
];

test('conjur: config preserva as 7 fontes atuais e adiciona só o feed oficial do Tributário', () => {
  const ids = fontes.map((fonte) => fonte.id);
  for (const id of ORIGINAIS) assert.ok(ids.includes(id), `fonte preservada ausente: ${id}`);
  assert.ok(FONTE_CONJUR, 'fonte conjur-tributario ausente');
  assert.equal(FONTE_CONJUR.url, 'https://www.conjur.com.br/secao/tributario/feed/');
  assert.equal(FONTE_CONJUR.tipo, 'rss');
  assert.equal(FONTE_CONJUR.ativo, true);
  assert.equal(FONTE_CONJUR.naturezaFonte, 'analise_juridica');
  assert.equal(FONTE_CONJUR.enriquecer, false, 'não deve baixar a página do artigo');
  assert.equal(FONTE_CONJUR.respeitarRobots, true);
  assert.ok((FONTE_CONJUR.maxItens ?? 10) <= 10);
  assert.ok(FONTE_CONJUR.observacao.includes('análise jurídica complementar'));
  assert.ok(!fontes.some((fonte) => /conjur/i.test(fonte.id) && fonte.id !== 'conjur-tributario'));
});

test('conjur: feed RSS oficial é interpretado com título, link, data, categorias e resumo', () => {
  const itens = parseFeed(FIXTURE, FONTE_CONJUR);
  assert.equal(itens.length, 2);
  const primeiro = itens[0]!;
  const segundo = itens[1]!;
  assert.match(primeiro.titulo, /Governo sanciona taxação de big techs/);
  assert.match(primeiro.url, /^https:\/\/conjur\.com\.br\/2026-dez-16\//);
  assert.equal(primeiro.publicadoEm, '2026-12-16T15:42:41.000Z');
  assert.match(primeiro.categoriaOficial, /Leis \| Tributário \| big techs/);
  assert.match(primeiro.resumoOriginal, /Lei 15\.588\/2026/);
  assert.equal(primeiro.fonteId, 'conjur-tributario');
  assert.ok(segundo.categoriaOficial.includes('Tributário'));
});

test('conjur: classificação gera resumo automático identificado, relevância prudente, segmentos e quatro camadas', () => {
  const item = parseFeed(FIXTURE, FONTE_CONJUR)[0]!;
  const resultado = classificarItem(item, FONTE_CONJUR);

  assert.ok(CATEGORIAS.includes(resultado.categoria));
  assert.ok(RELEVANCIAS.includes(resultado.relevancia));
  assert.notEqual(resultado.relevancia, 'Urgente');
  assert.equal(resultado.origemResumo, 'automatico');
  assert.equal(resultado.naturezaFonte, 'analise_juridica');

  // Resumo automático de análise: não reproduz a sinopse do feed nem se
  // apresenta como síntese editorial da WLF.
  assert.match(resultado.resumo, /^Análise jurídica da ConJur — Tributário/);
  assert.match(resultado.resumo, /Resumo automático gerado por regras/);
  assert.doesNotMatch(resultado.resumo, /síntese própria|palavras próprias pela WLF/);
  assert.ok(!resultado.resumo.includes('O governo federal sancionou a Lei 15.588/2026'));
  assert.ok(resultado.resumo.length <= 640);

  // Quatro camadas explícitas e distintas.
  assert.ok(resultado.oQueInforma.length > 20);
  assert.ok(resultado.interpretacaoAnalise.length > 20);
  assert.ok(resultado.impactoEmpresarial.length > 20);
  assert.ok(resultado.confirmacaoOficial.length > 20);
  assert.match(resultado.confirmacaoOficial, /não confirma obrigação/i);
  assert.match(resultado.analiseWlf, /análise jornalística\/jurídica complementar/i);

  // Segmentos afetados dentro do vocabulário controlado.
  assert.ok(resultado.quemAfetado.length > 0);
  for (const segmento of resultado.quemAfetado) {
    assert.ok(SEGMENTOS_AFETADOS.includes(segmento), `segmento inválido: ${segmento}`);
  }
  assert.ok(resultado.quemAfetado.includes('Tecnologia/ERP'));
});

test('conjur: sugestão de segmentos usa vocabulário controlado e não confunde "das" com Simples Nacional', () => {
  const segmentos = sugerirSegmentos({
    titulo: 'Governo sanciona taxação de big techs e aumento da CSLL para bancos',
    resumoOriginal: 'Medida atinge plataformas digitais e instituições financeiras.',
  });
  assert.ok(segmentos.includes('Tecnologia/ERP'));
  assert.ok(!segmentos.includes('Simples Nacional'));
  for (const segmento of segmentos) assert.ok(SEGMENTOS_AFETADOS.includes(segmento));
});

test('conjur: status de verificação é aditivo e nunca converte análise em confirmação oficial', () => {
  assert.deepEqual(STATUS_VERIFICACAO, [
    'fonte_original_localizada',
    'confirmada_fonte_oficial',
    'analise_jornalistica_juridica',
    'interpretacao_preliminar',
    'aguardando_confirmacao',
  ]);
  assert.ok(NATUREZAS_FONTE.includes('oficial'));
  assert.ok(NATUREZAS_FONTE.includes('analise_juridica'));

  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      url: 'https://www.gov.br/x',
      verificado: false,
      origemResumo: 'automatico',
    }),
    'fonte_original_localizada',
  );
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      url: 'https://www.gov.br/x',
      verificado: true,
      iaVerificacao: 'confirmada',
    }),
    'confirmada_fonte_oficial',
  );
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      url: 'https://www.gov.br/x',
      origemResumo: 'ia',
      iaVerificacao: 'parcial',
      verificado: false,
    }),
    'interpretacao_preliminar',
  );
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      url: 'https://www.gov.br/x',
      origemResumo: 'ia',
      iaVerificacao: 'nao_verificada',
      verificado: false,
    }),
    'interpretacao_preliminar',
  );
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'oficial',
      url: null,
      origemResumo: 'automatico',
    }),
    'aguardando_confirmacao',
  );

  // Análise: mesmo com fidelidade conferida contra o texto da fonte, não vira

  // confirmação oficial.
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'analise_juridica',
      url: 'https://conjur.com.br/x',
      titulo: 'Governo sanciona nova lei tributária',
      resumo: 'Análise sobre a lei.',
      verificado: true,
      iaVerificacao: 'confirmada',
    }),
    'analise_jornalistica_juridica',
  );
  assert.equal(
    derivarStatusVerificacao({
      naturezaFonte: 'analise_juridica',
      url: 'https://conjur.com.br/x',
      titulo: 'Projeto de lei propõe mudança no IBS',
      resumo: 'Texto em discussão no Congresso.',
    }),
    'aguardando_confirmacao',
  );
});

test('conjur: frontmatter preserva campos legados e grava natureza, status e quatro camadas', () => {
  const noticia = {
    id: '2026-12-16-exemplo',
    titulo: 'Exemplo',
    fonte: 'ConJur — Tributário',
    fonteId: 'conjur-tributario',
    orgao: 'ConJur — Consultor Jurídico',
    url: 'https://conjur.com.br/exemplo',
    publicadoEm: '2026-12-16T15:42:41.000Z',
    coletadoEm: '2026-12-16T16:00:00.000Z',
    categoria: 'Legislação federal',
    relevancia: 'Informativo',
    motivoRelevancia: 'Classificação indicativa.',
    resumoOficial: 'Trecho do feed.',
    resumo: 'Resumo próprio.',
    analiseWlf: 'Leitura.',
    origemResumo: 'automatico',
    naturezaFonte: 'analise_juridica',
    statusVerificacao: 'analise_jornalistica_juridica',
    oQueInforma: 'O que informa.',
    interpretacaoAnalise: 'Interpretação.',
    impactoEmpresarial: 'Impacto possível.',
    confirmacaoOficial: 'Confirmar em fonte oficial.',
    quemAfetado: ['Comércio', 'Serviços'],
    iaVerificacao: 'nao_verificada',
    verificado: false,
    revisado: false,
  };
  const fm = montarFrontmatter(noticia);
  assert.match(fm, /^naturezaFonte: "analise_juridica"$/m);
  assert.match(fm, /^statusVerificacao: "analise_jornalistica_juridica"$/m);
  assert.match(fm, /^oQueInforma: "O que informa\."$/m);
  assert.match(fm, /^interpretacaoAnalise: "Interpretação\."$/m);
  assert.match(fm, /^impactoEmpresarial: "Impacto possível\."$/m);
  assert.match(fm, /^confirmacaoOficial: "Confirmar em fonte oficial\."$/m);
  assert.match(fm, /^iaVerificacao: "nao_verificada"$/m);
  assert.match(fm, /^verificado: false$/m);
});

test('conjur: normalizarFicha e IA aceitam as quatro camadas sem inventar campos', () => {
  const ficha = ai.normalizarFicha({
    oQueMudou: 'Mudou a regra.',
    quemAfetado: ['Comércio', 'segmento inventado'],
    oQueInforma: 'A publicação informa a nova lei.',
    interpretacaoAnalise: 'A análise discute a aplicação.',
    impactoEmpresarial: 'Pode afetar preços e sistemas.',
    confirmacaoOficial: 'Confirmar a vigência na fonte oficial.',
    trechoApoio: 'trecho',
  });
  assert.equal(ficha.oQueInforma, 'A publicação informa a nova lei.');
  assert.equal(ficha.interpretacaoAnalise, 'A análise discute a aplicação.');
  assert.equal(ficha.impactoEmpresarial, 'Pode afetar preços e sistemas.');
  assert.equal(ficha.confirmacaoOficial, 'Confirmar a vigência na fonte oficial.');
  assert.deepEqual(ficha.quemAfetado, ['Comércio']);

  const vazia = ai.normalizarFicha({});
  assert.equal(vazia.oQueInforma, '');
  assert.equal(vazia.confirmacaoOficial, '');
});

test('conjur: prompt de IA separa as quatro camadas e alerta que análise não confirma obrigação', async () => {
  const chaves = [
    'AI_API_KEY',
    'AI_MODEL',
    'AI_MODELS',
    'AI_VERIFY_MODEL',
    'AI_BASE_URL',
    'AI_MIN_INTERVAL_MS',
    'AI_HTTP_RETRIES',
    'AI_RETRY_BASE_MS',
  ];
  const originais = Object.fromEntries(chaves.map((chave) => [chave, process.env[chave]]));
  const fetchOriginal = globalThis.fetch;
  let systemRecebido = '';
  let userRecebido = '';
  globalThis.fetch = (async (_url, init) => {
    const corpo = JSON.parse(String(init?.body ?? '{}'));
    systemRecebido = corpo.messages?.[0]?.content ?? '';
    userRecebido = corpo.messages?.[1]?.content ?? '';
    const conteudo = {
      resumo: 'A ConJur analisa a nova regra tributária e seus limites de aplicação.',
      analiseWlf: 'O que observar: a vigência da regra e os limites da análise.',
      oQueInforma: 'A análise noticia a sanção de nova lei tributária.',
      interpretacaoAnalise: 'A autora discute a base de cálculo e possíveis dúvidas.',
      impactoEmpresarial: 'Empresas de tecnologia podem revisar preços e sistemas.',
      confirmacaoOficial: 'A ConJur não confirma obrigação; confirme o texto oficial publicado.',
      categoria: 'Legislação federal',
      relevancia: 'Relevante',
      motivoRelevancia: 'A publicação trata de nova lei tributária.',
      oQueMudou: 'Nova regra foi sancionada.',
      quemAfetado: ['Tecnologia/ERP'],
      prazo: null,
      acaoSugerida: 'Acompanhar a publicação oficial.',
      trechoApoio: 'governo federal sancionou a Lei 15.588/2026',
    };
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(conteudo) } }],
        usage: { prompt_tokens: 50, completion_tokens: 40 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    process.env.AI_API_KEY = 'chave-de-teste';
    process.env.AI_MODEL = 'modelo-teste';
    delete process.env.AI_MODELS;
    delete process.env.AI_VERIFY_MODEL;
    process.env.AI_BASE_URL = 'https://exemplo.test/v1';
    process.env.AI_MIN_INTERVAL_MS = '0';
    process.env.AI_HTTP_RETRIES = '0';
    process.env.AI_RETRY_BASE_MS = '0';
    ai.redefinirEstadoIA();

    const item = parseFeed(FIXTURE, FONTE_CONJUR)[0]!;
    const base = {
      titulo: item.titulo,
      url: item.url,
      publicadoEm: item.publicadoEm,
      resumoOriginal: item.resumoOriginal,
      categoriaOficial: item.categoriaOficial,
      naturezaFonte: 'analise_juridica',
    };
    const classificacao = classificarItem(base, FONTE_CONJUR);
    const gerado = await ai.melhorarComIA(
      { ...base, fonteNome: FONTE_CONJUR.nome, orgao: FONTE_CONJUR.orgao },
      classificacao,
    );
    assert.ok(gerado);
    assert.match(systemRecebido, /ANÁLISE JORNALÍSTICA\/JURÍDICA COMPLEMENTAR/);
    assert.match(systemRecebido, /não confirma obrigação/i);
    assert.match(systemRecebido, /oQueInforma/);
    assert.match(systemRecebido, /interpretacaoAnalise/);
    assert.match(systemRecebido, /impactoEmpresarial/);
    assert.match(systemRecebido, /confirmacaoOficial/);
    assert.match(userRecebido, /"naturezaFonte":"analise_juridica"/);
    assert.equal(gerado.oQueInforma, 'A análise noticia a sancionada de nova lei tributária.'.replace('a sancionada', 'a sanção'));
    assert.ok(gerado.confirmacaoOficial.includes('não confirma'));
    assert.deepEqual(gerado.quemAfetado, ['Tecnologia/ERP']);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const chave of chaves) {
      if (originais[chave] === undefined) delete process.env[chave];
      else process.env[chave] = originais[chave];
    }
    ai.redefinirEstadoIA();
  }
});

test('conjur: interface do Radar exibe status, natureza e as quatro camadas', () => {
  const slug = readFileSync(new URL('../src/pages/radar-tributario/[slug].astro', import.meta.url), 'utf8');
  const card = readFileSync(new URL('../src/components/NewsCard.astro', import.meta.url), 'utf8');
  const transparencia = readFileSync(
    new URL('../src/components/RadarTransparencia.astro', import.meta.url),
    'utf8',
  );
  const schema = readFileSync(new URL('../src/content.config.ts', import.meta.url), 'utf8');
  const dados = readFileSync(new URL('../src/data/radar.ts', import.meta.url), 'utf8');

  for (const rotulo of [
    'O que a publicação informa',
    'Interpretação e análise',
    'Possível impacto empresarial',
    'O que precisa de confirmação oficial',
    'Análise jurídica complementar',
    'ConJur é análise jurídica complementar e não confirma obrigação tributária por si só.',
  ]) {
    assert.ok(slug.includes(rotulo), `página de detalhe sem: ${rotulo}`);
  }
  assert.ok(card.includes('data-status-verificacao'));
  assert.ok(card.includes('Análise jurídica'));
  assert.ok(card.includes("rotuloStatusVerificacao[statusVerificacao]"));
  assert.ok(card.includes('compacto && !ehAnalise'), 'análise não deve usar sinopse do veículo no card compacto');
  assert.ok(transparencia.includes('rotuloStatusVerificacao'));
  assert.ok(transparencia.includes('Análises complementares'));

  const reuniao = readFileSync(new URL('../src/pages/radar-tributario/reuniao.astro', import.meta.url), 'utf8');
  for (const rotulo of [
    'O que a publicação informa',
    'Interpretação e análise',
    'Possível impacto empresarial',
    'O que precisa de confirmação oficial',
    'A ConJur é análise jurídica complementar e não confirma obrigação tributária por si só',
  ]) {
    assert.ok(reuniao.includes(rotulo), `modo reunião sem: ${rotulo}`);
  }
  assert.ok(reuniao.includes('statusVerificacaoDaNoticia'));
  assert.ok(reuniao.includes('statusRotulo'));

  const indice = readFileSync(new URL('../src/pages/radar-tributario/index.astro', import.meta.url), 'utf8');
  assert.ok(indice.includes('Leitura em quatro camadas'));
  assert.ok(indice.includes('ConJur'));
  assert.ok(indice.includes('não confirma obrigação tributária por si só'));

  const aiFonte = readFileSync(new URL('../radar/lib/ai.mjs', import.meta.url), 'utf8');
  assert.ok(aiFonte.includes('montarPromptVerificacao(naturezaFonte)'));
  assert.ok(aiFonte.includes('não é ato oficial e não confirma obrigação tributária por si só'));
  for (const status of STATUS_VERIFICACAO) {
    assert.ok(schema.includes(`'${status}'`), `schema sem status ${status}`);
    assert.ok(dados.includes(`'${status}'`), `rótulos sem status ${status}`);
  }
  for (const campo of ['oQueInforma', 'interpretacaoAnalise', 'impactoEmpresarial', 'confirmacaoOficial']) {
    assert.ok(schema.includes(campo), `schema sem campo ${campo}`);
  }
});
test('conjur: acervo publicado é íntegro, sem duplicações e preserva a classificação editorial', () => {
  const dir = new URL('../src/content/news/', import.meta.url);
  const arquivos = readdirSync(dir).filter((nome) => nome.endsWith('.md')).sort();
  assert.ok(arquivos.length > 0, 'deve existir acervo publicado');

  const noticias = arquivos.map((nome) => lerNoticiaPublicada(nome, dir));
  const analises = noticias.filter((noticia) => noticia.campos.naturezaFonte === 'analise_juridica');
  const oficiais = noticias.filter(
    (noticia) => !noticia.campos.naturezaFonte || noticia.campos.naturezaFonte === 'oficial',
  );
  assert.ok(oficiais.length > 0, 'deve haver publicações oficiais');
  assert.ok(analises.length > 0, 'deve haver análises complementares');
  assert.equal(
    oficiais.length + analises.length,
    noticias.length,
    'toda publicação deve ser classificada como oficial ou análise complementar',
  );

  for (const noticia of noticias) {
    const { campos, nome } = noticia;
    assert.equal(campos.id, nome.replace(/\.md$/, ''), `${nome}: id deve coincidir com o arquivo`);
    for (const campo of ['titulo', 'fonte', 'fonteId', 'url', 'publicadoEm']) {
      assert.ok(String(campos[campo] ?? '').trim(), `${nome}: campo obrigatório ausente: ${campo}`);
    }
    assert.match(String(campos.url), /^https?:\/\//, `${nome}: URL inválida`);
    assert.ok(!Number.isNaN(Date.parse(String(campos.publicadoEm))), `${nome}: data de publicação inválida`);

    if (campos.naturezaFonte !== undefined) {
      assert.ok(
        NATUREZAS_FONTE.includes(String(campos.naturezaFonte)),
        `${nome}: natureza de fonte inválida`,
      );
    }
    if (campos.statusVerificacao !== undefined) {
      assert.ok(
        STATUS_VERIFICACAO.includes(String(campos.statusVerificacao)),
        `${nome}: status de verificação inválido`,
      );
    }
    if (campos.fonteId === 'conjur-tributario') {
      assert.equal(campos.naturezaFonte, 'analise_juridica', `${nome}: ConJur deve ser análise complementar`);
      assert.notEqual(
        campos.statusVerificacao,
        'confirmada_fonte_oficial',
        `${nome}: análise não pode ser promovida a confirmação oficial`,
      );
    }
    if (campos.naturezaFonte === 'analise_juridica') {
      assert.equal(campos.fonteId, 'conjur-tributario', `${nome}: análise complementar deve vir da ConJur`);
      assert.ok(
        STATUS_VERIFICACAO.includes(String(campos.statusVerificacao)),
        `${nome}: análise sem status de verificação válido`,
      );
      assert.notEqual(
        campos.statusVerificacao,
        'confirmada_fonte_oficial',
        `${nome}: análise não pode ser promovida a confirmação oficial`,
      );
    }
  }

  const urls = new Map<string, string>();
  const titulos = new Map<string, string>();
  for (const noticia of noticias) {
    const url = new URL(String(noticia.campos.url));
    url.hash = '';
    url.search = '';
    const chaveUrl = `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, '')}`.toLowerCase();
    assert.equal(urls.has(chaveUrl), false, `${noticia.nome}: URL duplicada de ${urls.get(chaveUrl)}`);
    urls.set(chaveUrl, noticia.nome);

    const chaveTitulo = String(noticia.campos.titulo)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    assert.equal(
      titulos.has(chaveTitulo),
      false,
      `${noticia.nome}: título duplicado de ${titulos.get(chaveTitulo)}`,
    );
    titulos.set(chaveTitulo, noticia.nome);
  }

  const estado = JSON.parse(
    readFileSync(new URL('../radar/state.json', import.meta.url), 'utf8'),
  ) as { itens?: Record<string, { arquivo?: string }> };
  const itensEstado = Object.entries(estado.itens ?? {});
  assert.ok(
    itensEstado.length >= noticias.length,
    'state.json deve conter o acervo publicado e o histórico de deduplicação',
  );
  const arquivados = new Set(
    readdirSync(new URL('../radar/arquivo/noticias/', import.meta.url))
      .filter((nome) => nome.endsWith('.md')),
  );

  for (const noticia of noticias) {
    const registro = estado.itens?.[String(noticia.campos.id)];
    assert.ok(registro, `${noticia.nome}: publicação sem registro no state.json`);
    assert.equal(
      basename(String(registro.arquivo ?? '')),
      noticia.nome,
      `${noticia.nome}: state.json aponta para outro arquivo`,
    );
  }
  for (const [id, registro] of itensEstado) {
    const nome = basename(String(registro.arquivo ?? ''));
    if (!nome) continue;
    assert.ok(
      arquivos.includes(nome) || arquivados.has(nome),
      `state.json: item ${id} sem arquivo publicado ou arquivado (${nome})`,
    );
  }
});

test('conjur: itens publicados têm resumoOficial sem rodapé automático do WordPress', () => {
  const dir = new URL('../src/content/news/', import.meta.url);
  const arquivos = readdirSync(dir).filter((nome) => nome.endsWith('.md'));
  assert.ok(arquivos.length > 0, 'deve existir acervo publicado');

  const analises: string[] = [];
  for (const nome of arquivos) {
    const { bloco, corpo, campos } = lerNoticiaPublicada(nome, dir);
    assert.ok(
      !/apareceu primeiro em|O post /i.test(bloco),
      `${nome}: frontmatter ainda tem rodapé automático do WordPress`,
    );
    assert.ok(bloco.includes('resumoOficial: "'), `${nome}: resumoOficial ausente`);
    if (campos.naturezaFonte === 'analise_juridica') {
      analises.push(nome);
      assert.ok(String(campos.resumoOficial ?? '').trim(), `${nome}: resumoOficial vazio`);
      assert.ok(corpo.includes('**Fonte da análise:**'), `${nome}: corpo original preservado`);
    }
  }
  assert.ok(analises.length > 0, 'deve haver análises complementares publicadas');
});

test('conjur: limpeza de rodapé WordPress preserva o texto útil da sinopse', () => {
  assert.equal(
    limparRodapeWordPress('Trecho útil da matéria. O post Título apareceu primeiro em Consultor Jurídico .'),
    'Trecho útil da matéria.',
  );
  assert.equal(limparRodapeWordPress('The post Title appeared first on Example.'), '');
  assert.equal(limparRodapeWordPress('  Texto sem rodapé.  '), 'Texto sem rodapé.');
  assert.equal(limparRodapeWordPress(null), '');
});
