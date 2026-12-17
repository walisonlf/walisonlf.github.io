/**
 * Pesquisa externa sem chave: DuckDuckGo HTML, filtrando resultados para fontes
 * públicas oficiais brasileiras. O conteúdo retornado é tratado como dado não confiável.
 */
const DOMINIOS_OFICIAIS = [
  'gov.br', 'planalto.gov.br', 'confaz.fazenda.gov.br',
  'sped.rfb.gov.br', 'in.gov.br', 'www8.receita.fazenda.gov.br',
];
function decodificarHtml(valor) {
  return String(valor ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}
function textoLimpo(valor) {
  return decodificarHtml(String(valor ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ').trim().slice(0, 1100);
}
function urlOficial(href) {
  try {
    const url = new URL(decodificarHtml(href), 'https://duckduckgo.com');
    const final = new URL(url.searchParams.get('uddg') || url.href);
    if (final.protocol !== 'https:') return null;
    const host = final.hostname.toLowerCase();
    if (!DOMINIOS_OFICIAIS.some((dominio) => host === dominio || host.endsWith('.' + dominio))) return null;
    return final.href;
  } catch { return null; }
}
export async function pesquisarFontesOficiais(pergunta, fetchImpl = fetch) {
  const consulta = pergunta + ' legislação tributária Receita Federal IBS CBS (site:gov.br OR site:planalto.gov.br OR site:confaz.fazenda.gov.br OR site:sped.rfb.gov.br OR site:in.gov.br)';
  const url = new URL('https://html.duckduckgo.com/html/');
  url.searchParams.set('q', consulta);
  const resposta = await fetchImpl(url.href, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; WLFAssistenteFiscal/1.0)' },
    signal: AbortSignal.timeout(8500),
  });
  if (!resposta.ok) throw new Error('busca_indisponivel');
  const html = await resposta.text();
  const resultados = [];
  const anchors = [...html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  for (const match of anchors) {
    const href = urlOficial(match[1]);
    if (!href || resultados.some((item) => item.fonteUrl === href)) continue;
    const trecho = html.slice(match.index, match.index + 2600);
    const snippetMatch = trecho.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/[^>]+>/i);
    const titulo = textoLimpo(match[2]);
    const resumo = textoLimpo(snippetMatch?.[1] ?? '');
    if (!titulo || resumo.length < 35) continue;
    resultados.push({
      id: 'web-' + (resultados.length + 1), titulo, texto: resumo, tipo: 'legislacao',
      data: new Date().toISOString().slice(0, 10),
      fonteNome: new URL(href).hostname, fonteUrl: href,
    });
    if (resultados.length >= 4) break;
  }
  return resultados;
}
