/**
 * Relação entre temas (hubs e guias), publicações do Radar e eventos do calendário.
 * Funções puras: a mesma regra é usada nas páginas estáticas e nos testes.
 */

export interface TemaConteudo {
  categorias?: readonly string[];
  termos?: readonly string[];
}

export interface NoticiaRelacionavel {
  id: string;
  titulo: string;
  categoria: string;
  resumo?: string;
  resumoOficial?: string;
  oQueMudou?: string;
  acaoSugerida?: string;
  prazo?: string | null;
  publicadoEm?: string | null;
  coletadoEm?: string;
  fonte?: string;
  orgao?: string;
}

export interface EventoRelacionavel {
  id: string;
  data: string;
  titulo: string;
  descricao: string;
  categoria: string;
  status?: string;
}

export function normalizarTextoConteudo(texto: string | null | undefined): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Confere presença de termo inteiro (palavra ou expressão) no texto normalizado. */
export function contemTermo(texto: string | null | undefined, termo: string): boolean {
  const alvo = normalizarTextoConteudo(texto);
  const buscado = normalizarTextoConteudo(termo);
  if (!alvo || !buscado) return false;
  return ` ${alvo} `.includes(` ${buscado} `);
}

export function categoriaCombina(categoria: string, tema: TemaConteudo): boolean {
  const alvo = normalizarTextoConteudo(categoria);
  return (tema.categorias ?? []).some((item) => normalizarTextoConteudo(item) === alvo);
}

export function textoCombinaTema(texto: string, tema: TemaConteudo): boolean {
  return (tema.termos ?? []).some((termo) => contemTermo(texto, termo));
}

function textoNoticia(noticia: NoticiaRelacionavel): string {
  return [
    noticia.titulo,
    noticia.categoria,
    noticia.resumo ?? '',
    noticia.resumoOficial ?? '',
    noticia.oQueMudou ?? '',
    noticia.acaoSugerida ?? '',
  ].join(' ');
}

/**
 * Quando o tema declara termos, eles são o critério: a categoria sozinha
 * (ex.: "CBS") não puxa publicação genérica para um guia específico.
 * Sem termos declarados, a categoria continua valendo como critério.
 */
export function noticiaCombinaTema(noticia: NoticiaRelacionavel, tema: TemaConteudo): boolean {
  if ((tema.termos ?? []).length > 0) return textoCombinaTema(textoNoticia(noticia), tema);
  return categoriaCombina(noticia.categoria, tema);
}

/** Força do tema: termo no título pesa mais que no corpo; categoria desempata. */
export function pontuacaoNoticiaTema(noticia: NoticiaRelacionavel, tema: TemaConteudo): number {
  let pontos = categoriaCombina(noticia.categoria, tema) ? 2 : 0;
  for (const termo of tema.termos ?? []) {
    if (contemTermo(noticia.titulo, termo)) pontos += 3;
    else if (contemTermo(textoNoticia(noticia), termo)) pontos += 1;
  }
  return pontos;
}

export function dataNoticiaOrdenacao(noticia: NoticiaRelacionavel): number {
  // Se a data de publicação existir mas estiver malformada, tenta a coleta.
  for (const data of [noticia.publicadoEm, noticia.coletadoEm]) {
    if (!data) continue;
    const valor = Date.parse(data);
    if (Number.isFinite(valor)) return valor;
  }
  return 0;
}

export function ordenarNoticiasPorData<T extends NoticiaRelacionavel>(noticias: readonly T[]): T[] {
  return [...noticias].sort(
    (a, b) => dataNoticiaOrdenacao(b) - dataNoticiaOrdenacao(a) || a.id.localeCompare(b.id),
  );
}

export function noticiasRelacionadas<T extends NoticiaRelacionavel>(
  noticias: readonly T[],
  tema: TemaConteudo,
  limite = 6,
): T[] {
  return noticias
    .filter((noticia) => noticiaCombinaTema(noticia, tema))
    .sort(
      (a, b) =>
        pontuacaoNoticiaTema(b, tema) - pontuacaoNoticiaTema(a, tema) ||
        dataNoticiaOrdenacao(b) - dataNoticiaOrdenacao(a) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, Math.max(0, limite));
}

export function eventoCombinaTema(evento: EventoRelacionavel, tema: TemaConteudo): boolean {
  if ((tema.termos ?? []).length > 0) {
    const texto = [evento.titulo, evento.descricao, evento.categoria].join(' ');
    return textoCombinaTema(texto, tema);
  }
  return categoriaCombina(evento.categoria, tema);
}

export interface OpcoesEventosRelacionados {
  limite?: number;
  /** Data mínima AAAA-MM-DD; eventos anteriores são descartados. */
  somenteAPartirDe?: string;
}

export function eventosRelacionados<T extends EventoRelacionavel>(
  eventos: readonly T[],
  tema: TemaConteudo,
  opcoes: OpcoesEventosRelacionados = {},
): T[] {
  const { limite = 4, somenteAPartirDe } = opcoes;
  return eventos
    .filter((evento) => eventoCombinaTema(evento, tema))
    .filter((evento) => !somenteAPartirDe || evento.data >= somenteAPartirDe)
    .sort(
      (a, b) =>
        a.data.localeCompare(b.data) ||
        a.titulo.localeCompare(b.titulo, 'pt-BR') ||
        a.id.localeCompare(b.id),
    )
    .slice(0, Math.max(0, limite));
}
