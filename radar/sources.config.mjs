/**
 * Configuração do WLF Radar Tributário.
 *
 * Fontes ativas: apenas URLs cujo acesso e formato foram verificados.
 * Fontes sem feed estável permanecem monitoradas manualmente e estão listadas
 * em `fontesMonitoradas` — nunca são apresentadas como coleta automática.
 *
 * Para incluir uma fonte, verifique antes:
 *   1. se a URL responde sem bloqueio (HTTP 200);
 *   2. se o conteúdo é RSS/Atom/RDF ou HTML com seletores estáveis;
 *   3. se o robots.txt permite o acesso;
 *   4. se o conteúdo é de domínio público / citação permitida.
 */

import { resolverSiteUrl } from '../dominio.mjs';

export const CATEGORIAS = [
  'Reforma Tributária',
  'IBS',
  'CBS',
  'Split Payment',
  'ICMS',
  'ICMS-ST',
  'DIFAL',
  'PIS/COFINS',
  'NF-e',
  'NFC-e',
  'NFS-e',
  'CT-e',
  'MDF-e',
  'SPED',
  'EFD',
  'Benefícios fiscais',
  'Legislação federal',
  'Legislação estadual',
  'Legislação municipal',
  'Simples Nacional',
  'Importação e exportação',
  'Tecnologia e ERP',
];

export const RELEVANCIAS = ['Informativo', 'Atenção', 'Relevante', 'Urgente'];

/**
 * Pauta administrativa/institucional que não muda a operação fiscal da empresa.
 * Mantida fora do Radar para que o feed trate de regra, documento e obrigação.
 */
export const FORA_DO_ESCOPO =
  'manuten[cç][aã]o|indisponibilidade|instabilidade|fora do ar|' +
  'selo|livro|revista|estudos tribut[aá]rios|semin[aá]rio|congresso|debate|itinerante|' +
  'reuni[aã]o|reuni[oõ]es|re[uú]nem|se re[uú]ne|encontro|evento presencial|agenda de trabalho|' +
  'ajuste tempor[aá]rio|aviso ms[0-9]+|' +
  // Homologação de sistema/funcionalidade é pauta operacional; homologação
  // de acordo judicial que muda cronograma é fato fiscal e fica no Radar.
  'homologar novas funcionalidades|homologa[cç][aã]o de (novas )?funcionalidades|' +

  'altern[aâ]ncia de perfil|representa[cç][aã]o e altern|painel administrativo|' +
  'atendimento aos contribuintes|reten[cç][aã]o de mercadorias|apreens[aã]o|apreend|' +
  // "descaminho" só como palavra inteira: "descaminhos da reforma" é metáfora
  // de análise tributária, não crime de descaminho de mercadorias.
  'mercadorias avaliadas|pris[aã]o em flagrante|droga|maconha|contrabando|\\bdescaminho\\b|' +
  'opera[cç][aã]o(?:\\s+[a-z0-9]+){0,3}\\s+(identifica|apreende|combate|desarticula|flagra|apura|conclui|investiga|desmantela)|' +
  '(conclui|apura|investiga|desmantela|flagra)\\s+(a\\s+)?opera[cç][aã]o|' +
  'inclus[aã]o digital|igualdade racial|' +
  'concurso p[uú]blico|edital (?:de|para) concurso|carreira tribut[aá]ria e aduaneira|' +
  // Restituição/malha fina de pessoa física não muda a operação da empresa.
  'lote residual|malha fina|consulta a[ol] lote|restitui[cç][aã]o do imposto de renda|' +
  'consulta ao lote.*irpf|restitui[cç][aã]o.*irpf|irpf.*restitui[cç][aã]o|' +
  'participa de iniciativa|participa da entrega|' +
  // Conteúdo esportivo/cultural pode aparecer em editorias jurídicas amplas,
  // mas não atende ao público nem à finalidade do Radar Tributário.
  'torcedor(?:es)?|est[aá]dio(?:s)?|futebol profissional|cadastro nacional de torcedores|' +
  // Sorteios de programas de cidadania fiscal não são atualizações tributárias.
  '(?:nota fiscal mineira|nota fiscal amazonense|programa de cidadania fiscal).*(?:sorteio|sortead|pr[eê]mios?|premia|ganhador|bilhete)|' +
  '(?:sorteio|sortead|pr[eê]mios?|premia|ganhador|bilhete).*(?:nota fiscal mineira|nota fiscal amazonense|programa de cidadania fiscal)|' +
  // Comunicados institucionais e resultados de exames não alteram a operação fiscal.
  'conselho de contribuintes.*(?:celebra|comemora|reinaugura)|' +
  'balan[cç]o.*receita estadual.*arrecada[cç][aã]o|' +
  'exame de qualifica[cç][aã]o t[eé]cnica.*despachante aduaneiro|' +
  'comiss[aã]o de [eé]tica|instala[cç][aã]o de comiss[aã]o de [eé]tica';

