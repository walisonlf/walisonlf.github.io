import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../../config/site';

function escaparXml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function dataRss(valor: string): string {
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? new Date().toUTCString() : data.toUTCString();
}

export const GET: APIRoute = async () => {
  const noticias = (await getCollection('noticias'))
    .sort(
      (a, b) =>
        Date.parse(b.data.publicadoEm ?? b.data.coletadoEm) -
        Date.parse(a.data.publicadoEm ?? a.data.coletadoEm),
    )
    .slice(0, 50);

  const itens = noticias
    .map((noticia) => {
      const dados = noticia.data;
      const link = `${site.url}/radar-tributario/${noticia.id}`;
      const descricao = (dados.resumoOficial || dados.resumo).slice(0, 600);

      return [
        '    <item>',
        `      <title>${escaparXml(dados.titulo)}</title>`,
        `      <link>${escaparXml(link)}</link>`,
        `      <guid isPermaLink="true">${escaparXml(link)}</guid>`,
        `      <pubDate>${dataRss(dados.publicadoEm ?? dados.coletadoEm)}</pubDate>`,
        `      <category>${escaparXml(dados.categoria)}</category>`,
        `      <dc:creator>${escaparXml(site.nome)}</dc:creator>`,
        `      <description>${escaparXml(descricao)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    `    <title>${escaparXml(`${site.nome} — Radar Tributário`)}</title>`,
    `    <link>${site.url}/radar-tributario</link>`,
    '    <description>Publicações oficiais sobre reforma tributária, IBS, CBS, NF-e, NFS-e, ICMS e obrigações acessórias, com fonte, data e link original.</description>',
    '    <language>pt-BR</language>',
    `    <atom:link href="${site.url}/radar-tributario/rss.xml" rel="self" type="application/rss+xml" />`,
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    itens,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
