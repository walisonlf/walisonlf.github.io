/**
 * APIs públicas com uso fiscal claro — camada pura e testável.
 *
 * Escopo (decisão de Walison, 22/12/2026): somente área fiscal.
 * - Feriados nacionais: apoio ao calendário de obrigações (vencimento).
 * - Câmara dos Deputados (Dados Abertos): proposições fiscais em tramitação,
 *   coletadas server-side pelo Radar (a API não envia CORS para o navegador;
 *   ver radar/lib/camara-proposicoes.mjs). As funções puras abaixo espelham
 *   o coletor para teste e exibição. Proposta NÃO é norma aprovada.
 * Fora do escopo: índice/câmbio solto, localidades genéricas, CNPJ/CEP/bancos.
 *
 * Nenhuma função aqui envia dado pessoal: as URLs são fixas e só carregam
 * ano ou palavra-chave fiscal pública. Sem chave, sem segredo no navegador.
 */

export type CategoriaFeriado =
  | 'feriado-nacional'
  | 'ponto-facultativo-federal'
  | 'data-religiosa';

export interface FeriadoFiscal {
  /** ISO yyyy-mm-dd */
  data: string;
  nome: string;
  categoria: CategoriaFeriado;
  /** Como tratar no vencimento — nunca desloca prazo sozinho. */
  notaVencimento: string;
}

const NOTA_FERIADO =
  'Feriado nacional: confira na Agenda Tributária oficial se o vencimento do mês foi antecipado ou prorrogado.';
const NOTA_FACULTATIVO =
  'Ponto facultativo federal (não é feriado nacional): bancos e repartições podem fechar; confira a Agenda Tributária oficial do mês.';
const NOTA_RELIGIOSA =
  'Data religiosa em domingo ou sem efeito de dia útil bancário: não altera vencimento por si só.';

/** Páscoa pelo Computus gregoriano (algoritmo de Meeus/Jones/Butcher). */
export function domingoDePascoa(ano: number): string {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(ano, mes, dia);
}

function iso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function somarDias(dataIso: string, dias: number): string {
  const [ano = 1970, mes = 1, dia = 1] = dataIso.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return data.toISOString().slice(0, 10);
}

/**
 * Fallback embutido, calculado da legislação federal — usado quando a API
 * cai e para conferir a API. A BrasilAPI classifica Carnaval, Páscoa e
 * Corpus Christi como "national" (verificado em 22/12/2026); essa
 * classificação NÃO é usada aqui.
 *
 * Feriados nacionais fixos: Lei nº 662/1949 (redação da Lei nº 10.607/2002),
 * Lei nº 6.802/1980 (12/10) e Lei nº 14.759/2023 (20/11).
 * Sexta-feira Santa: feriado religioso/bancário nacional na prática do
 * calendário de vencimentos — marcado como feriado nacional com nota.
 * Carnaval (seg/ter) e Corpus Christi: ponto facultativo federal anual,
 * não feriado nacional. Páscoa: domingo, sem efeito de vencimento.
 * Feriados estaduais e municipais NÃO entram: a página deve avisar.
 */
export function feriadosFiscaisDoAno(ano: number): FeriadoFiscal[] {
  if (!Number.isInteger(ano) || ano < 2024 || ano > 2100) return [];
  const pascoa = domingoDePascoa(ano);
  const fixos: Array<[string, string]> = [
    [iso(ano, 1, 1), 'Confraternização Universal'],
    [iso(ano, 4, 21), 'Tiradentes'],
    [iso(ano, 5, 1), 'Dia do Trabalhador'],
    [iso(ano, 9, 7), 'Independência do Brasil'],
    [iso(ano, 10, 12), 'Nossa Senhora Aparecida'],
    [iso(ano, 11, 2), 'Finados'],
    [iso(ano, 11, 15), 'Proclamação da República'],
    [iso(ano, 11, 20), 'Dia Nacional de Zumbi e da Consciência Negra'],
    [iso(ano, 12, 25), 'Natal'],
  ];
  const lista: FeriadoFiscal[] = [
    ...fixos.map(([data, nome]) => ({
      data,
      nome,
      categoria: 'feriado-nacional' as const,
      notaVencimento: NOTA_FERIADO,
    })),
    {
      data: somarDias(pascoa, -48),
      nome: 'Carnaval (segunda-feira)',
      categoria: 'ponto-facultativo-federal',
      notaVencimento: NOTA_FACULTATIVO,
    },
    {
      data: somarDias(pascoa, -47),
      nome: 'Carnaval (terça-feira)',
      categoria: 'ponto-facultativo-federal',
      notaVencimento: NOTA_FACULTATIVO,
    },
    {
      data: somarDias(pascoa, -2),
      nome: 'Sexta-feira Santa',
      categoria: 'feriado-nacional',
      notaVencimento: NOTA_FERIADO,
    },
    {
      data: pascoa,
      nome: 'Páscoa',
      categoria: 'data-religiosa',
      notaVencimento: NOTA_RELIGIOSA,
    },
    {
      data: somarDias(pascoa, 60),
      nome: 'Corpus Christi',
      categoria: 'ponto-facultativo-federal',
      notaVencimento: NOTA_FACULTATIVO,
    },
  ];
  return lista.sort((x, y) => x.data.localeCompare(y.data));
}

