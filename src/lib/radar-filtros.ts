/**
 * Regras puras do Radar acionável: filtros combinados, preferências locais
 * ("Meu Radar"), itens salvos e relacionadas por tema.
 * Nada aqui acessa DOM, rede ou backend — tudo é testável e roda no build/cliente.
 */

export const CHAVE_MEU_RADAR = 'wlf-radar-meu-radar-v1';
export const CHAVE_SALVOS = 'wlf-radar-salvos-v1';

export const REGIMES_TRIBUTARIOS = [
  'Simples Nacional',
  'MEI',
  'Lucro Presumido',
  'Lucro Real',
] as const;

export const PERIODOS_PERMITIDOS = [0, 7, 30, 90, 365] as const;

/** Define se um público deve abrir o filtro de regime/enquadramento ou de atividade. */
export function parametroFiltroPublicoRadar(valor: string): 'regime' | 'afetado' {
  return (REGIMES_TRIBUTARIOS as readonly string[]).includes(valor) ? 'regime' : 'afetado';
}

export const NATUREZAS_RADAR = ['oficiais', 'analises', 'todas'] as const;
export type FiltroNaturezaRadar = (typeof NATUREZAS_RADAR)[number];

export interface ItemRadarFiltravel {
  id: string;
  categoria: string;
  relevancia: string;
  naturezaFonte?: string | null;
  data?: string | null;
  busca?: string | null;
  afetados?: readonly string[] | null;
  prazo?: boolean;
  acao?: boolean;
}

export interface FiltrosRadar {
  busca: string;
  categoria: string;
  relevancia: string;
  /** 'oficiais' é o padrão; 'analises' mostra só análises complementares. */
  natureza?: FiltroNaturezaRadar;
  periodoDias: number;
  afetado: string;
  regime: string;
  comPrazo: boolean;
  exigeAcao: boolean;
  apenasSalvos: boolean;
  salvos: readonly string[];
}

export const FILTROS_PADRAO: FiltrosRadar = {
  busca: '',
  categoria: 'todas',
  relevancia: 'todas',
  natureza: 'oficiais',
  periodoDias: 0,
  afetado: '',
  regime: '',
  comPrazo: false,
  exigeAcao: false,
  apenasSalvos: false,
  salvos: [],
};

export function naturezaRadarValida(valor: unknown): FiltroNaturezaRadar {
  return typeof valor === 'string' && (NATUREZAS_RADAR as readonly string[]).includes(valor)
    ? (valor as FiltroNaturezaRadar)
    : 'oficiais';
}

export function normalizarTexto(texto: string | null | undefined): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Verifica se um item atende simultaneamente a todos os filtros ativos.
 */
export function correspondeFiltros(
  item: ItemRadarFiltravel,
  filtros: Partial<FiltrosRadar>,
  agora: number = Date.now(),
): boolean {
  const f = { ...FILTROS_PADRAO, ...filtros };
  const busca = normalizarTexto(f.busca);
  if (busca && !normalizarTexto(item.busca ?? '').includes(busca)) return false;

  if (f.categoria !== 'todas' && item.categoria !== f.categoria) return false;
  if (f.relevancia !== 'todas' && item.relevancia !== f.relevancia) return false;

  const natureza = f.natureza ?? 'oficiais';
  const itemEhOficial = (item.naturezaFonte ?? 'oficial') === 'oficial';
  if (natureza === 'oficiais' && !itemEhOficial) return false;
  if (natureza === 'analises' && itemEhOficial) return false;

  const afetados = item.afetados ?? [];
  if (f.afetado && !afetados.includes(f.afetado)) return false;
  if (f.regime && !afetados.includes(f.regime)) return false;
  if (f.comPrazo && !item.prazo) return false;
  if (f.exigeAcao && !item.acao) return false;

  if (f.periodoDias > 0) {
    const data = item.data ? Date.parse(item.data) : 0;
    const limite = agora - f.periodoDias * 24 * 60 * 60 * 1000;
    if (!(data > 0 && data >= limite)) return false;
  }

  if (f.apenasSalvos && !f.salvos.includes(item.id)) return false;
  return true;
}

export interface PreferenciasMeuRadar {
  versao: 1;
  atualizadoEm: string;
  categoria: string;
  relevancia: string;
  /** Campo aditivo: preferências antigas sem ele são lidas como 'oficiais'. */
  natureza: FiltroNaturezaRadar;
  periodoDias: number;
  afetado: string;
  regime: string;
  comPrazo: boolean;
  exigeAcao: boolean;
}

function textoLimitado(valor: unknown, padrao = '', max = 120): string {
  if (typeof valor !== 'string') return padrao;
  const limpo = valor.trim().slice(0, max);
  return limpo || padrao;
}

function periodoValido(valor: unknown): number {
  const numero = Number(valor);
  return (PERIODOS_PERMITIDOS as readonly number[]).includes(numero) ? numero : 0;
}

export function criarPreferenciasMeuRadar(
  filtros: Partial<FiltrosRadar>,
  agora: string = new Date().toISOString(),
): PreferenciasMeuRadar {
  return {
    versao: 1,
    atualizadoEm: agora,
    categoria: textoLimitado(filtros.categoria, 'todas'),
    relevancia: textoLimitado(filtros.relevancia, 'todas'),
    natureza: naturezaRadarValida(filtros.natureza),
    periodoDias: periodoValido(filtros.periodoDias),
    afetado: textoLimitado(filtros.afetado),
    regime: textoLimitado(filtros.regime),
    comPrazo: Boolean(filtros.comPrazo),
    exigeAcao: Boolean(filtros.exigeAcao),
  };
}

