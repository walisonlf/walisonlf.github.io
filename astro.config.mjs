// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';
import { resolverSiteUrl } from './dominio.mjs';

/**
 * Domínio de publicação — definido em dominio.mjs (fonte única).
 * Defina SITE_URL no ambiente antes de publicar; o fallback evita quebrar o build local.
 */
const SITE_URL = resolverSiteUrl();

/**
 * lastmod real do Radar: data de publicação oficial (publicadoEm) de cada
 * notícia em src/content/news. Sem data confiável, o campo é omitido —
 * nunca marcamos todas as páginas a cada deploy.
 */
function datasRadar() {
  const dir = path.join(process.cwd(), 'src/content/news');
  /** @type {Map<string, string>} */
  const datas = new Map();
  /** @type {string | null} */
  let maisRecente = null;
  if (!fs.existsSync(dir)) return { datas, maisRecente };
  for (const arquivo of fs.readdirSync(dir)) {
    if (!arquivo.endsWith('.md')) continue;
    const texto = fs.readFileSync(path.join(dir, arquivo), 'utf8');
    const id = texto.match(/^id:\s*"?([^"\n]+)"?/m)?.[1]?.trim();
    const publicado = texto.match(/^publicadoEm:\s*"?([^"\n]+)"?/m)?.[1]?.trim();
    if (!id || !publicado || Number.isNaN(Date.parse(publicado))) continue;
    datas.set(id, publicado);
    if (!maisRecente || publicado > maisRecente) maisRecente = publicado;
  }
  return { datas, maisRecente };
}
const radar = datasRadar();

export default defineConfig({
  site: SITE_URL,
  trailingSlash: 'ignore',
  output: 'static',
  redirects: {
    '/radar': '/radar-tributario/',
    '/consultoria': '/consultoria-fiscal/',
  },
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
        ![
          '/404',
          '/ferramentas/diagnostico-guiado/relatorio',
          '/radar-tributario/reuniao',
          '/radar-tributario/mapa-de-preparacao/iniciado',
          '/radar-tributario/mapa-de-preparacao/concluido',
        ].some((rota) => page.includes(rota)) &&
        // Painel operacional informativo: nao indexar nem listar no sitemap.
        new URL(page).pathname !== '/gestao-wlf/' &&
        new URL(page).pathname !== '/radar/' &&
        new URL(page).pathname !== '/consultoria/' &&
        // Paginas intermediarias de clique (/ir/whatsapp/...) sao passagem
        // contada, nao conteudo: noindex e fora do sitemap.
        !new URL(page).pathname.startsWith('/ir/') &&
        // Fragmentos paginados da lista do Radar: noindex, canonical para
        // /radar-tributario/ e fora do sitemap (noticias seguem indexaveis).
        !new URL(page).pathname.startsWith('/radar-tributario/fragmentos/'),
      serialize(item) {
        const rota = new URL(item.url).pathname;
        const slugNoticia = rota.match(/^\/radar-tributario\/([^/]+)\/$/)?.[1];
        const lastmodNoticia = slugNoticia ? radar.datas.get(slugNoticia) : undefined;
        if (lastmodNoticia) {
          item.lastmod = lastmodNoticia;
          item.changefreq = ChangeFreqEnum.MONTHLY;
          item.priority = 0.6;
        } else if (rota === '/radar-tributario/' && radar.maisRecente) {
          item.lastmod = radar.maisRecente;
          item.changefreq = ChangeFreqEnum.DAILY;
          item.priority = 0.9;
        } else if (rota === '/') {
          item.changefreq = ChangeFreqEnum.WEEKLY;
          item.priority = 1.0;
        } else if (/^\/(consultoria-fiscal|servicos-e-planos|reforma-tributaria|ferramentas)\/$/.test(rota)) {
          item.changefreq = ChangeFreqEnum.WEEKLY;
          item.priority = 0.9;
        } else if (rota.startsWith('/ferramentas/')) {
          item.changefreq = ChangeFreqEnum.MONTHLY;
          item.priority = 0.8;
        } else {
          item.changefreq = ChangeFreqEnum.MONTHLY;
          item.priority = 0.7;
        }
        return item;
      },
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
});
