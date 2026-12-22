/**
 * RSS 2.0 dos guias abertos: cada item leva título, resumo, link
 * canônico e a data de revisão editorial como data do item, para o
 * leitor de feed mostrar frescor real — nunca a data do deploy.
 */

import { escaparXml } from './compartilhamento.ts';

export interface GuiaRss {
  titulo: string;
  resumo: string;
  caminho: string;
  revisao: string;
}

export function gerarRssGuias(opcoes: {
  siteUrl: string;
  siteNome: string;
  guias: readonly GuiaRss[];
}): string {
  const base = opcoes.siteUrl.replace(/\/+$/, '');
  const itens = [...opcoes.guias]
    .sort((a, b) => b.revisao.localeCompare(a.revisao))
    .map((guia) => {
      const link = `${base}${guia.caminho.endsWith('/') ? guia.caminho : `${guia.caminho}/`}`;
      const data = new Date(`${guia.revisao.slice(0, 10)}T12:00:00Z`).toUTCString();
      return `    <item>
      <title>${escaparXml(guia.titulo)}</title>
      <link>${escaparXml(link)}</link>
      <guid isPermaLink="true">${escaparXml(link)}</guid>
      <pubDate>${data}</pubDate>
      <description>${escaparXml(guia.resumo)}</description>
    </item>`;
    })
    .join('\n');
  const maisRecente = [...opcoes.guias].sort((a, b) => b.revisao.localeCompare(a.revisao))[0];
  const atualizado = maisRecente
    ? new Date(`${maisRecente.revisao.slice(0, 10)}T12:00:00Z`).toUTCString()
    : new Date(0).toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escaparXml(opcoes.siteNome)} — Guias abertos</title>
    <link>${escaparXml(`${base}/guias/`)}</link>
    <atom:link href="${escaparXml(`${base}/guias/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>Guias práticos e gratuitos sobre Reforma Tributária, cadastro fiscal e caixa, com data de revisão editorial e fontes oficiais.</description>
    <language>pt-BR</language>
    <lastBuildDate>${atualizado}</lastBuildDate>
${itens}
  </channel>
</rss>
`;
}
