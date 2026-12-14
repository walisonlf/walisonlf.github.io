// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/**
 * Domínio de publicação.
 * Defina SITE_URL no ambiente (ou em .env) antes de publicar.
 * O fallback existe apenas para o build não quebrar em ambiente local.
 */
const SITE_URL = process.env.SITE_URL || 'https://walisonlf.github.io';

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
