// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { resolverSiteUrl } from './dominio.mjs';

/**
 * Domínio de publicação — definido em dominio.mjs (fonte única).
 * Defina SITE_URL no ambiente antes de publicar; o fallback evita quebrar o build local.
 */
const SITE_URL = resolverSiteUrl();

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'ignore',
  output: 'static',
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/404'),
      changefreq: 'weekly',
      lastmod: new Date(),
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
});
