import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canonizarUrl,
  chaveTitulo,
  dataBR,
  dataDoTitulo,
  dataISO,
  jsonSeguro,
  limparTexto,
  mesmoItem,
  similaridade,
  slugify,
  truncar,
  urlSegura,
  hash,
} from '../radar/lib/util.mjs';
import { parseFeed, parseHtmlNoticias, parsePlone } from '../radar/lib/parse.mjs';
import {
  classificarItem,
  ehNoticiaFiscalTributaria,
  foraDaJanelaTemporal,
  itemForaDoRadar,
  motivoForaDoEscopo,
  pareceFiscal,
} from '../radar/lib/classify.mjs';
import { idNoticia, indexarEstado, montarCorpoMarkdown, montarArquivoMarkdown } from '../radar/lib/store.mjs';
import { CATEGORIAS, FORA_DO_ESCOPO, RELEVANCIAS, fontes, fontesMonitoradas } from '../radar/sources.config.mjs';

const fonteRss = {
  id: 'teste-rss',
  nome: 'Fonte de teste',
  orgao: 'Órgão de teste',
  tipo: 'rss',
  categoriaPadrao: 'Legislação federal',
  url: 'https://exemplo.gov.br/noticias',
};

test('util: slugify remove acentos e caracteres especiais', () => {
  assert.equal(slugify('Reforma Tributária — CBS/IBS 2027!'), 'reforma-tributaria-cbs-ibs-2027');
  assert.equal(slugify('   '), '');
  assert.ok(slugify('a'.repeat(200)).length <= 80);
});

test('util: limparTexto remove tags, scripts e entidades', () => {
  assert.equal(limparTexto('<p>Ol&aacute; <strong>mundo</strong></p>'), 'Olá mundo');
  assert.equal(limparTexto('<script>alert(1)</script>Texto'), 'Texto');
  assert.equal(limparTexto('A&nbsp;&amp;&nbsp;B'), 'A & B');
  assert.equal(limparTexto(null), '');
});

test('util: truncar preserva palavra e adiciona reticências', () => {
  assert.equal(truncar('abc', 10), 'abc');
  const cortado = truncar('uma frase longa para testar o corte de texto', 20);
  assert.ok(cortado.endsWith('…'));
  assert.ok(cortado.length <= 21);
});

test('util: canonizarUrl remove utm, hash e barra final', () => {
  assert.equal(
    canonizarUrl('https://exemplo.gov.br/noticia/?utm_source=x&utm_medium=y&id=1#topo'),
    'https://exemplo.gov.br/noticia?id=1',
  );
  assert.equal(canonizarUrl('javascript:alert(1)'), null);
});

test('util: chaveTitulo e similaridade aproximam títulos equivalentes', () => {
  const a = 'Publicada a Nota Técnica 009 da NFS-e';
  const b = 'Publicada a nota técnica 009 da NFS-e!';
  assert.equal(chaveTitulo(a), chaveTitulo(b));
  assert.ok(similaridade(a, b) >= 0.9);
  assert.equal(similaridade('', ''), 0);
});

test('util: mesmoItem deduplica por URL, chave ou similaridade', () => {
  assert.ok(
    mesmoItem(
      { urlCanonica: 'https://a.gov.br/x', chaveTitulo: 'um', titulo: 'Um' },
      { urlCanonica: 'https://a.gov.br/x', chaveTitulo: 'dois', titulo: 'Dois' },
    ),
  );
  assert.ok(
    mesmoItem(
      { urlCanonica: 'https://a.gov.br/1', chaveTitulo: 'titulo igual', titulo: 'Título igual' },
      { urlCanonica: 'https://a.gov.br/2', chaveTitulo: 'titulo igual', titulo: 'Título igual' },
    ),
  );
  assert.ok(
    mesmoItem(
      { urlCanonica: 'https://a.gov.br/1', titulo: 'Liberadas novas APIs para apuração de CBS' },
      { urlCanonica: 'https://a.gov.br/2', titulo: 'Liberadas novas APIs para apuração da CBS' },
    ),
  );
  assert.equal(
    mesmoItem(
      { urlCanonica: 'https://a.gov.br/1', titulo: 'Notícia sobre ICMS' },
      { urlCanonica: 'https://a.gov.br/2', titulo: 'Evento discute reforma tributária' },
    ),
    false,
  );
});

test('util: atos normativos distintos do mesmo mês não são duplicados', () => {
  // Regressão 24/12/2026: tokens numéricos curtos eram ignorados e todo ato
  // do mesmo mês/ano tinha similaridade 1 com o primeiro já coletado
  // (Atos Conjuntos 12-27 e Técnicos 14/16 nunca entravam no Radar).
  const ato19 = 'ATO CONJUNTO RFB/CGIBS Nº 19, DE 18 DE DEZEMBRO DE 2026';
  const ato20 = 'ATO CONJUNTO RFB/CGIBS Nº 20, DE 18 DE DEZEMBRO DE 2026';
  const ato27 = 'ATO CONJUNTO RFB/CGIBS Nº 27, DE 22 DE DEZEMBRO DE 2026';
  assert.ok(similaridade(ato19, ato20) < 0.9);
  assert.equal(mesmoItem({ titulo: ato19 }, { titulo: ato20 }), false);
  assert.equal(mesmoItem({ titulo: ato19 }, { titulo: ato27 }), false);
  assert.equal(mesmoItem({ titulo: ato19 }, { titulo: ato19 }), true);
  assert.equal(
    mesmoItem(
      { titulo: 'RESOLUÇÃO CGIBS Nº 13, DE 22 DE JULHO DE 2026' },
      { titulo: 'RESOLUÇÃO CGIBS Nº 14, DE 29 DE JULHO DE 2026' },
    ),
    false,
  );
});