/** URL fixa da BrasilAPI (comunidade, não oficial): só o ano vai na URL. */
export function urlFeriadosBrasilApi(ano: number): string {
  if (!Number.isInteger(ano) || ano < 2024 || ano > 2100) {
    throw new Error('Ano fora do intervalo suportado.');
  }
  return `https://brasilapi.com.br/api/feriados/v1/${ano}`;
}

/**
 * Confere a resposta da BrasilAPI contra o fallback legal.
 * Retorna as datas divergentes; a exibição usa SEMPRE o fallback legal
 * (fonte primária é a lei), a API serve de conferência/atualização.
 */
export function divergenciasFeriadosApi(
  resposta: unknown,
  ano: number,
): string[] {
  if (!Array.isArray(resposta)) return ['resposta-invalida'];
  const datasApi = new Set(
    resposta
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null,
      )
      .map((item) => String(item.date ?? ''))
      .filter((data) => /^\d{4}-\d{2}-\d{2}$/.test(data)),
  );
  const esperadas = new Set(feriadosFiscaisDoAno(ano).map((f) => f.data));
  const divergentes = [
    ...[...esperadas].filter((data) => !datasApi.has(data)),
    ...[...datasApi].filter((data) => !esperadas.has(data)),
  ];
  return divergentes.sort();
}

/* ------------------------------------------------------------------ */
/* Câmara dos Deputados — Dados Abertos (proposições fiscais)          */
/* ------------------------------------------------------------------ */

export const PALAVRAS_FISCAIS_CAMARA = [
  'reforma tributária',
  'IBS',
  'CBS',
  'imposto seletivo',
] as const;

export interface ProposicaoFiscalCamara {
  id: number;
  rotulo: string; // ex.: "PL 1234/2026"
  ementa: string;
  dataApresentacao: string;
  /** Sempre proposta em tramitação — nunca norma aprovada. */
  natureza: 'proposta-em-tramitacao';
  urlOficial: string;
}

export function urlProposicoesFiscaisCamara(
  palavraChave: string,
  itens = 10,
): string {
  const palavra = (PALAVRAS_FISCAIS_CAMARA as readonly string[]).includes(
    palavraChave,
  )
    ? palavraChave
    : 'reforma tributária';
  const limite = Math.min(20, Math.max(1, Math.floor(itens) || 10));
  const params = new URLSearchParams({
    keywords: palavra,
    itens: String(limite),
    ordem: 'DESC',
    ordenarPor: 'id',
  });
  return `https://dadosabertos.camara.leg.br/api/v2/proposicoes?${params}`;
}

export function lerProposicoesCamara(
  resposta: unknown,
): ProposicaoFiscalCamara[] {
  if (typeof resposta !== 'object' || resposta === null) return [];
  const dados = (resposta as Record<string, unknown>).dados;
  if (!Array.isArray(dados)) return [];
  const proposicoes: ProposicaoFiscalCamara[] = [];
  for (const item of dados) {
    if (typeof item !== 'object' || item === null) continue;
    const registro = item as Record<string, unknown>;
    const id = Number(registro.id);
    const sigla = String(registro.siglaTipo ?? '').trim();
    const numero = Number(registro.numero);
    const ano = Number(registro.ano);
    const ementa = String(registro.ementa ?? '').trim();
    if (!Number.isInteger(id) || id <= 0 || !sigla || !ementa) continue;
    proposicoes.push({
      id,
      rotulo:
        Number.isInteger(numero) && Number.isInteger(ano)
          ? `${sigla} ${numero}/${ano}`
          : sigla,
      ementa: ementa.slice(0, 400),
      dataApresentacao: String(registro.dataApresentacao ?? '').slice(0, 10),
      natureza: 'proposta-em-tramitacao',
      urlOficial: `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${id}`,
    });
  }
  return proposicoes;
}

/* ------------------------------------------------------------------ */
/* Fetch com timeout + cache em memória (stale-if-error)               */
/* ------------------------------------------------------------------ */

export interface ResultadoApiPublica<T> {
  dados: T;
  origem: 'api' | 'cache' | 'cache-vencido';
  obtidoEm: string;
}

const cacheMemoria = new Map<
  string,
  { dados: unknown; obtidoEmMs: number }
>();

/**
 * Busca JSON de URL fixa com timeout e cache em memória.
 * Se a API cair, devolve o cache vencido em vez de quebrar a página.
 * Sem cache e sem API, lança — quem chama exibe o fallback embutido.
 * Nada é persistido no navegador e nenhum dado do visitante é enviado.
 */
