import type { APIRoute } from 'astro';
import { site } from '../../config/site';
import { guias } from '../../data/guias';
import { gerarRssGuias } from '../../lib/guias-rss';

export const GET: APIRoute = () => {
  const xml = gerarRssGuias({ siteUrl: site.url, siteNome: site.nome, guias });
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