test('util: dataISO aceita ISO, data brasileira e data extensa', () => {
  assert.equal(dataISO('2026-12-14T12:00:00.000Z'), '2026-12-14T12:00:00.000Z');
  assert.equal(dataISO('08/12/2026'), '2026-12-08T03:00:00.000Z');
  assert.equal(dataISO('08/12/2026 14:30'), '2026-12-08T17:30:00.000Z');
  assert.equal(dataISO('08 de dezembro de 2026'), '2026-12-08T15:00:00.000Z');
  assert.equal(dataISO('sem data'), null);
});

test('util: dataBR formata no fuso de São Paulo', () => {
  assert.equal(dataBR('2026-12-14T12:00:00.000Z'), '14/12/2026');
});

test('util: urlSegura aceita apenas http(s)', () => {
  assert.equal(urlSegura('https://exemplo.gov.br'), 'https://exemplo.gov.br/');
  assert.equal(urlSegura('javascript:alert(1)'), null);
  assert.equal(urlSegura('data:text/html,oi'), null);
  assert.equal(urlSegura('nao-e-url'), null);
});

test('util: jsonSeguro escapa abertura de tag', () => {
  assert.equal(jsonSeguro({ x: '</script>' }), '{"x":"\\u003c/script>"}');
  assert.equal(hash('abc').length, 64);
});

test('parse: RSS 2.0 com CDATA e categorias', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0">
    <channel>
      <title>Notícias</title>
      <item>
        <title><![CDATA[Publicada a Nota Técnica 009 da NFS-e]]></title>
        <link>https://exemplo.gov.br/noticia-1?utm_source=rss</link>
        <description><![CDATA[<p>Resumo <strong>oficial</strong> da nota.</p>]]></description>
        <pubDate>Tue, 08 Dec 2026 12:00:00 GMT</pubDate>
        <category>NFS-e</category>
      </item>
      <item>
        <title>Segunda notícia</title>
        <link>https://exemplo.gov.br/noticia-2</link>
        <description>Outro resumo.</description>
      </item>
    </channel>
  </rss>`;

  const itens = parseFeed(xml, fonteRss);
  assert.equal(itens.length, 2);
  assert.equal(itens[0]!.titulo, 'Publicada a Nota Técnica 009 da NFS-e');
  assert.equal(itens[0]!.url, 'https://exemplo.gov.br/noticia-1?utm_source=rss');
  assert.equal(itens[0]!.urlCanonica, 'https://exemplo.gov.br/noticia-1');
  assert.equal(itens[0]!.resumoOriginal, 'Resumo oficial da nota.');
  assert.equal(itens[0]!.categoriaOficial, 'NFS-e');
  assert.equal(itens[0]!.fonteId, 'teste-rss');
  assert.match(itens[0]!.publicadoEm ?? '', /^2026-12-08/);
});

test('fontes: Agência Brasil permanece cadastrada como fonte jornalística, mas só para revisão manual', () => {
  const fonte = fontes.find((item) => item.id === 'agencia-brasil-economia');
  assert.ok(fonte, 'fonte Agência Brasil deve estar cadastrada');
  assert.equal(fonte.tipo, 'rss');
  assert.equal(fonte.url, 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml');
  assert.equal(fonte.ativo, false);
  assert.equal(fontesMonitoradas.find((item) => item.id === 'agencia-brasil-economia')?.coletaAutomatica, false);
  assert.equal(fonte.naturezaFonte, 'analise_jornalistica');
  assert.equal(fonte.enriquecer, false);
  assert.match(fonte.observacao, /não normativa/i);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel><title>Agência Brasil - Economia</title>
    <item>
      <title>STF analisa acordo sobre cronograma tributário</title>
      <link>https://agenciabrasil.ebc.com.br/economia/noticia/2026-12/exemplo</link>
      <description>Notícia jornalística sobre o cronograma dos tributos.</description>
      <pubDate>Mon, 21 Dec 2026 22:00:00 GMT</pubDate>
      <category>Economia</category>
    </item>
  </channel></rss>`;
  const itens = parseFeed(xml, fonte);
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.fonteId, fonte.id);
  assert.equal(itens[0]!.titulo, 'STF analisa acordo sobre cronograma tributário');
});

test('parse: RSS 1.0/RDF com link em objeto e filtro de tipo', () => {
  const xml = `<?xml version="1.0"?>
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/">
    <channel rdf:about="https://exemplo.gov.br">
      <title>Últimas notícias</title>
      <items><rdf:Seq><rdf:li rdf:resource="https://exemplo.gov.br/a"/></rdf:Seq></items>
    </channel>
    <item rdf:about="https://exemplo.gov.br/a">
      <title>Notícia fiscal</title>
      <link>https://exemplo.gov.br/a</link>
      <description>Descrição da notícia fiscal.</description>
      <type>Document</type>
    </item>
    <item rdf:about="https://exemplo.gov.br/pasta">
      <title>Pasta institucional</title>
      <link>https://exemplo.gov.br/pasta</link>
      <type>Folder</type>
    </item>
    <item rdf:about="https://exemplo.gov.br/imagem">
      <title>Imagem</title>
      <link>https://exemplo.gov.br/imagem</link>
      <type>Image</type>
    </item>
  </rdf:RDF>`;

  const itens = parseFeed(xml, fonteRss);
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.titulo, 'Notícia fiscal');
});