export function parsePreferenciasMeuRadar(raw: string | null): PreferenciasMeuRadar | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const obj = data as Record<string, unknown>;
    if (obj.versao !== 1) return null;
    return {
      versao: 1,
      atualizadoEm: textoLimitado(obj.atualizadoEm, new Date(0).toISOString(), 40),
      categoria: textoLimitado(obj.categoria, 'todas'),
      relevancia: textoLimitado(obj.relevancia, 'todas'),
      natureza: naturezaRadarValida(obj.natureza),
      periodoDias: periodoValido(obj.periodoDias),
      afetado: textoLimitado(obj.afetado),
      regime: textoLimitado(obj.regime),
      comPrazo: Boolean(obj.comPrazo),
      exigeAcao: Boolean(obj.exigeAcao),
    };
  } catch {
    return null;
  }
}

export function serializarPreferenciasMeuRadar(prefs: PreferenciasMeuRadar): string {
  return JSON.stringify(prefs);
}

export function filtrosComPreferencias(
  filtros: FiltrosRadar,
  prefs: PreferenciasMeuRadar,
): FiltrosRadar {
  return {
    ...filtros,
    categoria: prefs.categoria,
    relevancia: prefs.relevancia,
    natureza: prefs.natureza,
    periodoDias: prefs.periodoDias,
    afetado: prefs.afetado,
    regime: prefs.regime,
    comPrazo: prefs.comPrazo,
    exigeAcao: prefs.exigeAcao,
  };
}

export function parseSalvos(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const vistos = new Set<string>();
    const ids: string[] = [];
    for (const valor of data) {
      if (typeof valor !== 'string') continue;
      const id = valor.trim().slice(0, 160);
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      ids.push(id);
      if (ids.length >= 500) break;
    }
    return ids;
  } catch {
    return [];
  }
}

export function serializarSalvos(ids: readonly string[]): string {
  return JSON.stringify([...new Set(ids)].slice(0, 500));
}

export function alternarSalvo(ids: readonly string[], id: string): string[] {
  const alvo = id.trim();
  if (!alvo) return [...ids];
  return ids.includes(alvo)
    ? ids.filter((item) => item !== alvo)
    : [...ids, alvo].slice(-500);
}

export interface NoticiaRelacionavel {
  id: string;
  titulo: string;
  resumo: string;
  categoria: string;
  quemAfetado?: readonly string[] | null;
  publicadoEm?: string | null;
  coletadoEm?: string | null;
}

const PALAVRAS_VAZIAS = new Set([
  'aos', 'aqui', 'apos', 'ainda', 'alem', 'antara', 'antes', 'aquele', 'aquela',
  'aquilo', 'como', 'com', 'contra', 'cujo', 'cuja', 'das', 'dos', 'desde',
  'desta', 'deste', 'disso', 'dessa', 'desse', 'entre', 'essa', 'esse', 'esta',
  'este', 'isso', 'isto', 'mais', 'menos', 'mesmo', 'muito', 'nao', 'nem',
  'novo', 'nova', 'novos', 'novas', 'onde', 'para', 'pela', 'pelo', 'pelos',
  'pelas', 'pode', 'podem', 'por', 'porque', 'qual', 'quais', 'quando', 'que',
  'seu', 'sua', 'seus', 'suas', 'sem', 'ser', 'sera', 'sao', 'sobre', 'tambem',
  'teve', 'tem', 'ter', 'uma', 'umas', 'uns', 'foi', 'foram', 'serao', 'entre',
]);

function termosRelevantes(texto: string): Set<string> {
  const termos = new Set<string>();
  for (const termo of normalizarTexto(texto).match(/[a-z0-9]{3,}/g) ?? []) {
    if (!PALAVRAS_VAZIAS.has(termo)) termos.add(termo);
  }
  return termos;
}

/**
 * Pontua duas notícias pelo que elas têm em comum: categoria, público afetado
 * e termos do título/resumo. Categoria sozinha garante um piso mínimo.
 */
export function pontuarRelacionada(
  base: NoticiaRelacionavel,
  candidata: NoticiaRelacionavel,
): number {
  if (base.id === candidata.id) return -1;
  let pontos = 0;
  if (base.categoria === candidata.categoria) pontos += 2;

  const afetadosBase = new Set((base.quemAfetado ?? []).map(normalizarTexto));
  for (const afetado of candidata.quemAfetado ?? []) {
    if (afetadosBase.has(normalizarTexto(afetado))) pontos += 3;
  }

  const termosBase = termosRelevantes(`${base.titulo} ${base.resumo}`);
  const termosCandidata = termosRelevantes(`${candidata.titulo} ${candidata.resumo}`);
  let comuns = 0;
  for (const termo of termosBase) {
    if (termosCandidata.has(termo)) comuns += 1;
  }
  pontos += Math.min(comuns, 6);
  return pontos;
}

function dataNoticia(noticia: NoticiaRelacionavel): number {
  return Date.parse(noticia.publicadoEm ?? noticia.coletadoEm ?? '') || 0;
}

export function selecionarRelacionadas<T extends NoticiaRelacionavel>(
  base: NoticiaRelacionavel,
  candidatas: readonly T[],
  limite = 3,
): T[] {
  return candidatas
    .map((noticia) => ({ noticia, pontos: pontuarRelacionada(base, noticia) }))
    .filter(({ pontos }) => pontos > 0)
    .sort(
      (a, b) =>
        b.pontos - a.pontos || dataNoticia(b.noticia) - dataNoticia(a.noticia),
    )
    .slice(0, Math.max(0, limite))
    .map(({ noticia }) => noticia);
}
