/** URLs de coleta de uma fonte, com fallback de ano anterior quando configurado.
 * Listagens filtradas pelo ano corrente (ex.: SEFAZ-MG) ficam vazias na virada
 * do ano; sem fallback a fonte parece indisponível mesmo respondendo. */
export function urlsFonte(fonte, agora = new Date()) {
  const urls = [fonte.url];
  if (fonte.fallbackAnoAnterior) {
    const url = new URL(fonte.url);
    url.searchParams.set('ano', String(agora.getFullYear() - 1));
    urls.push(url.toString());
  }
  return urls;
}
