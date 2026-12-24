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
/** Natureza do conteúdo do item: proposta nunca é norma aprovada. */
export type NaturezaConteudoRadar = 'norma' | 'noticia' | 'proposta' | 'analise';
export type StatusVerificacaoRadar =
  | 'fonte_original_localizada'
  | 'confirmada_fonte_oficial'
  | 'analise_jornalistica_juridica'
  | 'interpretacao_preliminar'
  | 'aguardando_confirmacao';

/**
 * Vocabulário de "quem é afetado". Deve espelhar `SEGMENTOS_AFETADOS` em
 * `radar/lib/classify.mjs` — o coletor e os filtros do site compartilham esses rótulos.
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
    'Registro legado de conferência de fidelidade com trecho de apoio localizado na fonte oficial.',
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
 * Análises jurídicas externas só exibem síntese quando houver texto editorial
 * efetivamente disponível; regras determinísticas não são apresentadas como parecer.
 */
export function resumoAnaliseExibivel(noticia: {
  naturezaFonte?: NaturezaFonteRadar | null;
  origemResumo?: string | null;
}): boolean {
  return ehPublicacaoOficial(noticia) || (noticia.origemResumo === 'automatico' && Boolean(noticia.naturezaFonte && noticia.naturezaFonte !== 'oficial'));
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
    'O conteúdo é uma notícia jornalística ou análise jurídica complementar (ex.: Agência Brasil e ConJur). Não é ato oficial e não confirma obrigação tributária por si só.',
  interpretacao_preliminar:
    'Registro legado de interpretação preliminar com conferência parcial ou não concluída. Confirme sempre na fonte oficial.',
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
  naturezaConteudo?: NaturezaConteudoRadar;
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
  if (naturezaConteudoDaNoticia(noticia) === 'proposta') return 'aguardando_confirmacao';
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

export const rotuloNaturezaConteudo: Record<NaturezaConteudoRadar, string> = {
  norma: 'Norma / ato publicado',
  noticia: 'Notícia oficial',
  proposta: 'Proposta em tramitação (não é norma)',
  analise: 'Análise complementar',
};

const PROPOSTA_CONTEUDO =
  /projeto de lei|\bplp?\s*n?[ºo.]?\s*\d|\bpec\s*n?[ºo.]?\s*\d|proposta de emenda|anteprojeto|minuta|consulta p[uú]blica|em tramita[cç][aã]o|segue para (o senado|a c[aâ]mara|san[cç][aã]o)|vai [aà] san[cç][aã]o|aprovado (na c[aâ]mara|no senado|em comiss[aã]o)|comiss[aã]o aprova|c[aâ]mara aprova|senado aprova|proposta (prev[eê]|reserva|dispensa|altera|cria|institui)/i;
const NORMA_CONTEUDO =
  /^(lei complementar|lei|decreto|instru[cç][aã]o normativa|resolu[cç][aã]o|ato conjunto|ato t[eé]cnico|ato declarat[oó]rio|conv[eê]nio icms|ajuste sinief|portaria|regulamento|emenda constitucional|medida provis[oó]ria)\b|publica(do|da) (a|o) (lei|decreto|instru[cç][aã]o normativa|resolu[cç][aã]o|portaria|regulamento)|entra em vigor|promulgad/i;

/** Espelha `derivarNaturezaConteudo` de radar/lib/status.mjs (itens antigos). */
export function naturezaConteudoDaNoticia(noticia: {
  naturezaConteudo?: NaturezaConteudoRadar;
  naturezaFonte?: NaturezaFonteRadar;
  titulo?: string;
}): NaturezaConteudoRadar {
  if (noticia.naturezaConteudo) return noticia.naturezaConteudo;
  if ((noticia.naturezaFonte ?? 'oficial') !== 'oficial') return 'analise';
  const titulo = noticia.titulo ?? '';
  if (PROPOSTA_CONTEUDO.test(titulo)) return 'proposta';
  if (NORMA_CONTEUDO.test(titulo)) return 'norma';
  return 'noticia';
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
  /** Fonte externa jornalística ou jurídica (ex.: Agência Brasil e ConJur) não é fonte oficial. */
  naturezaFonte?: NaturezaFonteRadar;
  /** Para que a fonte é usada: norma, notícia, proposta ou consulta. */
  uso?: string;
  /** Data da última verificação do canal (AAAA-MM-DD), quando registrada. */
  verificadoEm?: string;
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
    uso: 'Notícia oficial',
    verificadoEm: '2026-12-22',
    observacao:
      'Conferência editorial: verificado em 22/12/2026, sem feed estável (RSS redireciona para login; API do portal responde 404).',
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
    uso: 'Norma estadual (convênios ICMS)',
    verificadoEm: '2026-12-22',
    observacao:
      'Boletim do ICMS e convênios com conferência editorial; sem feed estável e conexão instável na verificação de 22/12/2026.',
  },
  {
    id: 'dou',
    nome: 'Diário Oficial da União',
    url: 'https://www.in.gov.br/',
    coletaAutomatica: false,
    uso: 'Norma publicada',
    verificadoEm: '2026-12-22',
    observacao:
      'Redireciona para a Imprensa Nacional, sem feed estável; norma só é citada após conferência manual no DOU (verificado em 22/12/2026).',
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
    uso: 'Texto legal consolidado',
    verificadoEm: '2026-12-22',
    observacao:
      'Textos legais citados por link oficial do Planalto, sem coleta automática (conexão instável na verificação de 22/12/2026).',
  },
  {
    id: 'senado',
    nome: 'Senado Federal — Agência Senado',
    url: 'https://www12.senado.leg.br/noticias',
    coletaAutomatica: true,
    uso: 'Notícia oficial e tramitação (proposta)',
    verificadoEm: '2026-12-22',
    observacao:
      'Feed RSS oficial ativo, filtrado por termo fiscal. Projeto em tramitação é proposta, nunca norma aprovada.',
  },
  {
    id: 'camara',
    nome: 'Câmara dos Deputados — Agência Câmara',
    url: 'https://www.camara.leg.br/noticias',
    coletaAutomatica: false,
    uso: 'Notícia oficial e tramitação (proposta)',
    verificadoEm: '2026-12-22',
    observacao:
      'Conferência editorial: endereço de feed não confirmado na verificação de 22/12/2026, por isso sem coleta automática.',
  },
  {
    id: 'camara-dados-abertos',
    nome: 'Câmara — Dados Abertos (proposições)',
    url: 'https://dadosabertos.camara.leg.br/',
    coletaAutomatica: true,
    uso: 'Proposição fiscal em tramitação (proposta, não norma)',
    verificadoEm: '2026-12-22',
    observacao:
      'Coleta automática server-side pelo Radar, por palavras-chave fiscais fixas; a API não envia CORS para o navegador. Se falhar, o bloco anterior é preservado com a data da última coleta. Proposta nunca é apresentada como norma.',
  },
  {
    id: 'senado-dados-abertos',
    nome: 'Senado — Dados Abertos (matérias)',
    url: 'https://legis.senado.leg.br/dadosabertos/',
    coletaAutomatica: false,
    uso: 'Consulta de proposta e tramitação',
    verificadoEm: '2026-12-22',
    observacao:
      'API pública oficial para conferir matérias; proposta nunca é apresentada como norma. Sem dado pessoal.',
  },
  {
    id: 'stf',
    nome: 'Supremo Tribunal Federal — Notícias',
    url: 'https://noticias.stf.jus.br/',
    coletaAutomatica: false,
    uso: 'Notícia oficial de decisão',
    verificadoEm: '2026-12-22',
    observacao:
      'Feed oficial existe, mas o portal respondeu 403 à verificação de 22/12/2026; sem forçar coleta, decisões conferidas editorialmente.',
  },
  {
    id: 'sefaz-mg',
    nome: 'SEFAZ-MG — Secretaria de Fazenda de Minas Gerais',
    url: 'https://www.fazenda.mg.gov.br/noticias/',
    coletaAutomatica: true,
    uso: 'Notícia oficial estadual',
    verificadoEm: '2026-12-22',
    observacao:
      'Listagem oficial de notícias coletada automaticamente (HTML, sem RSS), filtrada por termo fiscal.',
  },
  {
    id: 'sefaz-am-noticias',
    nome: 'SEFAZ-AM — Notícias',
    url: 'https://sefaz.am.gov.br/',
    coletaAutomatica: true,
    uso: 'Notícia oficial estadual',
    verificadoEm: '2026-12-24',
    observacao:
      'RSS mencionado em publicação oficial da SEFAZ-AM; atividade do endereço atual depende de validação de acesso, robots.txt e formato pelo monitoramento do Radar.',
  },
  {
    id: 'sefaz-es-noticias',
    nome: 'SEFAZ-ES — Notícias',
    url: 'https://sefaz.es.gov.br/Noticias',
    coletaAutomatica: true,
    uso: 'Notícia oficial estadual',
    verificadoEm: '2026-12-24',
    observacao:
      'Listagem oficial de notícias da SEFAZ-ES; coleta HTML sujeita à validação contínua de robots.txt e seletores.',
  },
  {
    id: 'contagem-fazenda-noticias',
    nome: 'Prefeitura de Contagem — Fazenda',
    url: 'https://portal.contagem.mg.gov.br/portal/noticias/3/1/22/0/0/0',
    coletaAutomatica: true,
    uso: 'Notícia oficial municipal',
    verificadoEm: '2026-12-24',
    observacao:
      'RSS oficial da categoria Fazenda do portal de notícias de Contagem; itens precisam passar pelo filtro fiscal estrito.',
  },
  {
    id: 'pbh-fazenda-noticias',
    nome: 'Prefeitura de Belo Horizonte — Fazenda',
    url: 'https://prefeitura.pbh.gov.br/estrutura-de-governo/fazenda/noticias',
    coletaAutomatica: true,
    uso: 'Notícia oficial municipal',
    verificadoEm: '2026-12-24',
    observacao:
      'Listagem oficial da Secretaria Municipal de Fazenda; coleta HTML sujeita à validação contínua de robots.txt e seletores.',
  },
  {
    id: 'ibge-cnae',
    nome: 'IBGE — CNAE (API pública)',
    url: 'https://servicodados.ibge.gov.br/api/docs/CNAE?versao=2',
    coletaAutomatica: false,
    uso: 'Consulta de atividade econômica',
    verificadoEm: '2026-12-22',
    observacao:
      'API pública oficial usada na ferramenta Consulta CNAE; sem dado pessoal e sem consulta de CNPJ.',
  },
  {
    id: 'agencia-brasil-economia',
    nome: 'Agência Brasil — Economia',
    url: 'https://agenciabrasil.ebc.com.br/economia',
    coletaAutomatica: true,
    naturezaFonte: 'analise_jornalistica',
    observacao:
      'Fonte jornalística complementar via RSS; não é órgão normativo e não confirma obrigação tributária por si só.',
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

export interface StatusMotorRadar {
  habilitada: boolean;
  verificacaoAtiva: boolean;
  motivo?: string;
}

export interface ProposicaoFiscalCamara {
  id: number;
  rotulo: string;
  ementa: string;
  dataApresentacao: string;
  natureza: 'proposta-em-tramitacao';
  urlOficial: string;
}

export interface BlocoProposicoesCamara {
  atualizadoEm: string | null;
  fonte: string;
  natureza: 'proposta-em-tramitacao';
  itens: ProposicaoFiscalCamara[];
}

export interface StatusRadar {
  versao: number;
  ultimaTentativa: string | null;
  ultimaExecucaoOk: string | null;
  ultimaExecucaoParcial?: string | null;
  statusExecucao?: 'completa' | 'parcial' | 'falha';
  fontesAtivas?: number;
  fontesOk?: number;
  fontesFalhas?: string[];
  /** Itens únicos no estado de deduplicação; não é o total exibido no site. */
  itensDeduplicados: number;
  totalNovos: number;
  motor?: string;
  geracaoExterna?: boolean;
  ia?: StatusMotorRadar;
  fontes: StatusFonte[];
  proposicoesFiscaisCamara?: BlocoProposicoesCamara;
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
  ultimaCompleta: string | null;
  horasDesde: number | null;
  desatualizado: boolean;
  nuncaAtualizado: boolean;
  parcial: boolean;
} {
  const ultimaCompleta = statusRadar.ultimaExecucaoOk ?? null;
  const parcial = statusRadar.statusExecucao === 'parcial' || statusRadar.statusExecucao === 'falha';
  const ultima = parcial
    ? statusRadar.ultimaTentativa ?? statusRadar.ultimaExecucaoParcial ?? ultimaCompleta
    : ultimaCompleta ?? statusRadar.ultimaTentativa ?? null;
  const referenciaFrescor = ultimaCompleta ?? ultima;
  if (!referenciaFrescor) {
    return { ultima: null, ultimaCompleta, horasDesde: null, desatualizado: true, nuncaAtualizado: true, parcial };
  }
  const horas = (agora.getTime() - new Date(referenciaFrescor).getTime()) / 3_600_000;
  return {
    ultima,
    ultimaCompleta,
    horasDesde: horas,
    desatualizado: !ultimaCompleta || horas > site.radar.atrasoAlertaHoras,
    nuncaAtualizado: false,
    parcial,
  };
}

export function rotuloCategoria(categoria: string): string {
  return categoria;
}
