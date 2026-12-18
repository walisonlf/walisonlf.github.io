import {
  buscarNaBase,
  ROTULOS_TIPO_ASSISTENTE,
  type EntradaAssistente,
  type ResultadoConsulta,
} from '../assistente-fiscal.ts';
import { normalizarTexto } from '../assistente-fiscal.ts';
import { FONTES_TABELAS_OFICIAIS } from './tabelas-oficiais.ts';
import { validarGovernancaFonte, validarGovernancaFontes, type ResultadoGovernancaFontes } from './governanca-fontes.ts';
import type { FonteRastreavel, StatusFonte } from './tipos.ts';

function statusDaEntrada(entrada: EntradaAssistente): StatusFonte {
  if (entrada.tipo === 'legislacao' || entrada.tipo === 'regulamentacao') return 'vigente';
  if (entrada.tipo === 'radar') return 'noticia';
  if (entrada.tipo === 'analise_juridica') return 'interpretacao';
  return 'interpretacao';
}

function vigenciaDaEntrada(entrada: EntradaAssistente): string {
  if (entrada.tipo === 'legislacao' || entrada.tipo === 'regulamentacao') {
    return 'Conferir redação vigente e cronograma de efeitos na fonte oficial';
  }
  if (entrada.tipo === 'radar') return 'Publicação monitorada; verificar o ato vigente antes de aplicar';
  return 'Conteúdo de apoio; a norma oficial prevalece';
}

function relacaoDaEntrada(entrada: EntradaAssistente): string {
  return ROTULOS_TIPO_ASSISTENTE[entrada.tipo] ?? 'Conteúdo fiscal';
}

export function fonteDaEntrada(entrada: EntradaAssistente): FonteRastreavel {
  const url = entrada.fonteOficial?.url ?? entrada.fonteUrl;
  return {
    id: entrada.id,
    orgao: entrada.fonteOficial?.nome ?? entrada.fonteNome,
    documento: entrada.titulo,
    data: entrada.data,
    vigencia: vigenciaDaEntrada(entrada),
    url,
    parteRelevante: entrada.texto.slice(0, 320),
    relacao: relacaoDaEntrada(entrada),
    status: statusDaEntrada(entrada),
    tipo: entrada.tipo,
    href: entrada.href,
    externo: /^https:\/\//i.test(url) || Boolean(entrada.externo),
  };
}

/** Catálogo ordenado de fontes da base local, sem duplicar IDs. */
export function catalogoDeFontes(base: EntradaAssistente[]): FonteRastreavel[] {
  const vistos = new Set<string>();
  const fontes: FonteRastreavel[] = [];
  for (const entrada of base) {
    if (vistos.has(entrada.id)) continue;
    vistos.add(entrada.id);
    fontes.push(fonteDaEntrada(entrada));
  }
  return fontes;
}

export type ResultadoFontes = {
  fontes: FonteRastreavel[];
  consulta: ResultadoConsulta | null;
};

/** Pesquisa a base local já existente e devolve fontes rastreáveis. */
export function selecionarFontes(
  consulta: string,
  base: EntradaAssistente[],
  limite = 5,
): ResultadoFontes {
  const resultado = buscarNaBase(consulta, base, { limite });
  if (!resultado.encontrou) return { fontes: [], consulta: resultado };
  return {
    fontes: resultado.entradas.map((entrada) => ({
      ...fonteDaEntrada(entrada),
      relacao: relacaoDaEntrada(entrada) + ' · correspondências: ' + entrada.correspondencias.join(', '),
    })),
    consulta: resultado,
  };
}