export const fontes = [
  {
    id: 'rfb-noticias',
    nome: 'Receita Federal — Últimas notícias',
    orgao: 'Receita Federal do Brasil',
    tipo: 'rss',
    url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/ultimas-noticias/RSS',
    site: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/ultimas-noticias',
    ativo: true,
    categoriaPadrao: 'Legislação federal',
    exigirTermoFiscal: true,
    maxItens: 15,
    observacao: 'Feed RSS oficial de últimas notícias (RSS 1.0/RDF) verificado.',
  },
  {
    id: 'cgibs-noticias',
    nome: 'CGIBS — Notícias',
    orgao: 'Comitê Gestor do IBS',
    tipo: 'rss',
    url: 'https://www.cgibs.gov.br/RSS',
    site: 'https://www.cgibs.gov.br/noticias',
    ativo: true,
    categoriaPadrao: 'IBS',
    exigirTermoFiscal: false,
    maxItens: 25,
    observacao: 'Feed RSS oficial (RSS 2.0) verificado.',
  },
  {
    id: 'cgibs-atos-conjuntos',
    nome: 'CGIBS — Atos Conjuntos',
    orgao: 'CGIBS / Receita Federal',
    tipo: 'html',
    url: 'https://www.cgibs.gov.br/atos-conjuntos',
    site: 'https://www.cgibs.gov.br/atos-conjuntos',
    ativo: true,
    categoriaPadrao: 'Reforma Tributária',
    exigirTermoFiscal: false,
    maxItens: 30,
    enriquecer: false,
    dataDoTitulo: true,
    observacao: 'Atos conjuntos RFB/CGIBS com PDF, ementa e data de publicação.',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-heading .panel-title',
      link: '.panel-body a[href*=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
      resumo: '.panel-body p:has(strong):not(:has(a))',
    },
  },
  {
    id: 'cgibs-atos-tecnicos',
    nome: 'CGIBS — Atos Técnicos Conjuntos',
    orgao: 'CGIBS / Receita Federal',
    tipo: 'html',
    url: 'https://www.cgibs.gov.br/atos-tecnicos-conjuntos',
    site: 'https://www.cgibs.gov.br/atos-tecnicos-conjuntos',
    ativo: true,
    categoriaPadrao: 'Reforma Tributária',
    exigirTermoFiscal: false,
    maxItens: 30,
    enriquecer: false,
    dataDoTitulo: true,
    observacao: 'Atos técnicos conjuntos que aprovam notas e documentos técnicos dos DFEs.',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-heading .panel-title',
      link: '.panel-body a[href*=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
      resumo: '.panel-body p:has(strong):not(:has(a))',
    },
  },
  {
    id: 'cgibs-resolucoes',
    nome: 'CGIBS — Resoluções',
    orgao: 'Comitê Gestor do IBS',
    tipo: 'html',
    url: 'https://www.cgibs.gov.br/resolucoes',
    site: 'https://www.cgibs.gov.br/resolucoes',
    ativo: true,
    categoriaPadrao: 'Reforma Tributária',
    exigirTermoFiscal: false,
    maxItens: 30,
    enriquecer: false,
    dataDoTitulo: true,
    observacao: 'Resoluções do CGIBS com PDF, ementa e data de publicação.',
    // Atos internos (orçamento, eleição, comissões, estrutura) não afetam a
    // operação fiscal; ficam fora para não poluir o Radar.
    excluirConteudo:
      'or[cç]ament|elei[cç][aã]o|comiss[õo]es de trabalho|estrutura organizacional|quadro de pessoal|regimento interno|sistema eletr[oô]nico de informa|licita[cç][õo]|contrata[cç][õo]|for[cç]a de trabalho|tipologia',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-heading .panel-title',
      link: '.panel-body a[href*=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
      resumo: '.panel-body p:has(strong):not(:has(a))',
    },
  },
  {
    id: 'cgibs-regulamentos',
    nome: 'CGIBS — Regulamentos',
    orgao: 'Comitê Gestor do IBS',
    tipo: 'html',
    url: 'https://www.cgibs.gov.br/regulamentos',
    site: 'https://www.cgibs.gov.br/regulamentos',
    ativo: true,
    categoriaPadrao: 'Reforma Tributária',
    exigirTermoFiscal: false,
    maxItens: 10,
    enriquecer: false,
    dataDoTitulo: true,
    observacao: 'Regulamentos do IBS e da CBS publicados pelo CGIBS.',
    seletores: {
      item: 'article div.panel.panel-default',
      titulo: '.panel-heading .panel-title',
      link: '.panel-body a[href*=".pdf"]',
      dataRegex: 'em\\s*(\\d{2}\\/\\d{2}\\/\\d{4})',
      resumo: '.panel-body p:has(strong):not(:has(a))',
    },
  },
  {
    id: 'nfse-noticias',
    nome: 'Portal Nacional da NFS-e — Notícias',
    orgao: 'CGNFS-e / Receita Federal',
    tipo: 'json',
    url: 'https://www.gov.br/nfse/++api++/pt-br/noticias?expand=items',
    site: 'https://www.gov.br/nfse/pt-br/noticias',
    ativo: true,
    categoriaPadrao: 'NFS-e',
    exigirTermoFiscal: false,
    maxItens: 20,
    enriquecer: true,
    observacao:
      'API oficial do portal (Plone 6) verificada; resumo complementado na página do artigo.',
    seletores: {
      artigo: '.newsitem-view p',
    },
  },
  {
    // Agência Senado: feed RSS oficial de notícias. Notícia oficial sobre
    // tramitação é proposta em discussão, nunca norma aprovada; a natureza
    // do conteúdo é derivada em radar/lib/status.mjs.
    id: 'senado-noticias',
    nome: 'Agência Senado — Notícias',
    orgao: 'Senado Federal',
    tipo: 'rss',
    url: 'https://www12.senado.leg.br/noticias/rss.xml',
    site: 'https://www12.senado.leg.br/noticias',
    ativo: true,
    categoriaPadrao: 'Legislação federal',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'Feed RSS oficial da Agência Senado, ativo e verificado em 22/12/2026 por índice público de feeds; coleta só de itens com termo fiscal. Projeto em tramitação é proposta, não norma.',
  },
  {
    // SEFAZ-MG: listagem HTML oficial de notícias, sem feed RSS.
    // robots.txt responde 404 (sem restrição publicada); seletores
    // verificados na página em 22/12/2026.
    id: 'sefaz-mg-noticias',
    nome: 'SEFAZ-MG — Notícias',
    orgao: 'Secretaria de Estado de Fazenda de Minas Gerais',
    tipo: 'html',
    url: 'https://www.fazenda.mg.gov.br/noticias/',
    site: 'https://www.fazenda.mg.gov.br/noticias/',
    ativo: true,
    categoriaPadrao: 'Legislação estadual',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    observacao:
      'Listagem oficial de notícias da SEFAZ-MG (HTML, sem RSS), verificada em 22/12/2026; coleta só de itens com termo fiscal.',
    seletores: {
      item: 'div.noticia',
      titulo: '.title-small',
      link: 'a',
      data: '.text-time em',
    },
  },
  {
    // SEFAZ do Amazonas: o órgão publicou a URL do RSS em comunicado próprio;
    // o diagnóstico CI verifica se o endereço legado continua ativo.
    id: 'sefaz-am-noticias',
    nome: 'SEFAZ-AM — Notícias',
    orgao: 'Secretaria de Estado da Fazenda do Amazonas',
    tipo: 'rss',
    url: 'https://www.sefaz.am.gov.br/rss',
    site: 'https://sefaz.am.gov.br/',
    ativo: true,
    categoriaPadrao: 'Legislação estadual',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'Feed RSS indicado em publicação oficial da SEFAZ-AM; coleta limitada por filtro fiscal e condicionada à validação automática de acesso e formato.',
  },
  {
    // SEFAZ-ES: listagem oficial de notícias do órgão.
    id: 'sefaz-es-noticias',
    nome: 'SEFAZ-ES — Notícias',
    orgao: 'Secretaria de Estado da Fazenda do Espírito Santo',
    tipo: 'html',
    url: 'https://sefaz.es.gov.br/Noticias',
    site: 'https://sefaz.es.gov.br/Noticias',
    ativo: true,
    categoriaPadrao: 'Legislação estadual',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'Listagem oficial da SEFAZ-ES; coleta HTML sujeita à validação de robots.txt, seletores e teste automático das fontes.',
    seletores: {
      item: 'article, .noticia, .news-item, .item-list li',
      titulo: 'h2 a, h3 a, h4 a, .title a, .titulo a, a',
      link: 'h2 a, h3 a, h4 a, .title a, .titulo a, a',
      data: 'time, .date, .data, .published',
      resumo: 'p',
    },
  },
  {
    // Prefeitura de Contagem: RSS próprio da categoria Fazenda.
    id: 'contagem-fazenda-noticias',
    nome: 'Prefeitura de Contagem — Fazenda',
    orgao: 'Secretaria Municipal de Fazenda de Contagem',
    tipo: 'rss',
    url: 'https://portal.contagem.mg.gov.br/portal/rss/22',
    site: 'https://portal.contagem.mg.gov.br/portal/noticias/3/1/22/0/0/0',
    ativo: true,
    categoriaPadrao: 'Legislação municipal',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'RSS oficial vinculado à categoria Fazenda do portal de notícias de Contagem; resumo e título passam pelo filtro fiscal estrito.',
  },
  {
    // Prefeitura de Belo Horizonte: página própria da Secretaria Municipal de Fazenda.
    id: 'pbh-fazenda-noticias',
    nome: 'Prefeitura de Belo Horizonte — Fazenda',
    orgao: 'Secretaria Municipal de Fazenda de Belo Horizonte',
    tipo: 'html',
    url: 'https://prefeitura.pbh.gov.br/estrutura-de-governo/fazenda/noticias',
    site: 'https://prefeitura.pbh.gov.br/estrutura-de-governo/fazenda/noticias',
    ativo: true,
    categoriaPadrao: 'Legislação municipal',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'Página oficial de notícias da Fazenda de Belo Horizonte; coleta HTML condicionada à validação de robots.txt, seletores e teste automático das fontes.',
    seletores: {
      item: '.views-row',
      titulo: '.views-field-title a',
      link: '.views-field-title a',
      data: '.date-display-single, time',
      resumo: '.views-field-body .field-content, .views-field-body p',
    },
  },
  {
    // Fonte jornalística de contexto. O feed não é normativo e nunca confirma
    // obrigação tributária por si só; atos e decisões devem ser checados no órgão competente.
    id: 'agencia-brasil-economia',
    nome: 'Agência Brasil — Economia',
    orgao: 'Agência Brasil / Empresa Brasil de Comunicação (EBC)',
    tipo: 'rss',
    url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml',
    site: 'https://agenciabrasil.ebc.com.br/economia',
    ativo: true,
    naturezaFonte: 'analise_jornalistica',
    categoriaPadrao: 'Legislação federal',
    exigirTermoFiscal: true,
    maxItens: 20,
    enriquecer: false,
    respeitarRobots: true,
    observacao:
      'Feed RSS da editoria Economia; fonte jornalística complementar, não normativa. Confirme atos e obrigações na fonte oficial competente.',
  },
  {
    // Fonte de análise jurídica complementar. Consome somente o feed RSS
    // da seção Tributário; não baixa a página do artigo nem reproduz o texto
    // integral. A análise é complementar e não confirma obrigação por si só.
    id: 'conjur-tributario',
    nome: 'ConJur — Tributário',
    orgao: 'ConJur — Consultor Jurídico',
    tipo: 'rss',
    url: 'https://www.conjur.com.br/secao/tributario/feed/',
    site: 'https://www.conjur.com.br/secao/tributario/',
    ativo: true,
    naturezaFonte: 'analise_juridica',
    categoriaPadrao: 'Legislação federal',
    exigirTermoFiscal: true,
    maxItens: 10,
    enriquecer: false,
    respeitarRobots: true,
    limiteResumoOriginal: 600,
    observacao:
      'Feed RSS oficial da seção Tributário (análise jurídica complementar; sem coleta da página do artigo e sem reprodução do texto integral).',
  },
];

