import type { APIRoute } from 'astro';
import { site } from '../config/site';

export const GET: APIRoute = ({ site: siteAstro }) => {
  const base = (siteAstro ?? new URL(site.url)).toString().replace(/\/+$/, '');
  const corpo = `User-agent: *
Allow: /
Disallow: /404

Sitemap: ${base}/sitemap-index.xml
`;
  return new Response(corpo, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