export const FONTES_REFERENCIA: FonteRastreavel[] = [
  {
    id: 'ref-ec-132-2023',
    orgao: 'Congresso Nacional · Planalto',
    documento: 'Emenda Constitucional 132/2023',
    data: '2023-12-20',
    dataPublicacao: '2023-12-20',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicada em 20/12/2023; efeitos conforme o cronograma constitucional',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
    parteRelevante: 'Altera o Sistema Tributário Nacional e institui IBS, CBS e Imposto Seletivo.',
    relacao: 'Norma constitucional da Reforma Tributária',
    status: 'vigente',
    tipo: 'legislacao',
    externo: true,
  },
  {
    id: 'ref-lc-214-2025',
    orgao: 'Congresso Nacional · Planalto',
    documento: 'Lei Complementar 214/2025',
    data: '2025-01-16',
    dataPublicacao: '2025-01-16',
    dataConsulta: '2026-12-18',
    vigencia: 'Publicada em 16/01/2025; regulamentação e cronograma em evolução',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    parteRelevante: 'Disciplina IBS, CBS, Imposto Seletivo, regimes diferenciados e transição.',
    relacao: 'Lei complementar de regulamentação da Reforma Tributária',
    status: 'vigente',
    tipo: 'legislacao',
    externo: true,
  },
  {
    id: 'ref-rfb-reforma',
    orgao: 'Receita Federal do Brasil',
    documento: 'Reforma Tributária do Consumo — página oficial',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Página oficial atualizada periodicamente; consultada em 18/12/2026',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    parteRelevante: 'Orientações oficiais sobre IBS, CBS, transição e obrigações.',
    relacao: 'Fonte oficial de consulta e atualização',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-cgibs',
    orgao: 'Comitê Gestor do IBS',
    documento: 'Portal oficial do CGIBS',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Atos e orientações publicados pelo Comitê; página consultada em 18/12/2026',
    url: 'https://www.cgibs.gov.br/',
    parteRelevante: 'Regulamentação e operacionalização do IBS.',
    relacao: 'Fonte oficial do tributo estadual/municipal',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-nfe',
    orgao: 'Portal Nacional da NF-e',
    documento: 'Nota Fiscal Eletrônica — portal oficial',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Layouts e notas técnicas publicados pelo portal; página consultada em 18/12/2026',
    url: 'https://www.nfe.fazenda.gov.br/',
    parteRelevante: 'Layout, regras de validação e notas técnicas da NF-e.',
    relacao: 'Fonte oficial do documento fiscal',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-nfse',
    orgao: 'Portal Nacional da NFS-e',
    documento: 'NFS-e — portal oficial',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Atos e cronogramas publicados pelos entes; página consultada em 18/12/2026',
    url: 'https://www.gov.br/nfse/pt-br',
    parteRelevante: 'Emissão de NFS-e e cronograma para IBS e CBS.',
    relacao: 'Fonte oficial do documento de serviços',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  {
    id: 'ref-confaz',
    orgao: 'CONFAZ',
    documento: 'Conselho Nacional de Política Fazendária',
    data: '2026-12-18',
    dataConsulta: '2026-12-18',
    vigencia: 'Convênios e ajustes publicados pelo Conselho; página consultada em 18/12/2026',
    url: 'https://www.confaz.fazenda.gov.br/',
    parteRelevante: 'Convênios e regras de ICMS, inclusive substituição tributária e DIFAL.',
    relacao: 'Fonte oficial do ICMS',
    status: 'vigente',
    tipo: 'regulamentacao',
    externo: true,
  },
  { ...FONTES_TABELAS_OFICIAIS.ncm },
  { ...FONTES_TABELAS_OFICIAIS.classificacao },
];

/** Retorna fontes oficiais gerais relacionadas aos termos do tema. */
/** Audita as fontes de referência contra as regras de governança. */
export function auditarFontesReferencia(hoje?: string): ResultadoGovernancaFontes {
  return validarGovernancaFontes(FONTES_REFERENCIA, { hoje, exigirDominioOficial: true });
}

export function fontesDeReferencia(tema: string, limite = 3): FonteRastreavel[] {
  const normalizado = normalizarTexto(tema);
  const fontesAprovadas = FONTES_REFERENCIA.filter(
    (fonte) => validarGovernancaFonte(fonte, { exigirDominioOficial: true }).every((p) => p.severidade !== 'critico'),
  );
  const pontuadas = fontesAprovadas.map((fonte) => {
    const texto = normalizarTexto(fonte.documento + ' ' + fonte.parteRelevante + ' ' + fonte.orgao);
    let pontos = 0;
    for (const termo of normalizado.split(' ').filter((item) => item.length >= 3)) {
      if (texto.includes(termo)) pontos += 1;
    }
    if (/(ibs|cbs|reforma|transicao|imposto seletivo)/.test(normalizado) && /reforma|ibs|cbs|seletivo/i.test(fonte.parteRelevante + fonte.documento)) pontos += 2;
    if (/(icms|st|difal|confaz)/.test(normalizado) && /confaz|icms/i.test(fonte.parteRelevante + fonte.documento + fonte.orgao)) pontos += 2;
    if (/(xml|nfe)/.test(normalizado) && /nfe/i.test(fonte.documento)) pontos += 2;
    if (/(nfse|servico|iss)/.test(normalizado) && /nfse/i.test(fonte.documento + fonte.parteRelevante)) pontos += 2;
    if (/(ncm|classificacao|cadastro|produto)/.test(normalizado) && /ncm/i.test(fonte.documento + fonte.id)) pontos += 2;
    if (/(cclasstrib|classtrib|cst|csosn|ibs|cbs|reforma)/.test(normalizado) && /classificacao tributaria/i.test(fonte.documento + fonte.id)) pontos += 2;
    return { fonte, pontos };
  }).filter((item) => item.pontos > 0);
  pontuadas.sort((a, b) => b.pontos - a.pontos);
  return pontuadas.slice(0, limite).map((item) => item.fonte);
}

export function combinarFontes(
  ...listas: Array<FonteRastreavel[] | undefined>
): FonteRastreavel[] {
  const vistos = new Set<string>();
  const resultado: FonteRastreavel[] = [];
  for (const lista of listas) {
    for (const fonte of lista ?? []) {
      if (vistos.has(fonte.id)) continue;
      vistos.add(fonte.id);
      resultado.push(fonte);
    }
  }
  return resultado;
}
