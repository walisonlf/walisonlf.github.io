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
    observacao: 'Acesso automatizado bloqueado na verificação; consulta manual.',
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
    url: 'https://www.gov.br/receitafederal/pt-br/portais/simples-nacional',
    coletaAutomatica: false,
    observacao: 'Atos e prazos com conferência editorial.',
  },
  {
    id: 'planalto',
    nome: 'Planalto — Legislação',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
    coletaAutomatica: false,
    observacao: 'Textos legais citados por link oficial, sem coleta automática.',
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
  totalItens: number;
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
