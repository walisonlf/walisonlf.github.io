/**
 * Geração de RSS 2.0 para o Radar Tributário (feed geral e feeds por tema).
 */

import { limparRodapeWordPress } from '../../radar/lib/limpeza-fonte.mjs';

export interface NoticiaRss {
  id: string;
  titulo: string;
  categoria: string;
  publicadoEm?: string | null;
  coletadoEm: string;
  resumoOficial?: string | null;
  resumo: string;
  naturezaFonte?: string | null;
  origemResumo?: string | null;
  fonte?: string | null;
  orgao?: string | null;
  url?: string | null;
  quemAfetado?: readonly string[] | null;
}

export interface OpcoesFeedRss {
  siteUrl: string;
  siteNome: string;
  titulo: string;
  descricao: string;
  link: string;
  selfLink: string;
  noticias: readonly NoticiaRss[];
  limite?: number;
}

/**
 * Remove o rodapé automático de plugins WordPress ("O post ... apareceu primeiro em ...")
 * que algumas fontes incluem no fim da sinopse do feed, preservando o trecho informativo.
 * A mesma limpeza é aplicada na coleta (radar/lib/limpeza-fonte.mjs).
 */
export function limparSinopseFeed(valor: string | null | undefined): string {
  return limparRodapeWordPress(valor);
}

export function escaparXml(valor: string): string {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function dataRss(valor: string | null | undefined): string {
  const data = new Date(valor ?? '');
  return Number.isNaN(data.getTime()) ? new Date().toUTCString() : data.toUTCString();
}

export function gerarRss({
  siteUrl,
  siteNome,
  titulo,
  descricao,
  link,
  selfLink,
  noticias,
  limite = 50,
}: OpcoesFeedRss): string {
  const base = siteUrl.replace(/\/+$/, '');
  const itens = noticias
    .slice(0, limite)
    .map((noticia) => {
      const itemLink = `${base}/radar-tributario/${noticia.id}`;
      const ehAnalise = (noticia.naturezaFonte ?? 'oficial') !== 'oficial';
      const fonteExterna = (noticia.orgao || noticia.fonte || 'veículo externo').trim();
      let descricaoItem: string;
      if (ehAnalise) {
        // Análise de fonte externa nunca é atribuída à WLF nem tratada como ato
        // oficial. Sem resumo próprio adequado (ex.: regras), ficam somente a
        // identificação da fonte e o link original.
        descricaoItem =
          noticia.origemResumo === 'ia' && noticia.resumo?.trim()
            ? `Análise jurídica complementar (fonte externa; não é ato oficial). ${limparSinopseFeed(noticia.resumo)}`
            : `Análise jurídica complementar publicada por ${fonteExterna} (fonte externa). Não é ato oficial e não confirma obrigação tributária por si só.`;
        if (noticia.origemResumo !== 'ia' && noticia.url) {
          descricaoItem += ` Link original: ${noticia.url}`;
        }
      } else {
        descricaoItem = limparSinopseFeed(noticia.resumoOficial || noticia.resumo);
      }
      descricaoItem = descricaoItem.slice(0, 600);
      const creator = ehAnalise ? fonteExterna : siteNome;
      const categorias = [
        `      <category>${escaparXml(noticia.categoria)}</category>`,
        ...(noticia.quemAfetado ?? []).map(
          (afetado) => `      <category>${escaparXml(afetado)}</category>`,
        ),
      ].join('\n');

      return [
        '    <item>',
        `      <title>${escaparXml(noticia.titulo)}</title>`,
        `      <link>${escaparXml(itemLink)}</link>`,
        `      <guid isPermaLink="true">${escaparXml(itemLink)}</guid>`,
        `      <pubDate>${dataRss(noticia.publicadoEm ?? noticia.coletadoEm)}</pubDate>`,
        categorias,
        ...(ehAnalise && noticia.url
          ? [`      <source url="${escaparXml(noticia.url)}">${escaparXml(fonteExterna)}</source>`]
          : []),
        `      <dc:creator>${escaparXml(creator)}</dc:creator>`,
        `      <description>${escaparXml(descricaoItem)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${escaparXml(titulo)}</title>`,
    `    <link>${escaparXml(link)}</link>`,
    `    <description>${escaparXml(descricao)}</description>`,
    '    <language>pt-BR</language>',
    `    <atom:link href="${escaparXml(selfLink)}" rel="self" type="application/rss+xml" />`,
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    `    <generator>${escaparXml(siteNome)} — Radar Tributário</generator>`,
    itens,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
