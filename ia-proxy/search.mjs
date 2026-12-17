/**
 * Pesquisa externa sem chave: DuckDuckGo HTML, filtrando resultados para
 * fontes oficiais e publicações técnicas reconhecidas. Resultados secundários
 * nunca substituem a legislação e são identificados como material técnico.
 */
const DOMINIOS_OFICIAIS = [
  'gov.br', 'planalto.gov.br', 'confaz.fazenda.gov.br',
  'sped.rfb.gov.br', 'in.gov.br', 'www8.receita.fazenda.gov.br',
];
const DOMINIOS_TECNICOS = [
  'contabeis.com.br', 'conjur.com.br', 'jota.info', 'migalhas.com.br',
  'econeteditora.com.br', 'iob.com.br', 'taxgroup.com.br',
  'portaltributario.com.br',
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
function classificarUrl(href) {
  try {
    const url = new URL(decodificarHtml(href), 'https://duckduckgo.com');
    const final = new URL(url.searchParams.get('uddg') || url.href);
    if (final.protocol !== 'https:') return null;
    const host = final.hostname.toLowerCase();
    if (DOMINIOS_OFICIAIS.some((d) => host === d || host.endsWith('.' + d))) {
      return { url: final.href, oficial: true };
    }
    if (DOMINIOS_TECNICOS.some((d) => host === d || host.endsWith('.' + d))) {
      return { url: final.href, oficial: false };
    }
    return null;
  } catch { return null; }
}
async function enriquecerComConteudo(item, fetchImpl) {
  try {
    const resposta = await fetchImpl(item.fonteUrl, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; WLFAssistenteFiscal/1.0)' },
      signal: AbortSignal.timeout(4500),
    });
    const tipo = resposta.headers.get('content-type') ?? '';
    if (!resposta.ok || !/text\\/html|application\\/xhtml\\+xml/i.test(tipo)) return item;

    const html = await resposta.text();
    const corpo = html
      .replace(/<!--[\\s\\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|header|footer|nav|aside|form|iframe)[^>]*>[\\s\\S]*?<\\/\\1>/gi, ' ')
      .replace(/<br\\s*\\/?>(?=.)/gi, ' ')
      .replace(/<\\/(p|div|li|h[1-6]|article|section|tr)>/gi, '. ')
      .replace(/<[^>]+>/g, ' ');
    const texto = textoLimpo(corpo);
    if (texto.length < 180) return item;

    const combinado = [item.texto, texto]
      .filter(Boolean)
      .join(' ')
      .replace(/\\s+/g, ' ')
      .trim()
      .slice(0, 1550);
    return { ...item, texto: combinado, conteudoPagina: true };
  } catch {
    // Se a página bloquear acesso, a pesquisa continua usando título e resumo do índice.
    return item;
  }
}

export async function pesquisarFontesOficiais(pergunta, fetchImpl = fetch) {
  const dominios = [...DOMINIOS_OFICIAIS, ...DOMINIOS_TECNICOS];
  const filtro = dominios.map((d) => 'site:' + d).join(' OR ');
  const consulta = pergunta + ' legislação tributária IBS CBS ICMS Reforma Tributária (' + filtro + ')';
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
    const classificado = classificarUrl(match[1]);
    if (!classificado || resultados.some((item) => item.fonteUrl === classificado.url)) continue;
    const trecho = html.slice(match.index, match.index + 2600);
    const snippetMatch = trecho.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/[^>]+>/i);
    const titulo = textoLimpo(match[2]);
    const resumo = textoLimpo(snippetMatch?.[1] ?? '');
    if (!titulo || resumo.length < 35) continue;
    resultados.push({
      id: 'web-' + (resultados.length + 1),
      titulo,
      texto: resumo,
      tipo: classificado.oficial ? 'legislacao' : 'guia',
      data: new Date().toISOString().slice(0, 10),
      fonteNome: new URL(classificado.url).hostname,
      fonteUrl: classificado.url,
      prioridadeOficial: classificado.oficial,
    });
  }
  // Legislação e orientação oficial sempre vêm antes de comentários técnicos.
  resultados.sort((a, b) => Number(b.prioridadeOficial) - Number(a.prioridadeOficial));
  const selecionados = await Promise.all(
    resultados.slice(0, 4).map((item) => enriquecerComConteudo(item, fetchImpl)),
  );
  return selecionados.map(({ prioridadeOficial, conteudoPagina, ...item }) => ({
    ...item,
    fonteContexto: conteudoPagina ? 'conteúdo textual da página recuperado' : 'título e resumo do índice de busca',
  }));
}
