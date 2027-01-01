/**
 * WLF — Montagem da base de conhecimento do Assistente Fiscal.
 *
 * Reaproveita conteúdo versionado do site (Reforma, guias, glossário,
 * Central, planos e Radar) em vez de duplicar textos.
 * A saída é uma lista de trechos literais e limitados, cada um com página
 * interna, fonte, data e tipo de informação.
 */

import { planos } from '../config/planos.ts';
import { departamentosCentral } from '../data/central-inteligencia.ts';
import { guias } from '../data/guias.ts';
import { conteudoGuias } from '../data/guias-conteudo.ts';
import { CREDITO_PRESUMIDO_IBSCBS, CREDITO_PRESUMIDO_OFICIAL } from '../data/tabelas/credito-presumido-oficial.ts';
import {
  cronogramaReforma,
  impactosReforma,
  perguntasReforma,
  resumoReforma,
  revisaoReforma,
  tributosReforma,
} from '../data/reforma-tributaria.ts';
import type { EntradaAssistente } from './assistente-fiscal.ts';
import { termosGlossario } from './ferramentas/glossario-data.ts';
import { documentosDiagnostico } from './ferramentas/organizador-documentos.ts';

export type NoticiaBaseAssistente = {
  id: string;
  titulo: string;
  fonte: string;
  orgao: string;
  url: string;
  publicadoEm?: string | null;
  coletadoEm: string;
  categoria: string;
  resumoOficial?: string;
  resumo: string;
  naturezaFonte?: string | null;
  origemResumo?: string | null;
  quemAfetado?: string[];
  verificado?: boolean;
};

export type OpcoesBaseAssistente = {
  noticias?: NoticiaBaseAssistente[];
  limiteNoticias?: number;
};

const REVISAO_GLOSSARIO = '2026-12-22';
const REVISAO_PLANOS = '2026-12-16';
const LIMITE_TEXTO_BASE = 640;

const FONTE_REFORMA = {
  nome: 'Receita Federal — Reforma Tributária do Consumo',
  url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
};

const FONTE_LC214 = {
  nome: 'Planalto — LC 214/2025',
  url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
};

const FONTE_LEI_15588 = {
  nome: 'Planalto — Lei 15.588/2026 (regime de implementação gradual do IS)',
  url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15588.htm',
};

const FONTE_ATO_TRANSITORIO_2027 = {
  nome: 'Receita Federal — Ato Conjunto RFB/CGIBS nº 15/2026',
  url: 'https://normas.receita.fazenda.gov.br/sijut2consulta/link.action?idAto=155141',
};

const FONTE_NT_IS_2026_013 = {
  nome: 'Portal Nacional da NF-e — NT 2026.013 v1.00 (Imposto Seletivo)',
  url: 'https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=BEIigWk%2BJUg%3D',
};

const FONTE_COMUNICADO_23_12_2026 = {
  nome: 'Receita Federal e CGIBS — comunicado conjunto de 23/12/2026',
  url: 'https://www.gov.br/fazenda/pt-br/canais_atendimento/imprensa/notas-conjuntas/comite-gestor-do-IBS-e-receita-federal-emitem-comunicado-conjunto-sobre-adiamento-da-reforma-tributaria',
};

const FONTE_ATO_28_2026 = {
  nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 28/2026 (29/12/2026)',
  url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230731-ato-conjunto-rfb-cgibs-28-29-12-dou.pdf',
};

const FONTE_ATO_29_2026 = {
  nome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 29/2026 (29/12/2026)',
  url: 'https://www.cgibs.gov.br/upload/arquivos/202612/29230730-ato-conjunto-rfb-cgibs-29-29-12-dou.pdf',
};

const FONTE_SPLIT_30_12_2026 = {
  nome: 'Receita Federal — comunicado conjunto RFB/CGIBS de 30/12/2026 (split payment)',
  url: 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/dezembro/comunicado-conjunto-rfb-cgibs',
};

const FONTE_CRED_PRESUMIDO = {
  nome: 'Portal da Conformidade Fácil — Tabela de Crédito Presumido IBS/CBS (cCredPres)',
  url: CREDITO_PRESUMIDO_OFICIAL.fonteUrl,
};