/**
 * Fontes oficiais e fontes externas complementares acompanhadas editorialmente.
 * `coletaAutomatica: false` significa que a equipe confere o portal manualmente
 * e que nenhum item é gerado automaticamente a partir dela.
 */
export const fontesMonitoradas = [
  {
    id: 'rfb',
    nome: 'Receita Federal',
    url: 'https://www.gov.br/receitafederal/pt-br',
    coletaAutomatica: true,
    observacao: 'Feed de notícias ativo. Atos e legislação exigem conferência editorial.',
  },
  {
    id: 'fazenda',
    nome: 'Ministério da Fazenda',
    url: 'https://www.gov.br/fazenda/pt-br',
    coletaAutomatica: false,
    observacao:
      'Verificado em 22/12/2026: sem feed estável (RSS redireciona para login e a API do portal responde 404); conferência editorial manual.',
  },
  {
    id: 'reforma',
    nome: 'Reforma Tributária do Consumo — RFB',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo',
    coletaAutomatica: false,
    observacao: 'Página de referência; sem feed estável. Conferência editorial.',
  },
  {
    id: 'cgibs',
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
    coletaAutomatica: true,
    observacao: 'Feed de notícias ativo.',
  },
  {
    id: 'confaz',
    nome: 'CONFAZ',
    url: 'https://www.confaz.fazenda.gov.br/',
    coletaAutomatica: false,
    observacao:
      'Boletim do ICMS e convênios com conferência editorial; sem feed estável e com conexão instável na verificação de 22/12/2026.',
  },
  {
    id: 'dou',
    nome: 'Diário Oficial da União',
    url: 'https://www.in.gov.br/',
    coletaAutomatica: false,
    observacao:
      'Verificado em 22/12/2026: redireciona para a Imprensa Nacional (gov.br/imprensanacional), sem feed estável; norma só é citada após conferência manual no DOU.',
  },
  {
    id: 'nfe',
    nome: 'Portal Nacional da NF-e',
    url: 'https://www.nfe.fazenda.gov.br/portal/principal.aspx',
    coletaAutomatica: false,
    observacao: 'Notas técnicas e informes exigem conferência manual; acesso TLS instável em automação.',
  },
  {
    id: 'nfse',
    nome: 'Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br/noticias',
    coletaAutomatica: true,
    observacao: 'Listagem de notícias ativa.',
  },
  {
    id: 'cte',
    nome: 'Portal Nacional do CT-e',
    url: 'https://www.cte.fazenda.gov.br/portal/principal.aspx',
    coletaAutomatica: false,
    observacao: 'Sem feed estável; conferência editorial.',
  },
  {
    id: 'sefaz',
    nome: 'Secretarias Estaduais de Fazenda',
    url: 'https://www.confaz.fazenda.gov.br/menu-de-apoio/secretarias%20de%20fazenda%20financas%20e%20tributacao',
    coletaAutomatica: false,
    observacao:
      'Cobertura automática já inclui MG, ES e AM; outras UFs continuam com conferência editorial até que seus canais e permissões sejam validados.',
  },
  {
    id: 'simples',
    nome: 'Simples Nacional',
    url: 'https://www8.receita.fazenda.gov.br/simplesnacional/',
    coletaAutomatica: false,
    observacao:
      'Atos e prazos exigem conferência editorial (portal oficial no domínio legado ativo, verificado em 16/12/2026).',
  },
  {
    id: 'planalto',
    nome: 'Planalto — Legislação',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    coletaAutomatica: false,
    observacao:
      'Textos legais citados por link oficial do Planalto; sem coleta automática (conexão instável na verificação de 22/12/2026).',
  },
  {
    id: 'senado',
    nome: 'Senado Federal — Agência Senado',
    url: 'https://www12.senado.leg.br/noticias',
    coletaAutomatica: true,
    observacao: 'Feed RSS oficial ativo, filtrado por termo fiscal. Tramitação é proposta, não norma aprovada.',
  },
  {
    id: 'camara',
    nome: 'Câmara dos Deputados — Agência Câmara',
    url: 'https://www.camara.leg.br/noticias',
    coletaAutomatica: false,
    observacao:
      'Notícias oficiais com conferência editorial; endereço de feed não confirmado na verificação de 22/12/2026, por isso sem coleta automática.',
  },
  {
    id: 'camara-dados-abertos',
    nome: 'Câmara — Dados Abertos (proposições)',
    url: 'https://dadosabertos.camara.leg.br/',
    coletaAutomatica: true,
    observacao:
      'API pública oficial coletada server-side pelo Radar (sem CORS para o navegador): proposições fiscais por palavras-chave fixas, exibidas como proposta em tramitação — nunca como norma. Falha preserva o bloco anterior; sem dado pessoal.',
  },
  {
    id: 'senado-dados-abertos',
    nome: 'Senado — Dados Abertos (matérias)',
    url: 'https://legis.senado.leg.br/dadosabertos/',
    coletaAutomatica: false,
    observacao:
      'API pública oficial para conferir matérias e tramitação; proposta nunca é apresentada como norma. Consulta editorial, sem dado pessoal.',
  },
  {
    id: 'stf',
    nome: 'Supremo Tribunal Federal — Notícias',
    url: 'https://noticias.stf.jus.br/',
    coletaAutomatica: false,
    observacao:
      'Feed oficial existe, mas o portal respondeu 403 à verificação de 22/12/2026; sem forçar coleta. Decisões conferidas editorialmente.',
  },
  {
    id: 'sefaz-mg',
    nome: 'SEFAZ-MG — Secretaria de Fazenda de Minas Gerais',
    url: 'https://www.fazenda.mg.gov.br/noticias/',
    coletaAutomatica: true,
    observacao: 'Listagem oficial de notícias coletada automaticamente (HTML), filtrada por termo fiscal.',
  },
  {
    id: 'sefaz-am-noticias',
    nome: 'SEFAZ-AM — Notícias',
    url: 'https://sefaz.am.gov.br/',
    coletaAutomatica: true,
    observacao:
      'RSS histórico indicado pela própria SEFAZ-AM; a disponibilidade atual é acompanhada pelo diagnóstico de fontes.',
  },
  {
    id: 'sefaz-es-noticias',
    nome: 'SEFAZ-ES — Notícias',
    url: 'https://sefaz.es.gov.br/Noticias',
    coletaAutomatica: true,
    observacao:
      'Listagem oficial de notícias coletada em HTML, condicionada ao robots.txt e à estabilidade dos seletores.',
  },
  {
    id: 'contagem-fazenda-noticias',
    nome: 'Prefeitura de Contagem — Fazenda',
    url: 'https://portal.contagem.mg.gov.br/portal/noticias/3/1/22/0/0/0',
    coletaAutomatica: true,
    observacao:
      'RSS oficial da categoria Fazenda do portal de notícias; filtro fiscal estrito aplicado aos itens.',
  },
  {
    id: 'pbh-fazenda-noticias',
    nome: 'Prefeitura de Belo Horizonte — Fazenda',
    url: 'https://prefeitura.pbh.gov.br/estrutura-de-governo/fazenda/noticias',
    coletaAutomatica: true,
    observacao:
      'Listagem oficial da Secretaria Municipal de Fazenda coletada em HTML, condicionada ao robots.txt e à estabilidade dos seletores.',
  },
  {
    id: 'ibge-cnae',
    nome: 'IBGE — CNAE (API pública)',
    url: 'https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2',
    coletaAutomatica: false,
    observacao:
      'API pública oficial da classificação de atividades, usada na ferramenta Consulta CNAE; sem dado pessoal e sem consulta de CNPJ.',
  },
  {
    id: 'agencia-brasil-economia',
    nome: 'Agência Brasil — Economia',
    url: 'https://agenciabrasil.ebc.com.br/economia',
    coletaAutomatica: true,
    naturezaFonte: 'analise_jornalistica',
    observacao:
      'Feed RSS jornalístico complementar; não é fonte normativa e não confirma obrigação tributária por si só.',
  },
  {
    id: 'conjur',
    nome: 'ConJur — Consultor Jurídico (Tributário)',
    url: 'https://www.conjur.com.br/secao/tributario/',
    coletaAutomatica: true,
    observacao:
      'Feed RSS da seção Tributário ativo. Análise jurídica complementar; não confirma obrigação por si só e é sempre confrontada com a fonte oficial.',
  },
];

