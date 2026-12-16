import statusGerado from './radar-status.json';
import { site } from '../config/site';

/**
 * Metadados de exibição do Radar.
 * A configuração de coleta fica em `radar/sources.config.mjs`.
 * As categorias abaixo devem espelhar a lista de lá.
 */
export const categoriasRadar = [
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
] as const;

export type CategoriaRadar = (typeof categoriasRadar)[number];
export type RelevanciaRadar = 'Informativo' | 'Atenção' | 'Relevante' | 'Urgente';
export type ConfiancaRadar = 'alta' | 'media' | 'baixa';
export type VerificacaoRadar = 'confirmada' | 'parcial' | 'nao_verificada';
export type NaturezaFonteRadar = 'oficial' | 'analise_juridica' | 'analise_jornalistica';
export type StatusVerificacaoRadar =
  | 'fonte_original_localizada'
  | 'confirmada_fonte_oficial'
  | 'analise_jornalistica_juridica'
  | 'interpretacao_preliminar'
  | 'aguardando_confirmacao';

/**
 * Vocabulário de "quem é afetado". Deve espelhar `SEGMENTOS_AFETADOS` em
 * `radar/lib/ai.mjs` — os filtros do site dependem desses rótulos exatos.
 */
export const segmentosAfetados = [
  'Indústria',
  'Comércio',
  'Serviços',
  'Transporte',
  'Importação',
  'Exportação',
  'Simples Nacional',
  'MEI',
  'Lucro Presumido',
  'Lucro Real',
  'Tecnologia/ERP',
  'Contabilidade',
  'Consumidor final',
] as const;

export type SegmentoAfetado = (typeof segmentosAfetados)[number];

export const descricaoVerificacao: Record<VerificacaoRadar, string> = {
  confirmada:
    'Um segundo modelo conferiu o resumo contra o texto oficial e localizou o trecho de apoio citado.',
  parcial:
    'A conferência encontrou ressalvas, omissões ou não localizou o trecho de apoio. Leia o texto oficial antes de decidir.',
  nao_verificada:
    'A conferência automática não foi concluída para este item. Trate o resumo como rascunho.',
};

export const rotuloNaturezaFonte: Record<NaturezaFonteRadar, string> = {
  oficial: 'Fonte oficial',
  analise_juridica: 'Análise jurídica complementar',
  analise_jornalistica: 'Análise jornalística complementar',
};

/** Indica se o item é uma publicação de fonte oficial (não uma análise de terceiro). */
export function ehPublicacaoOficial(noticia: {
  naturezaFonte?: NaturezaFonteRadar | null;
}): boolean {
  return (noticia.naturezaFonte ?? 'oficial') === 'oficial';
}

/**
 * Resumos de análise jurídica gerados apenas por regras são genéricos e não
 * são exibidos como síntese editorial. Só há resumo exibível em análises com
 * apoio de IA ou em publicações oficiais.
 */
export function resumoAnaliseExibivel(noticia: {
  naturezaFonte?: NaturezaFonteRadar | null;
  origemResumo?: string | null;
}): boolean {
  return ehPublicacaoOficial(noticia) || noticia.origemResumo === 'ia';
}

export const rotuloStatusVerificacao: Record<StatusVerificacaoRadar, string> = {
  fonte_original_localizada: 'Fonte original localizada',
  confirmada_fonte_oficial: 'Confirmada em fonte oficial',
  analise_jornalistica_juridica: 'Análise jornalística ou jurídica',
  interpretacao_preliminar: 'Interpretação preliminar',
  aguardando_confirmacao: 'Aguardando confirmação oficial',
};

export const descricaoStatusVerificacao: Record<StatusVerificacaoRadar, string> = {
  fonte_original_localizada:
    'O link para a publicação original foi localizado. O resumo é automático e ainda não passou por conferência de fidelidade.',
  confirmada_fonte_oficial:
    'O resumo foi conferido contra a fonte oficial e um trecho de apoio foi localizado no texto original.',
  analise_jornalistica_juridica:
    'O conteúdo é uma análise jornalística ou jurídica complementar (ex.: ConJur). Não é ato oficial e não confirma obrigação tributária por si só.',
  interpretacao_preliminar:
    'Resumo ou leitura gerada com apoio de IA com conferência parcial ou não concluída. Trate como interpretação preliminar.',
  aguardando_confirmacao:
    'O tema depende de confirmação em fonte oficial (norma, ato ou decisão) antes de qualquer decisão.',
};

