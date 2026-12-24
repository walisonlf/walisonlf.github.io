/**
 * Paginação da lista do Radar Tributário.
 *
 * A página inicial do Radar renderiza só a primeira página de publicações
 * oficiais. O restante do acervo fica em fragmentos estáticos
 * (/radar-tributario/fragmentos/<n>/, noindex e fora do sitemap) carregados
 * sob demanda quando o visitante pede mais itens ou usa filtros — assim o
 * HTML inicial não carrega todos os cards, sem perder busca nem filtros.
 */

/** Publicações oficiais exibidas na abertura do Radar. */
export const PAGINA_INICIAL_RADAR = 12;

/** Cards por fragmento carregado sob demanda. */
export const TAMANHO_FRAGMENTO_RADAR = 24;

// Item superado por fato posterior (ex.: proposta de acordo antes da
// homologação) não abre o Radar: perde 10 dias na ordenação, sem sumir.
const SUPERADO = /preparam acordo|vai propor|propor ao stf adiar/i;

export interface NoticiaOrdenavel {
  id: string;
  data: { titulo?: string | null; publicadoEm?: string | null; coletadoEm: string };
}

function pesoData(noticia: NoticiaOrdenavel): number {
  const base = Date.parse(noticia.data.publicadoEm ?? noticia.data.coletadoEm);
  return base - (SUPERADO.test(noticia.data.titulo ?? '') ? 10 * 24 * 60 * 60 * 1000 : 0);
}

/** Ordena por data real de publicação (superados rebaixados), sem mutar a entrada. */
export function ordenarNoticiasRadar<T extends NoticiaOrdenavel>(noticias: readonly T[]): T[] {
  return [...noticias].sort((a, b) => pesoData(b) - pesoData(a));
}

/**
 * Divide o acervo entre a página inicial (primeiras oficiais) e os
 * fragmentos sob demanda (todo o restante, na ordem do Radar).
 */
export function paginarRadar<T extends NoticiaOrdenavel>(
  noticiasOrdenadas: readonly T[],
  ehOficial: (noticia: T) => boolean,
): { iniciais: T[]; fragmentos: T[][] } {
  const iniciais = noticiasOrdenadas.filter(ehOficial).slice(0, PAGINA_INICIAL_RADAR);
  const idsIniciais = new Set(iniciais.map((noticia) => noticia.id));
  const restantes = noticiasOrdenadas.filter((noticia) => !idsIniciais.has(noticia.id));
  const fragmentos: T[][] = [];
  for (let i = 0; i < restantes.length; i += TAMANHO_FRAGMENTO_RADAR) {
    fragmentos.push(restantes.slice(i, i + TAMANHO_FRAGMENTO_RADAR));
  }
  return { iniciais, fragmentos };
}