export async function buscarJsonComCache<T>(
  url: string,
  opcoes: {
    ttlMs: number;
    timeoutMs?: number;
    validar: (resposta: unknown) => T | null;
    agoraMs?: number;
    fetchFn?: typeof fetch;
  },
): Promise<ResultadoApiPublica<T>> {
  const agora = opcoes.agoraMs ?? Date.now();
  const emCache = cacheMemoria.get(url);
  if (emCache && agora - emCache.obtidoEmMs < opcoes.ttlMs) {
    const dados = opcoes.validar(emCache.dados);
    if (dados !== null) {
      return {
        dados,
        origem: 'cache',
        obtidoEm: new Date(emCache.obtidoEmMs).toISOString(),
      };
    }
  }
  try {
    const fetchFn = opcoes.fetchFn ?? fetch;
    const resposta = await fetchFn(url, {
      signal: AbortSignal.timeout(opcoes.timeoutMs ?? 8000),
      headers: { accept: 'application/json' },
    });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const json: unknown = await resposta.json();
    const dados = opcoes.validar(json);
    if (dados === null) throw new Error('Resposta fora do formato esperado.');
    cacheMemoria.set(url, { dados: json, obtidoEmMs: agora });
    return { dados, origem: 'api', obtidoEm: new Date(agora).toISOString() };
  } catch (erro) {
    if (emCache) {
      const dados = opcoes.validar(emCache.dados);
      if (dados !== null) {
        return {
          dados,
          origem: 'cache-vencido',
          obtidoEm: new Date(emCache.obtidoEmMs).toISOString(),
        };
      }
    }
    throw erro;
  }
}

/* ------------------------------------------------------------------ */
/* NCM — JSON oficial do Portal Único Siscomex (sem chave)             */
/* ------------------------------------------------------------------ */

export const URL_NCM_SISCOMEX_JSON =
  'https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json';

export interface BaseNcmSiscomex {
  codigos: string[];
  vigenciaTexto: string;
  ato: string;
  totalCodigos: number;
}

/**
 * Lê o JSON público oficial da NCM. Exige lista plausível (>= 9.000 códigos
 * de 8 dígitos) para nunca trocar a base local por resposta parcial.
 * Existência do código não confirma classificação nem incidência IBS/CBS/IS.
 */
export function lerBaseNcmSiscomex(resposta: unknown): BaseNcmSiscomex | null {
  if (!resposta || typeof resposta !== 'object' || Array.isArray(resposta)) return null;
  const dados = resposta as Record<string, unknown>;
  const lista = dados.Nomenclaturas;
  const vigenciaTexto =
    typeof dados.Data_Ultima_Atualizacao_NCM === 'string'
      ? dados.Data_Ultima_Atualizacao_NCM.trim()
      : '';
  const ato = typeof dados.Ato === 'string' ? dados.Ato.trim() : '';
  if (!Array.isArray(lista) || !vigenciaTexto || !ato) return null;
  const codigos = new Set<string>();
  for (const item of lista) {
    const bruto =
      item && typeof item === 'object'
        ? (item as Record<string, unknown>).Codigo
        : null;
    if (typeof bruto !== 'string') continue;
    const digitos = bruto.replace(/\D+/g, '');
    if (digitos.length === 8) codigos.add(digitos);
  }
  if (codigos.size < 9000) return null;
  const ordenados = [...codigos].sort();
  return { codigos: ordenados, vigenciaTexto, ato, totalCodigos: ordenados.length };
}

/* ------------------------------------------------------------------ */
/* Banco Central SGS — índices de referência fiscal (sem chave)        */
/* ------------------------------------------------------------------ */

export interface SerieBcbFiscal {
  codigo: 11 | 12 | 433;
  nome: string;
  unidade: string;
  usoFiscal: string;
}

export const SERIES_BCB_FISCAIS: SerieBcbFiscal[] = [
  {
    codigo: 11,
    nome: 'SELIC diária',
    unidade: '% ao dia',
    usoFiscal: 'referência de juros em débitos e créditos fiscais federais',
  },
  {
    codigo: 433,
    nome: 'IPCA — variação mensal',
    unidade: '% no mês',
    usoFiscal: 'referência de atualização monetária quando a norma prevê IPCA',
  },
  {
    codigo: 12,
    nome: 'CDI diário',
    unidade: '% ao dia',
    usoFiscal: 'referência contratual comum em parcelamentos e financiamentos',
  },
];

export function urlSerieBcbSgs(codigo: number): string {
  if (!SERIES_BCB_FISCAIS.some((serie) => serie.codigo === codigo)) {
    throw new Error(`Série BCB fora da lista fiscal permitida: ${codigo}`);
  }
  return `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${codigo}/dados/ultimos/1?formato=json`;
}

export interface ValorSerieBcb {
  dataReferencia: string;
  valor: number;
}

export function lerUltimoValorBcb(resposta: unknown): ValorSerieBcb | null {
  if (!Array.isArray(resposta) || resposta.length === 0) return null;
  const ultimo = resposta[resposta.length - 1] as Record<string, unknown> | null;
  if (!ultimo || typeof ultimo !== 'object') return null;
  const data = typeof ultimo.data === 'string' ? ultimo.data.trim() : '';
  const valor =
    typeof ultimo.valor === 'string' || typeof ultimo.valor === 'number'
      ? Number(String(ultimo.valor).replace(',', '.'))
      : NaN;
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(data) || !Number.isFinite(valor)) return null;
  return { dataReferencia: data, valor };
}