function limitarTexto(texto: string, max = LIMITE_TEXTO_BASE): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  const ultimoEspaco = corte.lastIndexOf(' ');
  const base = ultimoEspaco > max * 0.6 ? corte.slice(0, ultimoEspaco) : corte;
  return `${base.trim()}…`;
}

function rotuloFonteOficial(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (host.includes('planalto.gov.br')) return 'Planalto';
    if (host.includes('receitafederal.gov.br') || host.includes('gov.br/receitafederal')) {
      return 'Receita Federal';
    }
    if (host.includes('cgibs.gov.br')) return 'CGIBS';
    if (host.includes('nfe.fazenda.gov.br')) return 'Portal Nacional da NF-e';
    if (host.includes('nfse.gov.br')) return 'Portal Nacional da NFS-e';
    if (host.includes('confaz.fazenda.gov.br')) return 'CONFAZ';
    if (host.includes('sped.rfb.gov.br')) return 'SPED — Receita Federal';
    return host;
  } catch {
    return 'Fonte oficial';
  }
}

function fonteOficial(url: string | undefined): { nome: string; url: string } | undefined {
  if (!url || !/^https:\/\//.test(url)) return undefined;
  return { nome: rotuloFonteOficial(url), url };
}

function dataIso(valor: string | null | undefined): string {
  if (!valor) return '';
  return valor.slice(0, 10);
}

/** Slug ASCII para IDs do payload: o contrato do Worker aceita apenas [a-z0-9_-]. */
function slugId(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

/** Monta a base completa, incluindo as publicações do Radar recebidas. */
export function montarBaseAssistente(opcoes: OpcoesBaseAssistente = {}): EntradaAssistente[] {
  const base: EntradaAssistente[] = [];

  // Reforma Tributária — visão geral, tributos, cronograma, impactos e perguntas.
  base.push({
    id: 'reforma-visao-geral',
    titulo: 'Reforma Tributária do consumo — visão geral',
    texto: limitarTexto(resumoReforma),
    href: '/reforma-tributaria',
    fonteNome: 'WLF — Reforma Tributária (síntese com fontes oficiais)',
    fonteUrl: '/reforma-tributaria',
    fonteOficial: FONTE_REFORMA,
    tipo: 'legislacao',
    data: revisaoReforma,
    termos: ['reforma tributária', 'IBS', 'CBS', 'Imposto Seletivo', 'transição', '2026', '2027', '2033'],
  });

  // Tabela oficial cCredPres: recuperação por código, com indicadores e vigências do portal.
  for (const credito of CREDITO_PRESUMIDO_IBSCBS) {
    const artigo = credito.descricao.match(/art\.\s*(\d+)/i)?.[1];
    const documentos = Object.entries(credito.documentos)
      .filter(([, aplicavel]) => aplicavel)
      .map(([documento]) => documento.toUpperCase())
      .join(', ') || 'nenhum indicado';
    const resumoVigencia = (sigla: 'IBS' | 'CBS', dados: typeof credito.ibs) => {
      if (!dados.aplicavel) return sigla + ': não aplicável';
      const inicio = dados.inicioVigencia
        ? dados.inicioVigencia.split('-').reverse().join('/')
        : 'início não informado';
      return sigla + ': aplicável desde ' + inicio + ', fim indeterminado';
    };
    const indicadores = [
      'Apropria DFE ' + (credito.apropriaDfe ? 'Sim' : 'Não'),
      'Apropria Evento ' + (credito.apropriaEvento ? 'Sim' : 'Não'),
      'Deduz Crédito Presumido ' + (credito.deduzCreditoPresumido ? 'Sim' : 'Não'),
      'Declaração de Pagamento ' + (credito.declaracaoPagamento ? 'Sim' : 'Não'),
    ].join('/');
    base.push({
      id: 'credito-presumido-' + credito.codigo,
      titulo: 'Crédito presumido IBS/CBS — cCredPres ' + credito.codigo,
      texto: limitarTexto(
        'cCredPres ' + credito.codigo + '. Descrição: ' + credito.descricao +
        ' Indicadores (DFE/evento/deduz/pagamento): ' + indicadores +
        '. Documentos: ' + documentos + '. ' +
        resumoVigencia('IBS', credito.ibs) + '. ' + resumoVigencia('CBS', credito.cbs) +
        '. A presença do código não comprova direito ao crédito; confira a hipótese legal, a operação, o documento e os requisitos de apropriação.',
      ),
      href: '/fontes-e-tabelas',
      fonteNome: 'Portal da Conformidade Fácil — Tabela cCredPres ' + CREDITO_PRESUMIDO_OFICIAL.versao,
      fonteUrl: '/fontes-e-tabelas',
      fonteOficial: FONTE_CRED_PRESUMIDO,
      tipo: 'regulamentacao',
      data: CREDITO_PRESUMIDO_OFICIAL.publicadoEm,
      termos: [
        'cCredPres',
        'c cred pres',
        'crédito presumido IBS CBS',
        'código ' + credito.codigo,
        'cCredPres ' + credito.codigo,
        'crédito presumido código ' + credito.codigo,
        ...(artigo ? ['art. ' + artigo] : []),
        credito.descricao,
        'IT 2025.002 v1.70',
      ],
    });
  }

  for (const tributo of tributosReforma) {
    base.push({
      id: `reforma-tributo-${tributo.sigla.toLowerCase()}`,
      titulo: `${tributo.nome} (${tributo.sigla})`,
      texto: limitarTexto(
        `${tributo.descricao} Substitui: ${tributo.substitui}. Pontos de atenção: ${tributo.pontos.join(' ')}`,
      ),
      href: '/reforma-tributaria',
      fonteNome: 'WLF — Reforma Tributária (síntese com fontes oficiais)',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: tributo.sigla === 'IS' ? FONTE_LEI_15588 : FONTE_LC214,
      tipo: 'legislacao',
      data: revisaoReforma,
      termos: [tributo.sigla, tributo.nome, 'tributo', 'reforma'],
    });
  }

  for (const marco of cronogramaReforma) {
    base.push({
      id: `reforma-cronograma-${slugId(marco.periodo)}`,
      titulo: `Cronograma da Reforma — ${marco.periodo}: ${marco.titulo}`,
      texto: limitarTexto(`${marco.descricao} Marcos: ${marco.marcos.join(' ')}`),
      href: '/reforma-tributaria',
      fonteNome: 'WLF — Reforma Tributária (síntese com fontes oficiais)',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_LC214,
      tipo: marco.status === 'publicado' ? 'legislacao' : 'regulamentacao',
      data: revisaoReforma,
      termos: ['cronograma', 'transição', marco.periodo, marco.titulo, '2026', '2027', '2028', '2033'],
    });
  }

  // Imposto Seletivo: cronograma técnico da NF-e/NFC-e, sem afirmar suporte automático.
  base.push({
    id: 'reforma-nt-2026-013-imposto-seletivo',
    titulo: 'Imposto Seletivo na NF-e/NFC-e — Nota Técnica 2026.013 v1.00',
    texto: limitarTexto(
      'A NT 2026.013 v1.00 especifica grupos, campos e regras de validação do Imposto Seletivo em NF-e/NFC-e modelos 55 e 65. O cronograma prevê campos em produção a partir de 02/02/2027 e regras de validação em produção a partir de 15/03/2027; testes a partir de 25/01/2027. A WLF ainda não implementa grupos completos do IS, validações da NT ou tabelas cClassTribIS, CSTIS e NCMIS. A vigência legal do Capítulo IV da Lei 15.588/2026, a partir de 02/02/2027, não deve ser confundida com o calendário de implantação de cada regra técnica.',
    ),
    href: '/reforma-tributaria',
    fonteNome: 'Portal Nacional da NF-e — NT 2026.013 v1.00',
    fonteUrl: '/reforma-tributaria',
    fonteOficial: FONTE_NT_IS_2026_013,
    tipo: 'regulamentacao',
    data: '2026-12-18',
    termos: [
      'imposto seletivo IS NF-e NFC-e',
      'Nota Técnica 2026.013',
      'cClassTribIS CSTIS NCMIS',
      'campos produção 02/02/2027',
      'validações produção 15/03/2027',
      'teste 25/01/2027',
    ],
  });

  // Regime transitório de recolhimento de IBS/CBS — distinto do split payment.
  base.push({
    id: 'reforma-ato-transitorio-2027',
    titulo: 'Regime transitório de recolhimento estimado de IBS e CBS — Ato Conjunto nº 15/2026',
    texto: limitarTexto(
      'Aplica-se aos períodos de apuração de janeiro a outubro de 2027, exceto débitos sobre importação de bens materiais. Em jan–fev/2027 não há recolhimento de CBS/IBS (cobrança só em 01/03/2027): não presuma recolhimento estimado no bimestre. Prevê pagamento de saldo estimado até o último dia útil do mês seguinte; fica dispensado do cálculo e recolhimento estimado quem pagar integralmente o saldo definitivo do respectivo tributo até esse prazo. O saldo definitivo vence em datas próprias previstas nos arts. 2º e 3º do ato. Essa regra transitória de recolhimento é diferente do split payment.',
    ),
    href: '/reforma-tributaria',
    fonteNome: 'Receita Federal e CGIBS — Ato Conjunto nº 15/2026',
    fonteUrl: '/reforma-tributaria',
    fonteOficial: FONTE_ATO_TRANSITORIO_2027,
    tipo: 'regulamentacao',
    data: '2026-12-15',
    termos: [
      'Ato Conjunto RFB CGIBS 15 2026',
      'recolhimento estimado',
      'saldo estimado',
      'CBS IBS 2027',
      'janeiro outubro 2027',
      'prazo saldo definitivo',
      'dispensa recolhimento estimado',
      'split payment',
    ],
  });

  // Marcos oficiais de 23 a 30/12/2026 — destaque, conformidade, alíquotas e split.
  // Entradas explícitas para a base não responder janeiro/2027 só com texto de 21/12.
  base.push(
    {
      id: 'reforma-destaque-jan-fev-2027',
      titulo: 'Destaque em documentos fiscais em jan–fev/2027 — teste sem recolhimento',
      texto: limitarTexto(
        'Desde 01/01/2027, o destaque de CBS e IBS nos documentos fiscais usa as alíquotas reais: CBS de 10,4% e IBS de 0,1% (0,05% estadual e 0,05% municipal), com redutores cabíveis. Até 28/02/2027 é destaque em teste, sem incidência ou recolhimento de CBS/IBS; no bimestre seguem PIS/Cofins, IPI, IOF-Seguros, ICMS e ISS nas regras de 31/12/2026. Simples Nacional puro não tem obrigatoriedade de destaque até 28/02/2027. Cobrança de CBS, IBS e Imposto Seletivo e destaque do Imposto Seletivo só a partir de 01/03/2027. Não parametrize o ERP com o destaque de 2026 (CBS 0,9%).',
      ),
      href: '/reforma-tributaria',
      fonteNome: 'Receita Federal e CGIBS — comunicado conjunto de 23/12/2026',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_COMUNICADO_23_12_2026,
      tipo: 'regulamentacao',
      data: '2026-12-23',
      termos: [
        'destaque CBS IBS janeiro fevereiro 2027',
        'destaque documento fiscal 10,4% 0,1%',
        'sem recolhimento até 28/02/2027',
        'cobrança 01/03/2027',
        'destaque imposto seletivo março 2027',
        'Simples Nacional destaque',
        'ERP parametrização destaque',
      ],
    },
    {
      id: 'reforma-ato-conjunto-28-2026-conformidade',
      titulo: 'Programa Nacional de Conformidade Tributária até 28/02/2027 — Ato Conjunto nº 28/2026',
      texto: limitarTexto(
        'O Ato Conjunto RFB/CGIBS nº 28, de 29/12/2026, estende ao período de 01/01 a 28/02/2027 a aplicação do Ato Conjunto RFB/CGIBS nº 5/2026, que regulamenta o Programa Nacional de Conformidade Tributária, enquanto perdurarem os efeitos da decisão que homologou o acordo nas ADIs 8.053 e 8.071. O prazo para promover a retificação das inconsistências comunicadas pela administração tributária fica fixado em 28/02/2027.',
      ),
      href: '/reforma-tributaria',
      fonteNome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 28/2026',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_ATO_28_2026,
      tipo: 'regulamentacao',
      data: '2026-12-29',
      termos: [
        'Ato Conjunto 28 2026',
        'Programa Nacional de Conformidade Tributária PNCT',
        'conformidade até 28/02/2027',
        'retificação inconsistências prazo',
      ],
    },
    {
      id: 'reforma-ato-conjunto-29-2026-aliquotas',
      titulo: 'Alíquotas de CBS e IBS em 2027 — Ato Conjunto nº 29/2026',
      texto: limitarTexto(
        'O Ato Conjunto RFB/CGIBS nº 29, de 29/12/2026, dispõe sobre as alíquotas de CBS e IBS aplicáveis no ano-calendário de 2027. Na regra geral: CBS de referência de 10,5%; na ausência de lei específica, a alíquota aplicável é 10,4% após o redutor legal de 0,1 ponto percentual. IBS de 0,05% estadual e 0,05% municipal (0,1% no total). O ato também trata de reduções, regimes específicos e exceções: confira o enquadramento da operação antes de aplicar qualquer percentual, e lembre que em janeiro e fevereiro de 2027 há destaque em teste sem recolhimento, com cobrança a partir de 01/03/2027.',
      ),
      href: '/reforma-tributaria',
      fonteNome: 'CGIBS — Ato Conjunto RFB/CGIBS nº 29/2026',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_ATO_29_2026,
      tipo: 'regulamentacao',
      data: '2026-12-29',
      termos: [
        'Ato Conjunto 29 2026',
        'alíquota CBS 2027 10,4% 10,5%',
        'alíquota IBS 2027 0,05% estadual municipal',
        'alíquotas aplicáveis 2027',
      ],
    },
    {
      id: 'reforma-split-payment-gradual-2027',
      titulo: 'Split payment gradual e opcional na 1ª etapa — comunicado de 30/12/2026',
      texto: limitarTexto(
        'Comunicado conjunto RFB/CGIBS de 30/12/2026: a primeira etapa de implementação do split payment ocorrerá gradualmente a partir de 2027, com conclusão prevista para 2028. O uso será opcional e restrito às operações entre empresas (B2B), sem aplicação às vendas para consumidores finais pessoas físicas. A expectativa oficial é que, no segundo semestre de 2027, as principais instituições financeiras estejam aptas a oferecer a funcionalidade. A implementação gradual não altera o início da cobrança da CBS e do IBS em 01/03/2027, e o split payment não cria tributo novo nem cobrança adicional sobre pagamentos.',
      ),
      href: '/reforma-tributaria',
      fonteNome: 'Receita Federal e CGIBS — comunicado de 30/12/2026',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_SPLIT_30_12_2026,
      tipo: 'regulamentacao',
      data: '2026-12-30',
      termos: [
        'split payment gradual opcional B2B',
        'split payment 2027 2028',
        'split payment consumidor final pessoa física',
        'instituições financeiras segundo semestre 2027',
        'caixa split payment',
      ],
    },
  );

  for (const impacto of impactosReforma) {
    base.push({
      id: `reforma-impacto-${slugId(impacto.titulo)}`,
      titulo: `Impacto da Reforma — ${impacto.titulo}`,
      texto: limitarTexto(`${impacto.descricao} O que fazer: ${impacto.acoes.join(' ')}`),
      href: '/reforma-tributaria',
      fonteNome: 'WLF — Reforma Tributária (síntese com fontes oficiais)',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_REFORMA,
      tipo: 'guia',
      data: revisaoReforma,
      termos: ['impacto', 'reforma', impacto.titulo, 'cadastro', 'ERP', 'preço', 'margem', 'caixa', 'processos'],
    });
  }

  perguntasReforma.forEach((item, indice) => {
    base.push({
      id: `reforma-pergunta-${indice + 1}`,
      titulo: item.pergunta,
      texto: limitarTexto(item.resposta),
      href: '/reforma-tributaria',
      fonteNome: 'WLF — Perguntas frequentes sobre a Reforma',
      fonteUrl: '/reforma-tributaria',
      fonteOficial: FONTE_REFORMA,
      tipo: 'guia',
      data: revisaoReforma,
      termos: ['reforma', 'pergunta frequente', 'IBS', 'CBS', 'split payment', 'Simples Nacional', 'NCM'],
    });
  });

  // Guias abertos — visão geral e seções.
  for (const guia of guias) {
    const conteudo = conteudoGuias[guia.id];
    if (!conteudo) continue;
    const oficial = fonteOficial(guia.fontes[0]);

    base.push({
      id: `guia-${guia.id}-visao`,
      titulo: guia.titulo,
      texto: limitarTexto(`${guia.subtitulo} ${guia.resumo} ${conteudo.intro}`),
      href: guia.caminho,
      fonteNome: `WLF — ${guia.titulo}`,
      fonteUrl: guia.caminho,
      fonteOficial: oficial,
      tipo: 'guia',
      data: guia.revisao,
      termos: [guia.titulo, guia.subtitulo, ...guia.termosRadar, ...guia.categoriasRadar],
    });

    conteudo.secoes.forEach((secao, indice) => {
      const partes = [
        ...(secao.paragrafos ?? []),
        ...(secao.itens ?? []),
        ...(secao.checklist ?? []),
      ];
      if (partes.length === 0) return;
      base.push({
        id: `guia-${guia.id}-secao-${indice + 1}`,
        titulo: `${guia.titulo} — ${secao.titulo}`,
        texto: limitarTexto(partes.join(' ')),
        href: guia.caminho,
        fonteNome: `WLF — ${guia.titulo}`,
        fonteUrl: guia.caminho,
        fonteOficial: oficial,
        tipo: 'guia',
        data: guia.revisao,
        termos: [guia.titulo, secao.titulo, ...guia.termosRadar],
      });
    });
  }

  // Ferramenta de organização de documentos (lista revisada de itens).
  base.push({
    id: 'ferramenta-organizador-documentos',
    titulo: 'Documentos para diagnóstico fiscal — Organizador de Documentos',
    texto: limitarTexto(
      'A lista de documentos costuma incluir: ' +
        documentosDiagnostico.map((doc) => `${doc.nome} (${doc.grupo})`).join('; ') +
        '. O Organizador permite marcar o que já está pronto e imprimir o que falta, sem enviar arquivos.',
    ),
    href: '/ferramentas/organizador-documentos',
    fonteNome: 'WLF — Organizador de Documentos para Diagnóstico',
    fonteUrl: '/ferramentas/organizador-documentos',
    tipo: 'guia',
    data: REVISAO_GLOSSARIO,
    termos: [
      'documentos',
      'diagnóstico',
      'organizador',
      'XML de NF-e',
      'SPED Fiscal',
      'EFD Contribuições',
      'cadastro de produtos',
      'regime tributário',
    ],
  });

  // Glossário — cada termo é uma entrada autônoma.
  for (const termo of termosGlossario) {
    base.push({
      id: `glossario-${termo.id}`,
      titulo: `${termo.termo}${termo.sigla ? ` (${termo.sigla})` : ''}`,
      texto: limitarTexto(`${termo.definicao} ${termo.pratica}`),
      href: `/ferramentas/glossario/${termo.id}/`,
      fonteNome: 'WLF — Glossário fiscal',
      fonteUrl: `/ferramentas/glossario/${termo.id}/`,
      fonteOficial:
        termo.fonte && /^https:\/\//.test(termo.fonte.url)
          ? { nome: termo.fonte.rotulo, url: termo.fonte.url }
          : undefined,
      tipo: 'glossario',
      data: REVISAO_GLOSSARIO,
      termos: [termo.termo, termo.sigla ?? '', termo.categoria],
    });
  }

  // Central de Inteligência Fiscal — um trecho por departamento.
  for (const departamento of departamentosCentral) {
    base.push({
      id: `central-${departamento.slug}`,
      titulo: `${departamento.nome}: ${departamento.titulo}`,
      texto: limitarTexto(
        `${departamento.resumo} ${departamento.explicacao.slice(0, 2).join(' ')} ` +
          `Pontos de atenção: ${departamento.pontosAtencao.slice(0, 2).join(' ')}`,
      ),
      href: `/central-inteligencia-fiscal/${departamento.slug}`,
      fonteNome: 'WLF — Central de Inteligência Fiscal',
      fonteUrl: '/central-inteligencia-fiscal',
      fonteOficial: fonteOficial(departamento.fontes[0]?.url),
      tipo: 'central',
      data: departamento.revisao,
      termos: [departamento.nome, departamento.publico, 'departamento', 'rotina fiscal'],
    });
  }

  // Planos e escopos — preços publicados, sem promessa de resultado.
  for (const plano of planos) {
    base.push({
      id: `plano-${plano.id}`,
      titulo: `Plano — ${plano.nome}`,
      texto: limitarTexto(
        `${plano.resumo} Preço publicado: ${plano.preco} (${plano.precoDetalhe}). ` +
          `Prazo: ${plano.prazo} Inclui: ${plano.inclui.slice(0, 5).join('; ')}.`,
      ),
      href: '/servicos-e-planos',
      fonteNome: 'WLF — Serviços e Planos',
      fonteUrl: '/servicos-e-planos',
      tipo: 'plano',
      data: REVISAO_PLANOS,
      termos: ['plano', 'preço', 'diagnóstico', 'escopo', plano.nome],
    });
  }

  // Radar — publicações oficiais e análises jurídicas complementares de
  // fontes externas ficam separadas e nunca são tratadas como ato oficial.
  const noticias = [...(opcoes.noticias ?? [])]
    .sort(
      (a, b) =>
        Date.parse(b.publicadoEm ?? b.coletadoEm) - Date.parse(a.publicadoEm ?? a.coletadoEm),
    )
    .slice(0, opcoes.limiteNoticias ?? 40);

  for (const noticia of noticias) {
    const data = dataIso(noticia.publicadoEm ?? noticia.coletadoEm);
    const ehAnalise = (noticia.naturezaFonte ?? 'oficial') !== 'oficial';
    if (ehAnalise) {
      // Só usa resumo próprio quando há apoio de IA; análises geradas por
      // regras entram apenas com título, identificação da fonte e link.
      const resumo =
        noticia.origemResumo === 'ia' && noticia.resumo.trim() ? noticia.resumo.trim() : '';
      const texto = resumo
        ? `Análise jurídica complementar de fonte externa (não é ato oficial), publicada por ${noticia.orgao} em ${data || 'data não informada'}: ${resumo}`
        : `Análise jurídica complementar de fonte externa (não é ato oficial), publicada por ${noticia.orgao} em ${data || 'data não informada'}. Não confirma obrigação tributária por si só; consulte o link original.`;
      base.push({
        id: `radar-${noticia.id}`,
        titulo: `Radar — análise jurídica complementar (fonte externa): ${noticia.titulo}`,
        texto: limitarTexto(texto),
        href: `/radar-tributario/${noticia.id}`,
        fonteNome: noticia.fonte,
        fonteUrl: noticia.url,
        tipo: 'analise_juridica',
        data: data || revisaoReforma,
        termos: [
          noticia.categoria,
          noticia.orgao,
          'análise jurídica complementar',
          ...(noticia.quemAfetado ?? []),
        ],
        externo: true,
      });
      continue;
    }
    const resumo = noticia.resumoOficial || noticia.resumo;
    base.push({
      id: `radar-${noticia.id}`,
      titulo: `Radar — ${noticia.titulo}`,
      texto: limitarTexto(
        `Publicação oficial monitorada. ${noticia.orgao} publicou em ${data || 'data não informada'}: ${resumo}`,
      ),
      href: `/radar-tributario/${noticia.id}`,
      fonteNome: noticia.fonte,
      fonteUrl: noticia.url,
      fonteOficial: { nome: noticia.fonte, url: noticia.url },
      tipo: 'radar',
      data: data || revisaoReforma,
      termos: [noticia.categoria, noticia.orgao, 'radar', ...(noticia.quemAfetado ?? [])],
      externo: true,
    });
  }

  // Garante ids únicos sem depender da ordem de montagem.
  const vistos = new Set<string>();
  return base.filter((entrada) => {
    if (vistos.has(entrada.id)) return false;
    vistos.add(entrada.id);
    return true;
  });
}