const PENDENTE_OFICIAL =
  /projeto de lei|\bplp?\b|\bpec\b|proposta de emenda|medida provis[oó]ria|anteprojeto|minuta|consulta p[uú]blica|liminar|decis[aã]o judicial|julgamento|recurso|tese|s[uú]mula/i;

/**
 * Espelha a regra de `radar/lib/status.mjs` para itens antigos que ainda não
 * têm o campo `statusVerificacao` no frontmatter (retrocompatibilidade).
 */
export function statusVerificacaoDaNoticia(noticia: {
  naturezaFonte?: NaturezaFonteRadar;
  statusVerificacao?: StatusVerificacaoRadar;
  verificado?: boolean;
  iaVerificacao?: VerificacaoRadar;
  origemResumo?: string;
  url?: string;
  titulo?: string;
  resumo?: string;
  resumoOficial?: string;
}): StatusVerificacaoRadar {
  if (noticia.statusVerificacao) return noticia.statusVerificacao;
  const natureza = noticia.naturezaFonte ?? 'oficial';
  if (natureza !== 'oficial') {
    const texto = [noticia.titulo, noticia.resumo, noticia.resumoOficial]
      .filter(Boolean)
      .join(' ');
    return PENDENTE_OFICIAL.test(texto)
      ? 'aguardando_confirmacao'
      : 'analise_jornalistica_juridica';
  }
  if (noticia.verificado === true && noticia.iaVerificacao === 'confirmada') {
    return 'confirmada_fonte_oficial';
  }
  if (noticia.origemResumo === 'ia' && noticia.iaVerificacao !== 'confirmada') {
    return 'interpretacao_preliminar';
  }
  if (noticia.url) return 'fonte_original_localizada';
  return 'aguardando_confirmacao';
}

export const rotuloConfianca: Record<ConfiancaRadar, string> = {
  alta: 'Confiança alta',
  media: 'Confiança média',
  baixa: 'Confiança baixa',
};

export const rotuloVerificacao: Record<VerificacaoRadar, string> = {
  confirmada: 'Fidelidade conferida',
  parcial: 'Verificação parcial',
  nao_verificada: 'Não verificado',
};

export const relevanciasRadar: RelevanciaRadar[] = [
  'Informativo',
  'Atenção',
  'Relevante',
  'Urgente',
];

export const descricaoRelevancia: Record<RelevanciaRadar, string> = {
  Informativo: 'Publicação de acompanhamento, sem prazo ou obrigação imediata identificada no título.',
  Atenção: 'Vale acompanhar: orientação, consulta, teste ou atualização operacional.',
  Relevante: 'Pode exigir ação: ato normativo, nota técnica, obrigação, alíquota ou cronograma.',
  Urgente: 'Indício de prazo imediato, suspensão ou indisponibilidade. A classificação é automática e não substitui a leitura do ato.',
};

export interface FonteRadar {
  id: string;
  nome: string;
  url: string;
  coletaAutomatica: boolean;
  /** Fonte externa de análise complementar (ex.: ConJur) não é fonte oficial. */
  naturezaFonte?: NaturezaFonteRadar;
  observacao: string;
}

