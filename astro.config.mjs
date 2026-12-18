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
  // Prefetch sob demanda: só links marcados com data-astro-prefetch, no hover.
  // Evita baixar dezenas de rotas só por estarem visíveis ou ao passar o mouse.
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
  integrations: [
    sitemap({
      // Mantém fora do sitemap páginas noindex ou de erro.
      filter: (page) =>
        !['/404', '/ferramentas/diagnostico-guiado/relatorio', '/radar-tributario/reuniao'].some(
          (rota) => page.includes(rota),
        ),
      // Não declarar lastmod global: sem data de alteração significativa por rota,
      // é mais correto omitir o campo do que marcar todas as páginas a cada deploy.
      changefreq: 'weekly',
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
});
