/**
 * Fonte única do domínio de publicação.
 * Mude SITE_URL no ambiente (ou o fallback abaixo) e todo o site acompanha:
 * canônicas, sitemap, robots, Open Graph e dados estruturados.
 */
export const SITE_URL_FALLBACK = 'https://wlfsolucoesfiscais.online';

/** Remove barras finais para evitar URLs com barra duplicada. */
export function normalizarUrl(valor) {
  return String(valor ?? '').trim().replace(/\/+$/, '');
}

/** Domínio efetivo: SITE_URL quando definido, senão o fallback. */
export function resolverSiteUrl(valor = process.env.SITE_URL) {
  return normalizarUrl(valor || SITE_URL_FALLBACK);
}