export const fontesMonitoradas: FonteRadar[] = [
  {
    id: 'rfb',
    nome: 'Receita Federal',
    url: 'https://www.gov.br/receitafederal/pt-br',
    coletaAutomatica: true,
    observacao: 'Notícias coletadas automaticamente pelo feed oficial.',
  },
  {
    id: 'fazenda',
    nome: 'Ministério da Fazenda',
    url: 'https://www.gov.br/fazenda/pt-br',
    coletaAutomatica: false,
    observacao: 'Conferência editorial: o canal não oferece feed de artigos estável.',
  },
  {
    id: 'reforma',
    nome: 'Reforma Tributária do Consumo — RFB',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo',
    coletaAutomatica: false,
    observacao: 'Página de referência com conferência editorial.',
  },
  {
    id: 'cgibs',
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
    coletaAutomatica: true,
    observacao:
      'Notícias, atos conjuntos, atos técnicos, resoluções e regulamentos coletados automaticamente.',
  },
  {
    id: 'confaz',
    nome: 'CONFAZ',
    url: 'https://www.confaz.fazenda.gov.br/',
    coletaAutomatica: false,
    observacao: 'Boletim do ICMS e convênios com conferência editorial.',
  },
  {
    id: 'dou',
    nome: 'Diário Oficial da União',
    url: 'https://www.in.gov.br/',
    coletaAutomatica: false,
    observacao:
      'Redireciona para a Imprensa Nacional; sem feed estável para coleta automática. Consulta manual.',
  },
  {
    id: 'nfe',
    nome: 'Portal Nacional da NF-e',
    url: 'https://www.nfe.fazenda.gov.br/portal/principal.aspx',
    coletaAutomatica: false,
    observacao: 'Notas técnicas e informes com conferência editorial.',
  },
  {
    id: 'nfse',
    nome: 'Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br/noticias',
    coletaAutomatica: true,
    observacao: 'Notícias coletadas automaticamente pela API oficial do portal.',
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
    observacao: 'Formatos variam por UF; acompanhamento manual.',
  },
  {
    id: 'simples',
    nome: 'Simples Nacional',
    url: 'https://www8.receita.fazenda.gov.br/simplesnacional/',
    coletaAutomatica: false,
    observacao: 'Atos e prazos com conferência editorial; portal oficial verificado em 16/12/2026.',
  },
  {
    id: 'planalto',
    nome: 'Planalto — Legislação',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    coletaAutomatica: false,
    observacao: 'Textos legais citados por link oficial, sem coleta automática.',
  },
  {
    id: 'conjur',
    nome: 'ConJur — Consultor Jurídico (Tributário)',
    url: 'https://www.conjur.com.br/secao/tributario/',
    coletaAutomatica: true,
    naturezaFonte: 'analise_juridica',
    observacao:
      'Fonte externa: feed RSS da seção Tributário ativo como análise jurídica complementar; não é órgão oficial e não confirma obrigação por si só.',
  },
];

export interface StatusFonte {
  id: string;
  nome: string;
  tipo: string;
  ok: boolean;
  itensLidos: number;
  itensNovos: number;
  duracaoMs: number;
  erro: string | null;
  observacao: string | null;
}

export interface StatusIA {
  habilitada: boolean;
  verificacaoAtiva: boolean;
  itensAnalisados: number;
  itensVerificados: number;
  verificacoesEmCache: number;
  modelos: string[];
  /** Total de chamadas tentadas, incluindo os fallbacks de modelo. */
  tentativas?: number;
  /** Quantas vezes foi preciso cair para o próximo modelo da lista. */
  fallbacks?: number;
  latenciaMediaMs: number | null;
  tokensEntrada?: number;
  tokensSaida?: number;
  /** Custo estimado em USD; nulo quando os preços não foram configurados. */
  custoEstimadoUsd?: number | null;
  orcamentoEsgotado: boolean;
}

export interface StatusRadar {
  versao: number;
  ultimaTentativa: string | null;
  ultimaExecucaoOk: string | null;
  /** Itens únicos no estado de deduplicação; não é o total exibido no site. */
  itensDeduplicados: number;
  totalNovos: number;
  iaUtilizada: boolean;
  ia?: StatusIA;
  fontes: StatusFonte[];
  aviso: string | null;
}

export const statusRadar = statusGerado as StatusRadar;

export function categoriaSlug(categoria: string): string {
  return categoria
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function categoriaPorSlug(slug: string): CategoriaRadar | undefined {
  return categoriasRadar.find((categoria) => categoriaSlug(categoria) === slug);
}

/** Slug estável para filtrar o Radar por público afetado. */
export function segmentoSlug(segmento: string): string {
  return categoriaSlug(segmento);
}

export function statusAtualizacao(agora = new Date()): {
  ultima: string | null;
  horasDesde: number | null;
  desatualizado: boolean;
  nuncaAtualizado: boolean;
} {
  const ultima = statusRadar.ultimaExecucaoOk;
  if (!ultima) {
    return { ultima: null, horasDesde: null, desatualizado: true, nuncaAtualizado: true };
  }
  const data = new Date(ultima);
  const horas = (agora.getTime() - data.getTime()) / 3_600_000;
  return {
    ultima,
    horasDesde: horas,
    desatualizado: horas > site.radar.atrasoAlertaHoras,
    nuncaAtualizado: false,
  };
}

export function rotuloCategoria(categoria: string): string {
  return categoria;
}