/** Termos usados para descartar notícias genéricas em feeds amplos. */
export const termosFiscais = [
  'imposto',
  'tribut',
  'fiscal',
  'icms',
  'iss',
  'pis',
  'cofins',
  'ibs',
  'cbs',
  'split payment',
  'contribui',
  'declara',
  'arrecada',
  'ditr',
  'dirpf',
  'irpf',
  'restitui',
  'ressarcimento',
  'cobrança',
  'cobranca',
  'crédito tributário',
  'credito tributario',
  'crédito fiscal',
  'crédito presumido',
  'saldo credor',
  'nota fiscal',
  'nf-e',
  'nfc-e',
  'nfs-e',
  'ct-e',
  'mdf-e',
  'sped',
  'efd',
  'simples nacional',
  'mei',
  'reforma tribut',
  'benefício fiscal',
  'beneficio fiscal',
  'aduaneir',
  'importa',
  'exporta',
  'classificação fiscal',
  'classificacao fiscal',
  'regulament',
  'alíquota',
  'aliquota',
  'governança fiscal',
  'governanca fiscal',
  // Tributos/índices estaduais e regimes que aparecem em título sem a palavra
  // "imposto" (ex.: IPVA 2027 e UFEMG na SEFAZ-MG; papel imune na RFB).
  'ipva',
  'ufemg',
  'papel imune',
];

export const radar = {
  site: resolverSiteUrl(),
  userAgent: `WLF-Radar-Tributario/1.0 (+${resolverSiteUrl()}/radar-tributario; monitoramento de fontes oficiais)`,
  timeoutMs: Number(process.env.RADAR_TIMEOUT_MS || 25_000),
  tentativas: 3,
  intervaloEntreRequisicoesMs: 400,
  maxNovosPorExecucao: 60,
  categoriaFallback: 'Legislação federal',
};