test('parse: Atom com entry, link href e summary', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
  <feed xmlns="http://www.w3.org/2005/Atom">
    <title>Feed</title>
    <entry>
      <title>Reforma Tributária: nova regra</title>
      <link rel="alternate" href="https://exemplo.gov.br/atom-1"/>
      <summary>Resumo da nova regra.</summary>
      <updated>2026-12-14T10:00:00Z</updated>
    </entry>
  </feed>`;

  const itens = parseFeed(xml, { ...fonteRss, tipo: 'atom' });
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.url, 'https://exemplo.gov.br/atom-1');
  assert.equal(itens[0]!.resumoOriginal, 'Resumo da nova regra.');
});

test('parse: feed vazio lança erro claro', () => {
  assert.throws(() => parseFeed('<rss><channel></channel></rss>', fonteRss), /Nenhum item/);
});

test('parse: API Plone 6 ignora pastas e lê notícias', () => {
  const dados = {
    items: [
      {
        '@type': 'Document',
        '@id': 'https://www.gov.br/nfse/pt-br/noticias/ultimas-noticias',
        title: 'Últimas notícias',
      },
      {
        '@type': 'News Item',
        '@id': 'https://www.gov.br/nfse/pt-br/noticias/nota-tecnica-009',
        title: 'Publicada a Nota Técnica 009',
        effective: '2026-12-08T12:00:00+00:00',
      },
    ],
  };

  const itens = parsePlone(dados, { ...fonteRss, id: 'nfse-noticias' });
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.titulo, 'Publicada a Nota Técnica 009');
  assert.equal(itens[0]!.url, 'https://www.gov.br/nfse/pt-br/noticias/nota-tecnica-009');
  assert.equal(itens[0]!.publicadoEm, '2026-12-08T12:00:00.000Z');
  assert.equal(itens[0]!.fonteId, 'nfse-noticias');
  assert.throws(() => parsePlone({ items: [] }, fonteRss), /Nenhum item/);
});

test('parse: HTML com seletores e URL relativa', () => {
  const fonteHtml = {
    id: 'teste-html',
    nome: 'Página de teste',
    orgao: 'Órgão de teste',
    tipo: 'html',
    url: 'https://exemplo.gov.br/nfse/noticias',
    categoriaPadrao: 'NFS-e',
    seletores: {
      item: 'article.noticia',
      titulo: 'h2 a',
      data: 'time',
      categoriaOficial: '.categoria',
      resumo: 'p.resumo',
    },
  };

  const html = `<html><body>
    <article class="noticia">
      <h2><a href="/noticias/primeira">Primeira notícia da NFS-e</a></h2>
      <time>08/12/2026</time>
      <span class="categoria">NFS-e</span>
      <p class="resumo">Resumo da primeira notícia.</p>
    </article>
    <article class="noticia">
      <h2><a href="segunda">Segunda notícia</a></h2>
      <time>09/12/2026</time>
      <p class="resumo">Resumo da segunda.</p>
    </article>
  </body></html>`;

  const itens = parseHtmlNoticias(html, fonteHtml);
  assert.equal(itens.length, 2);
  assert.equal(itens[0]!.url, 'https://exemplo.gov.br/noticias/primeira');
  assert.equal(itens[0]!.resumoOriginal, 'Resumo da primeira notícia.');
  assert.equal(itens[0]!.categoriaOficial, 'NFS-e');
  assert.equal(itens[1].url, 'https://exemplo.gov.br/nfse/segunda');
});

test('parse: HTML com painel CGIBS (PDF, data na ementa e título limpo)', () => {
  const fonteAto = {
    id: 'cgibs-atos-conjuntos',
    nome: 'CGIBS — Atos Conjuntos',
    orgao: 'CGIBS / Receita Federal',
    tipo: 'html',
    url: 'https://www.cgibs.gov.br/atos-conjuntos',
    categoriaPadrao: 'Reforma Tributária',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-heading .panel-title',
      link: '.panel-body a[href*=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
      resumo: '.panel-body p strong',
    },
  };

  const html = `<html><body><article>
    <div class="panel-group accordion"><div class="panel panel-default">
      <div class="panel-heading">
        <h4 class="panel-title">ATO CONJUNTO RFB/CGIBS&nbsp;Nº 1, DE 22 DE DEZEMBRO DE 2025</h4>
      </div>
      <div class="panel-collapse collapse in"><div class="panel-body">
        <p><a href="/upload/arquivos/ato-conjunto-1.pdf" download="">
          ATO CONJUNTO RFB CGIBS Nº 1 (.pdf 160,22 KBytes)
        </a></p>
        <p><strong>Dispõe sobre as obrigações acessórias do IBS e da CBS em 2026.</strong></p>
        <p>Publicado somente no DOU em 23/12/2025 (ver Art. 5º)</p>
      </div></div>
    </div></div>
  </article></body></html>`;

  const itens = parseHtmlNoticias(html, fonteAto);
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.titulo, 'ATO CONJUNTO RFB/CGIBS Nº 1, DE 22 DE DEZEMBRO DE 2025');
  assert.equal(itens[0]!.url, 'https://www.cgibs.gov.br/upload/arquivos/ato-conjunto-1.pdf');
  assert.equal(itens[0]!.publicadoEm, '2025-12-23T03:00:00.000Z');
  assert.equal(itens[0]!.resumoOriginal, 'Dispõe sobre as obrigações acessórias do IBS e da CBS em 2026.');
});

test('parse: HTML com pares de low-surrogates inválidos não derruba o coletor', () => {
  const fonteHtml = {
    id: 'teste-html-surrogate',
    nome: 'Página de teste',
    orgao: 'Órgão de teste',
    tipo: 'html',
    url: 'https://exemplo.gov.br/noticias',
    categoriaPadrao: 'Legislação federal',
    seletores: {
      item: 'article.noticia',
      titulo: 'h2 a',
    },
  };
  // CVE-2026-133245/GHSA-wp8c-jm64-5g84: duas low surrogates adjacentes
  // não podem provocar RangeError no parser ao ler HTML externo.
  const html = `<article class="noticia">
    <h2><a href="/noticia">Publicação fiscal</a></h2>
    <p>conteúdo externo \uDC00\uDC00</p>
  </article>`;
  const itens = parseHtmlNoticias(html, fonteHtml);
  assert.equal(itens.length, 1);
  assert.equal(itens[0]!.titulo, 'Publicação fiscal');
});

test('parse: HTML sem item lança erro de seletores', () => {
  const fonteHtml = {
    ...fonteRss,
    tipo: 'html',
    seletores: { item: 'article.nao-existe', titulo: 'h2' },
  };
  assert.throws(() => parseHtmlNoticias('<html><body></body></html>', fonteHtml), /Nenhum item/);
});

test('classify: filtra assunto não fiscal sem olhar o corpo', () => {
  assert.ok(pareceFiscal({ titulo: 'Receita Federal publica novo Ato Conjunto sobre CBS' }));
  assert.ok(pareceFiscal({ titulo: 'Notícia institucional', categoriaOficial: 'NFS-e' }));
  assert.equal(
    pareceFiscal({
      titulo: 'Receita Federal entrega medalha de mérito',
      resumoOriginal: 'Evento cita temas tributários no rodapé.',
    }),
    false,
  );
  assert.equal(
    pareceFiscal({ titulo: 'Crédito suplementar prevê R$ 3,15 milhões para ações em bacias hidrográficas' }),
    false,
    'crédito orçamentário não deve ser confundido com crédito tributário',
  );
  assert.ok(pareceFiscal({ titulo: 'Receita publica nova regra de crédito fiscal' }));
  assert.ok(pareceFiscal({ titulo: 'Crédito presumido de CBS e IBS para produtor rural' }));
});


test('Radar público: só entram manchetes com assunto fiscal ou tributário direto', () => {
  const positivos = [
    { titulo: 'Comunicado conjunto define início da incidência da CBS, do IBS e do Imposto Seletivo em março de 2027' },
    { titulo: 'SEF/MG automatiza autorização para facilitar pagamento do ICMS/ST' },
    { titulo: 'Emissor Nacional Web da NFS-e passa a disponibilizar quatro novos grupos de operações' },
    { titulo: 'Remuneração variável de administrador pode ser deduzida do lucro real' },
    { titulo: 'Empresas podem usar saldo credor de PIS e Cofins para compensar débitos da CBS' },
    { titulo: 'Ato Conjunto RFB/CGIBS nº 27, de 22 de dezembro de 2026' },
    { titulo: 'Bloqueio bancário na execução fiscal e a proteção dos 40 salários mínimos' },
    { titulo: 'IPTU 2027: Prefeitura divulga calendário de vencimentos e desconto' },
    { titulo: 'VRTE terá novo valor no Espírito Santo em 2027' },
    {
      titulo: 'Releases 1, 2 e 3 da Nota Técnica 009 são disponibilizadas em Ambiente de Produção',
      categoria: 'Tecnologia e ERP',
      resumo: 'A Plataforma Nacional da NFS-e implantou evoluções para suportar novos fatos geradores da Reforma Tributária.',
      fonteId: 'nfse-noticias',
    },
    {
      titulo: 'Publicada Nota Técnica SE/CGNFS-e nº 007 com Atualizações e Esclarecimentos',
      categoria: 'Tecnologia e ERP',
      fonteId: 'nfse-noticias',
    },
  ];
  for (const item of positivos) {
    assert.equal(ehNoticiaFiscalTributaria(item), true, item.titulo);
  }

  const negativos = [
    {
      titulo: 'Receita Federal comenta nesta sexta-feira a arrecadação do mês',
      categoria: 'Legislação federal',
      resumo: 'Coletiva de imprensa para comentar os dados mensais.',
    },
    {
      titulo: 'Portal Tributação sobre o Consumo fica temporariamente indisponível',
      categoria: 'Reforma Tributária',
    },
    {
      titulo: 'Fórum discute Reforma Tributária e competitividade no comércio',
      categoria: 'Reforma Tributária',
    },
    {
      titulo: 'Recurso que não contesta fundamentos da sentença é inadmissível',
      categoria: 'Legislação federal',
      resumo: 'A matéria trata de procedimento recursal genérico.',
    },
    {
      titulo: 'Privilégios do Estado devedor e a democracia fragilizada',
      categoria: 'Legislação federal',
    },
    {
      titulo: 'Notícia institucional sobre calendário de eventos',
      categoria: 'Tributário',
      resumo: 'Menção incidental a temas fiscais no rodapé.',
    },
  ];
  for (const item of negativos) {
    assert.equal(ehNoticiaFiscalTributaria(item), false, item.titulo);
  }

  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'Concilia Contagem: prazo para negociar débitos',
      categoria: 'ISSQN',
      resumo: 'Contribuintes podem regularizar débitos de ISSQN e taxas municipais inscritos em dívida ativa.',
    }),
    true,
    'resumo tributário só complementa uma categoria tributária específica, como ISSQN',
  );

  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'Comunicado institucional sobre nova funcionalidade',
      categoria: 'NFS-e',
      resumo: 'Atualização administrativa, sem detalhes adicionais.',
    }),
    false,
    'categoria sozinha não deve liberar comunicado genérico',
  );
  // Ato administrativo interno do órgão (remuneração/diárias de servidores)
  // não vira pauta empresarial só porque o título cita CGIBS.
  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'RESOLUÇÃO CGIBS Nº 25, DE 30 DE DEZEMBRO DE 2026',
      categoria: 'IBS',
      resumo: 'A Resolução CGIBS nº 25/2026 institui vantagens remuneratórias para servidores de carreira cedidos ao Comitê Gestor e disciplina a remuneração dos membros do Conselho Superior, incluindo parcela fixa mensal e jeton por participação em sessões.',
    }),
    false,
    'vantagens remuneratórias de servidores cedidos ficam fora do Radar',
  );
  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'RESOLUÇÃO CGIBS Nº 26, DE 30 DE DEZEMBRO DE 2026',
      categoria: 'IBS',
      resumo: 'A Resolução CGIBS nº 26/2026 estabelece regras para convocação, autorização, custeio e prestação de contas de deslocamentos institucionais. Define critérios para diárias e passagens nacionais e internacionais.',
    }),
    false,
    'diárias e deslocamentos institucionais ficam fora do Radar',
  );
  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'ATO CONJUNTO RFB/CGIBS Nº 28, DE 29 DE DEZEMBRO DE 2026',
      categoria: 'IBS',
      resumo: 'Estende ao período de 1º de janeiro a 28 de fevereiro de 2027 a aplicação do Ato Conjunto RFB/CGIBS nº 5, sobre conformidade na adaptação à Reforma Tributária.',
    }),
    true,
    'ato conjunto fiscal do CGIBS continua no Radar',
  );

  for (const titulo of [
    'CARF decide sobre contribuição previdenciária sobre jeton de conselheiros',
    'Solução de Consulta trata de diárias de deslocamento e IRRF',
    'STJ afasta IR sobre vantagens remuneratórias de servidores',
  ]) {
    assert.equal(
      ehNoticiaFiscalTributaria({ titulo, categoria: 'IBS', resumo: titulo }),
      true,
      `tema fiscal forte não cai na trava administrativa: ${titulo}`,
    );
  }

  assert.equal(
    ehNoticiaFiscalTributaria({
      titulo: 'Atualização do sistema emissor',
      categoria: 'NFS-e',
      resumo: 'Nova rotina de emissão de NFS-e para operações sujeitas ao ISSQN.',
    }),
    true,
    'resumo pode complementar manchete curta quando a categoria é específica',
  );
});

test('datas: data do ato no título prevalece sobre a disponibilização no site', () => {
  assert.equal(
    dataDoTitulo('ATO CONJUNTO RFB/CGIBS Nº 11, DE 9 DE DEZEMBRO DE 2026'),
    '2026-12-09T03:00:00.000Z',
  );
  assert.equal(
    dataDoTitulo('ATO TÉCNICO CONJUNTO RFB/CGIBS Nº 3, DE 02 DE SETEMBRO DE 2026'),
    '2026-09-02T03:00:00.000Z',
  );
  assert.equal(dataDoTitulo('Notícia sem data no título'), null);
});

test('datas: ISO sem fuso é lida como horário de Brasília', () => {
  assert.equal(dataISO('2026-12-09'), '2026-12-09T03:00:00.000Z');
  assert.equal(dataISO('2026-12-09T14:30'), '2026-12-09T17:30:00.000Z');
  assert.equal(dataISO('2026-12-09T14:30:00Z'), '2026-12-09T14:30:00.000Z');
  assert.equal(dataISO('09/12/2026'), '2026-12-09T03:00:00.000Z');
});

test('parse: ato usa a data do título, não a data de disponibilização do PDF', () => {
  const html = `
    <article>
      <div class="panel panel-default">
        <div class="panel-heading">
          <h4 class="panel-title">ATO TÉCNICO CONJUNTO Nº 15, DE 9 DE DEZEMBRO DE 2026</h4>
        </div>
        <div class="panel-body">
          <p><a href="/arquivos/ato-15.pdf">Ato Técnico 15 (.pdf)</a></p>
          <p>Publicado e disponibilizado no site do CGIBS em 15/12/2026</p>
        </div>
      </div>
    </article>`;
  const fonte = {
    id: 'teste-ato',
    nome: 'Atos de teste',
    orgao: 'Órgão de teste',
    tipo: 'html',
    dataDoTitulo: true,
    categoriaPadrao: 'Reforma Tributária',
    url: 'https://exemplo.gov.br/atos',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-title',
      link: '.panel-body a[href$=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
    },
  };
  const [item] = parseHtmlNoticias(html, fonte);
  assert.equal(item.publicadoEm, '2026-12-09T03:00:00.000Z');
});

test('config: filtro de escopo descarta pauta administrativa e preserva atos', () => {
  const fora = new RegExp(FORA_DO_ESCOPO, 'i');
  assert.ok(fora.test('Manutenção no ambiente do CNPJ neste sábado'));
  assert.ok(fora.test('Receita Federal lança nova edição da Revista de Estudos Tributários'));
  assert.ok(fora.test('Receita Federal participa da entrega do Selo Gertrudes Maria'));
  assert.ok(!fora.test('ATO CONJUNTO RFB/CGIBS Nº 11, DE 9 DE DEZEMBRO DE 2026'));
  assert.ok(!fora.test('Liberadas novas APIs para Apuração de CBS'));
});

test('config: escopo descarta reuniões, eventos, apreensões e operações sem regra nova', () => {
  const fora = new RegExp(FORA_DO_ESCOPO, 'i');
  const descartar = [
    'Comitê Gestor da NFS-e e Fiscos da União, Estados e Municípios reúnem-se em São Paulo',
    'Comitê Gestor da NFS-e se reúne em Belo Horizonte/MG para homologar novas funcionalidades',
    'Receita Federal retém mercadorias avaliadas em R$ 2,2 milhões durante fiscalização de ônibus',
    'Operação Nafta II identifica R$ 1,18 bilhão em pedidos de ressarcimento sem respaldo',
    'Operação Blefe apura indícios de crimes tributário e financeiro no setor de apostas online',
    'Receita Federal conclui Operação Panaceia com mais de R$ 2,5 bilhões em créditos tributários lançados',
    'Comitê Gestor e Receita Federal informam ajuste temporário no retorno do Fechamento Mensal da DeRE',
  ];
  for (const titulo of descartar) assert.ok(fora.test(titulo), `não descartou: ${titulo}`);

  const manter = [
    'ATO CONJUNTO RFB/CGIBS Nº 11, DE 9 DE DEZEMBRO DE 2026',
    'Liberadas novas APIs para Apuração de CBS',
    'Resolução CGIBS nº 23 regulamenta obrigações acessórias do IBS',
    'Receita Federal publica nova regra de crédito de PIS/Cofins',
    'Operação de importação por encomenda tem novas regras de tributação',
  ];
  for (const titulo of manter) assert.ok(!fora.test(titulo), `descartou indevidamente: ${titulo}`);
});

test('classify: reunião com ato normativo não é descartada pelo título', () => {
  assert.equal(motivoForaDoEscopo('Reunião do Confaz aprova convênio de ICMS'), null);
  assert.equal(
    motivoForaDoEscopo('Comitê se reúne para homologar novas funcionalidades'),
    'se reúne',
  );
  assert.ok(itemForaDoRadar({ titulo: 'Receita apreende mercadorias em fiscalização de trânsito' }));
  assert.equal(itemForaDoRadar({ titulo: 'Resolução CGIBS regulamenta obrigações do IBS' }), null);
});

test('classify: malha fina de pessoa física fica fora; homologação de acordo fica dentro', () => {
  // Coleta de 22/12/2026 (PR #184): lote de restituição do IRPF entrou como
  // "Legislação federal" porque o título não trazia "IRPF" nem "lote residual".
  assert.ok(
    itemForaDoRadar({
      titulo: 'Receita abre consulta a lote da malha fina do Imposto de renda',
    }),
  );
  assert.ok(
    itemForaDoRadar({
      titulo: 'Receita Federal abre consulta ao lote residual de restituição do IRPF 2026',
    }),
  );
  // Homologação de acordo judicial que muda o cronograma não é pauta
  // operacional de homologação de sistema.
  assert.equal(
    itemForaDoRadar({
      titulo: 'Toffoli homologa acordo que adia reforma tributária em dois meses',
    }),
    null,
  );
  assert.ok(
    itemForaDoRadar({
      titulo: 'Comitê Gestor da NFS-e se reúne para homologar novas funcionalidades',
    }),
  );
});

test('classify: forma normativa isolada não recebe Relevante sem impacto empresarial explícito', () => {
  const administrativo = classificarItem(
    {
      titulo: 'RESOLUÇÃO CGIBS Nº 17, DE 30 DE JULHO DE 2026',
      resumoOriginal: 'Atribui competências à Diretoria Executiva e às suas Diretorias para a aprovação de atos técnicos de natureza operacional relativos aos sistemas e às plataformas digitais administrados pelo Comitê Gestor do IBS.',
      publicadoEm: null,
    },
    fonteRss,
  );
  assert.equal(administrativo.relevancia, 'Atenção');
  assert.match(administrativo.motivoRelevancia, /sem impacto empresarial explícito/);

  const empresarial = classificarItem(
    {
      titulo: 'ATO CONJUNTO RFB/CGIBS Nº 14',
      resumoOriginal: 'Fixa os fatores de redução e as margens presumidas aplicáveis à base de cálculo da CBS e do IBS na importação de serviços financeiros.',
      publicadoEm: null,
    },
    fonteRss,
  );
  assert.equal(empresarial.relevancia, 'Relevante');
  assert.match(empresarial.motivoRelevancia, /impacto empresarial/);
});

test('classify: decisão que adia a cobrança é Relevante; reação ao adiamento, não', () => {
  const fonte = { ...fonteRss, naturezaFonte: 'analise_jornalistica' };
  const decisao = classificarItem(
    {
      titulo: 'Toffoli homologa acordo que adia reforma tributária em dois meses',
      resumoOriginal: '',
      publicadoEm: null,
    },
    fonte,
  );
  assert.equal(decisao.categoria, 'Reforma Tributária');
  assert.equal(decisao.relevancia, 'Relevante');
  assert.match(decisao.motivoRelevancia, /cronograma de cobrança/);

  const reacao = classificarItem(
    {
      titulo: 'Setor produtivo elogia adiamento da reforma tributária pelo governo',
      resumoOriginal: '',
      publicadoEm: null,
    },
    fonte,
  );
  assert.equal(reacao.relevancia, 'Informativo');
});

test('classify: janela de três anos separa publicação antiga de recente', () => {
  const referencia = Date.parse('2026-12-15T12:00:00.000Z');
  assert.equal(foraDaJanelaTemporal({ publicadoEm: '2018-09-10T03:00:00.000Z' }, referencia), true);
  assert.equal(foraDaJanelaTemporal({ publicadoEm: '2026-12-14T12:00:00.000Z' }, referencia), false);
  assert.equal(foraDaJanelaTemporal({ publicadoEm: null }, referencia), false);
});

test('classify: termos curtos não casam dentro de palavras maiores', () => {
  assert.equal(pareceFiscal({ titulo: 'Comissão aprova calendário de trabalhos' }), false);
  assert.equal(pareceFiscal({ titulo: 'Meio ambiente e infraestrutura' }), false);
  assert.ok(pareceFiscal({ titulo: 'Receita Federal publica regra sobre IBS' }));
});

test('classify: IPVA, UFEMG e papel imune são fiscais; descaminhos metafórico não é crime', () => {
  // Exemplos reais das fontes em 24/12/2026 que o filtro descartava.
  assert.ok(pareceFiscal({ titulo: 'Governo de Minas divulga datas de vencimentos e valores do IPVA 2027' }));
  assert.ok(pareceFiscal({ titulo: 'Secretaria de Fazenda publica resolução que estabelece valor da UFEMG para 2027' }));
  assert.ok(
    pareceFiscal({
      titulo: 'Receita Federal disponibiliza formulário eletrônico para solicitações relacionadas ao Registro Especial de Controle de Papel Imune',
    }),
  );
  assert.equal(
    itemForaDoRadar({ titulo: 'Caminhos e descaminhos da reforma: quem paga a conta de tantas surpresas?' }),
    null,
  );
  assert.ok(itemForaDoRadar({ titulo: 'Descaminho de mercadorias é alvo de fiscalização na fronteira' }));
});

test('classify: categoria e relevância respeitam os vocabulários', () => {
  const item = {
    titulo: 'Publicada a Nota Técnica 009 com evoluções da NFS-e',
    resumoOriginal: 'A nota técnica altera o leiaute e o prazo de implantação da NFS-e.',
    publicadoEm: '2026-12-14T12:00:00.000Z',
  };
  const resultado = classificarItem(item, fonteRss);

  assert.ok(CATEGORIAS.includes(resultado.categoria));
  assert.ok(RELEVANCIAS.includes(resultado.relevancia));
  assert.equal(resultado.origemResumo, 'automatico');
  assert.match(resultado.motivoRelevancia, /classificação é indicativa/i);
  assert.match(resultado.analiseWlf, /leitura gerada automaticamente/i);
  assert.match(resultado.resumo, /resumo automático/i);
});

test('classify: urgência só com termo explícito de prazo imediato', () => {
  const urgente = classificarItem(
    { titulo: 'Sistema entra em vigor hoje com prazo final para emissão', publicadoEm: null },
    fonteRss,
  );
  assert.equal(urgente.relevancia, 'Urgente');

  const informativo = classificarItem(
    { titulo: 'Órgão realiza reunião institucional', publicadoEm: null },
    fonteRss,
  );
  assert.equal(informativo.relevancia, 'Informativo');
});

test('classify: fallback usa a categoria padrão da fonte', () => {
  const fonte = { ...fonteRss, categoriaPadrao: 'NFS-e' };
  const resultado = classificarItem({ titulo: 'Comunicado geral', publicadoEm: null }, fonte);
  assert.equal(resultado.categoria, 'NFS-e');
});

test('store: idNoticia é estável, seguro e inclui data', () => {
  const noticia = {
    titulo: 'Notícia com Acentuação e Símbolos!',
    url: 'https://exemplo.gov.br/noticia',
    publicadoEm: '2026-12-14T12:00:00.000Z',
  };
  const id = idNoticia(noticia);
  assert.match(id, /^2026-12-14-noticia-com-acentuacao-e-simbolos-[a-f0-9]{8}$/);
  assert.equal(idNoticia({ ...noticia }), id);
  assert.notEqual(idNoticia({ ...noticia, url: 'https://exemplo.gov.br/outra' }), id);
});

test('store: corpo Markdown distingue conteúdo jornalístico da Agência Brasil e análise jurídica da ConJur', () => {
  const agencia = montarCorpoMarkdown({
    naturezaFonte: 'analise_jornalistica',
    fonte: 'Agência Brasil — Economia',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/exemplo',
    origemResumo: 'automatico',
    resumo: 'Análise jornalística da Agência Brasil sobre tema tributário.',
    confirmacaoOficial: 'A Agência Brasil é fonte jornalística complementar e não confirma obrigação tributária.',
  });
  assert.match(agencia, /Conteúdo jornalístico complementar/);
  assert.match(agencia, /Fonte jornalística/);
  assert.match(agencia, /Agência Brasil/);
  assert.doesNotMatch(agencia, /ConJur/);

  const conjur = montarCorpoMarkdown({
    naturezaFonte: 'analise_juridica',
    fonte: 'ConJur — Tributário',
    url: 'https://conjur.com.br/exemplo',
    origemResumo: 'automatico',
    resumo: 'Análise jurídica da ConJur sobre tema tributário.',
    confirmacaoOficial: 'A ConJur é fonte de análise jurídica complementar.',
  });
  assert.match(conjur, /Análise jurídica complementar/);
  assert.match(conjur, /Fonte da análise/);
  assert.match(conjur, /ConJur/);
  assert.doesNotMatch(conjur, /Agência Brasil/);
});

test('store: arquivo Markdown usa delimitadores e quebras de linha reais no frontmatter', () => {
  const markdown = montarArquivoMarkdown({
    id: 'teste-radar-frontmatter-12345678',
    titulo: 'Notícia de teste do Radar',
    fonte: 'Agência Brasil — Economia',
    fonteId: 'agencia-brasil-economia',
    orgao: 'Agência Brasil / EBC',
    url: 'https://agenciabrasil.ebc.com.br/economia/noticia/exemplo',
    publicadoEm: '2026-12-22T08:00:00.000Z',
    coletadoEm: '2026-12-22T08:10:00.000Z',
    categoria: 'Reforma Tributária',
    relevancia: 'Informativo',
    motivoRelevancia: 'Classificação indicativa.',
    resumoOficial: 'Texto de origem para teste.',
    resumo: 'Resumo automático de teste.',
    analiseWlf: 'Conteúdo jornalístico complementar de teste.',
    origemResumo: 'automatico',
    naturezaFonte: 'analise_jornalistica',
    statusVerificacao: 'analise_jornalistica_juridica',
    verificado: false,
    revisado: false,
  });

  assert.ok(markdown.startsWith('---\n'), 'o frontmatter deve começar em uma linha própria');
  assert.ok(markdown.includes('\n---\n\nConteúdo jornalístico complementar'));
  assert.doesNotMatch(markdown, /^---\\n/m, 'não pode gravar os caracteres literais \\n');
});
test('store: indexarEstado monta conjuntos de URL e título', () => {
  const estado = {
    itens: {
      a: { urlCanonica: 'https://a.gov.br/1', chaveTitulo: 'titulo a' },
      b: { urlCanonica: 'https://a.gov.br/2', chaveTitulo: 'titulo b' },
      c: null,
    },
  };
  const indice = indexarEstado(estado);
  assert.equal(indice.urls.size, 2);
  assert.equal(indice.titulos.size, 2);
  assert.equal(indice.registros.length, 2);
});

test('config: fontes ativas têm id único e categoria válida', () => {
  const ativas = fontes.filter((fonte) => fonte.ativo !== false);
  assert.ok(ativas.length >= 1);
  const ids = new Set();
  for (const fonte of ativas) {
    assert.ok(!ids.has(fonte.id), `id duplicado: ${fonte.id}`);
    ids.add(fonte.id);
    assert.ok(CATEGORIAS.includes(fonte.categoriaPadrao), `categoria inválida em ${fonte.id}`);
    assert.match(fonte.url, /^https:\/\//);
  }
});

test('config: resoluções do CGIBS descartam atos internos, não os fiscais', () => {
  const resolucoes = fontes.find((fonte) => fonte.id === 'cgibs-resolucoes');
  assert.ok(resolucoes?.excluirConteudo, 'fonte sem excluirConteudo');
  const filtro = new RegExp(resolucoes.excluirConteudo, 'i');

  const internos = [
    'Publica a Proposta Orçamentária do Comitê Gestor do IBS para 2026.',
    'Dispõe sobre o processo de eleição do Presidente e dos Vice-Presidentes do CGIBS.',
    'Institui Comissões de Trabalho de caráter transitório no âmbito do CGIBS.',
    'Institui o Sistema Eletrônico de Informações – SEI como sistema oficial.',
    'Adota o marco regulamentar federal de licitações e contratações.',
    'Estabelece diretrizes para a ampliação da força de trabalho do CGIBS.',
    'Dispõe sobre a tipologia e a publicidade dos atos do CGIBS.',
  ];
  for (const ementa of internos) assert.ok(filtro.test(ementa), `não excluiu: ${ementa}`);

  const fiscais = [
    'Regulamenta o Imposto sobre Bens e Serviços (IBS) e dá outras providências.',
    'Altera a Resolução CGIBS nº 6, de 30 de abril de 2026, que regulamenta o IBS.',
    'Dispõe sobre obrigações acessórias do IBS e da CBS.',
  ];
  for (const ementa of fiscais) assert.ok(!filtro.test(ementa), `excluiu indevidamente: ${ementa}`);
});

test('classify: categoria editorial genérica não transforma assunto alheio em notícia fiscal', () => {
  assert.equal(
    pareceFiscal({
      titulo: 'Torcedores precisarão de cadastro em estádios para mais de 20 mil pessoas',
      categoriaOficial: 'Tributário',
    }),
    false,
  );
  assert.equal(
    pareceFiscal({
      titulo: 'Notícia institucional sobre calendário esportivo',
      categoriaOficial: 'Legislação federal',
    }),
    false,
  );
  assert.equal(
    pareceFiscal({
      titulo: 'Notícia institucional',
      categoriaOficial: 'NFS-e',
    }),
    true,
  );
  assert.equal(
    pareceFiscal({
      titulo: 'Crédito presumido de CBS e IBS para produtor rural tem percentuais definidos',
      categoriaOficial: 'Tributário',
    }),
    true,
  );
});

test('classify: concursos públicos e restituição pessoal de IRPF ficam fora do Radar empresarial', () => {
  assert.match(
    motivoForaDoEscopo('Nota Fiscal Amazonense sorteia prêmios em dezembro') ?? '',
    /nota fiscal amazonense/i,
  );
  assert.ok(
    motivoForaDoEscopo(
      'COMUNICADO: Receita Federal publica edital de concurso para a Carreira Tributária e Aduaneira',
    ),
  );
  assert.ok(
    motivoForaDoEscopo(
      'Receita Federal abre consulta ao lote residual de restituição do IRPF 2026',
    ),
  );
  assert.equal(
    itemForaDoRadar({
      titulo: 'Receita Federal abre consulta ao lote residual de restituição do IRPF 2026',
    }) !== null,
    true,
  );
  assert.equal(
    motivoForaDoEscopo('Portaria regulamenta restituição do IRPF em nova hipótese'),
    null,
    'um ato normativo explícito não deve ser descartado pela regra editorial',
  );
});


test('classify: delegação administrativa de competência não cria obrigação empresarial', () => {
  const resultado = classificarItem(
    {
      titulo: 'RESOLUÇÃO CGIBS Nº 16, DE 29 DE JULHO DE 2026',
      resumoOriginal: 'Atribui competência provisória ao Presidente do Conselho Superior para decidir sobre o teor e os limites do ato relativo à obrigatoriedade de emissão de documentos fiscais eletrônicos.',
    },
    fonteRss,
  );
  assert.equal(resultado.relevancia, 'Atenção');
});


test('classify: cronograma de efeitos da exigência de emissão de documento fiscal é Relevante', () => {
  const resultado = classificarItem(
    {
      titulo: 'RESOLUÇÃO CGIBS Nº 13, DE 22 DE JULHO DE 2026',
      resumoOriginal: 'A exigência de emissão de documento fiscal de que trata o art. 112 produzirão efeitos a partir do primeiro dia do quarto mês subsequente ao de sua publicação.',
    },
    fonteRss,
  );
  assert.equal(resultado.relevancia, 'Relevante');
  assert.match(resultado.motivoRelevancia, /impacto empresarial/i);
});


test('store: unpublished telemetry does not suppress recollection; archived articles stay deduplicated', () => {
  const state = { itens: {
    pending: { arquivo: 'src/content/news/pending.md', urlCanonica: 'https://www.cgibs.gov.br/28.pdf', chaveTitulo: 'ato 28', titulo: 'Ato 28' },
    published: { arquivo: 'src/content/news/published.md', urlCanonica: 'https://www.cgibs.gov.br/27.pdf', chaveTitulo: 'ato 27', titulo: 'Ato 27' },
    archived: { arquivo: 'radar/arquivo/noticias/archived.md', urlCanonica: 'https://www.cgibs.gov.br/26.pdf', chaveTitulo: 'ato 26', titulo: 'Ato 26' },
  } };
  const available = new Set(['src/content/news/published.md', 'radar/arquivo/noticias/archived.md']);
  const index = indexarEstado(state, (file: string) => available.has(file));
  assert.equal(index.urls.has(state.itens.pending.urlCanonica), false);
  assert.equal(index.titulos.has('ato 28'), false);
  assert.deepEqual(index.registros.map((item) => item.id), ['published', 'archived']);
  assert.equal(index.urls.has(state.itens.archived.urlCanonica), true);
  assert.ok(state.itens.pending, 'indexing must not destroy pending telemetry');
});
