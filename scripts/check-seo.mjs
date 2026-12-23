import fs from 'node:fs';
import path from 'node:path';
import { load } from './lib/dom.mjs';

/**
 * Validação pós-build de SEO técnico e metadados.
 * Não faz requisições externas: lê os arquivos estáticos gerados em dist/.
 */
const wd = process.cwd();
const dist = path.join(wd, 'dist');

const SITE = 'https://wlfsolucoesfiscais.online';
const REDES_INSTITUCIONAIS = [
  'https://www.linkedin.com/company/wlf-solucoes-fiscais',
  'https://www.facebook.com/profile.php?id=61597339214551',
  'https://www.instagram.com/wlfsolucoesfiscais',
];
const LINKEDIN_PESSOAL = 'https://www.linkedin.com/in/walison-ferreira';
const CANAIS_RODAPE = [...REDES_INSTITUCIONAIS, LINKEDIN_PESSOAL];
const rotasNoindex = new Set([
  '/404.html/',
  '/offline.html/',
  '/ferramentas/diagnostico-guiado/relatorio/',
  '/radar-tributario/reuniao/',
]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (!fs.existsSync(dist)) {
  console.error('ERRO: dist/ não encontrado. Rode npm run build antes de check:seo.');
  process.exit(1);
}

const erros = [];
const avisos = [];
const files = walk(dist);
const paginas = [];
const titulos = new Map();
const descricoes = new Map();

for (const file of files) {
  const rel = path.relative(dist, file).replace(/\\/g, '/');
  const route = '/' + rel.replace(/index\.html$/, '').replace(/\/$/, '');
  const html = fs.readFileSync(file, 'utf8');
  const $ = load(html);
  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  const desc = ($('meta[name="description"]').attr('content') || '').replace(/\s+/g, ' ').trim();
  const canonical = $('link[rel="canonical"]').attr('href') || '';
  const robots = $('meta[name="robots"]').attr('content') || '';
  const noindex = /noindex/i.test(robots);
  const h1 = $('h1').map((_, el) => $(el).text().replace(/\s+/g, ' ').trim()).get();
  const imgsSemAlt = $('img:not([alt])').length;
  const blankSemNoopener = $('a[target="_blank"]')
    .filter((_, el) => !/noopener/.test($(el).attr('rel') || ''))
    .length;

  let jsonLdOk = true;
  let provaSocialInventada = false;
  const jsonLdItens = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const dados = JSON.parse($(el).text());
      const itens = Array.isArray(dados) ? dados : [dados];
      for (const item of itens) {
        if (!item || typeof item !== 'object') continue;
        jsonLdItens.push(item);
        if (item.aggregateRating || item.review) provaSocialInventada = true;
      }
    } catch {
      jsonLdOk = false;
    }
  });

  const ogTitle = ($('meta[property="og:title"]').attr('content') || '').trim();
  const ogDesc = ($('meta[property="og:description"]').attr('content') || '').trim();
  const ogImage = ($('meta[property="og:image"]').attr('content') || '').trim();
  const ogUrl = ($('meta[property="og:url"]').attr('content') || '').trim();
  const ogSiteName = ($('meta[property="og:site_name"]').attr('content') || '').trim();
  const ogLocale = ($('meta[property="og:locale"]').attr('content') || '').trim();
  const twitterCard = ($('meta[name="twitter:card"]').attr('content') || '').trim();

  const pagina = {
    route: route === '/' ? '/' : route + '/',
    file: rel,
    title,
    desc,
    canonical,
    noindex,
    h1,
    jsonLdOk,
    provaSocialInventada,
    ogTitle,
    ogDesc,
    ogImage,
    ogUrl,
    ogSiteName,
    ogLocale,
    twitterCard,
    jsonLdItens,
    imgsSemAlt,
    blankSemNoopener,
    lang: $('html').attr('lang'),
  };
  paginas.push(pagina);

  // Rotas /ir/ sao paginas intermediarias de clique e /offline.html e a
  // pagina de reserva do PWA (ambas noindex, sem layout institucional):
  // exigem apenas lang, title e noindex.
  // /radar/ e redirect estatico para /radar-tributario/ (meta refresh do Astro):
  // nao e pagina de conteudo, so conferimos o destino.
  if (pagina.route === '/radar/' || pagina.route === '/consultoria/') {
    const destino = pagina.route === '/radar/' ? '/radar-tributario/' : '/consultoria-fiscal/';
    const refresh = $('meta[http-equiv="refresh"]').attr('content') || '';
    if (!refresh.includes(destino)) erros.push(`${pagina.route}: redirect sem destino ${destino}`);
    continue;
  }
  if (pagina.route.startsWith('/ir/') || pagina.route === '/offline.html/') {
    if (pagina.lang !== 'pt-BR') erros.push(`${pagina.route}: lang inválido (${pagina.lang})`);
    if (!title) erros.push(`${pagina.route}: sem title`);
    if (!noindex) erros.push(`${pagina.route}: página intermediária deveria estar noindex`);
    continue;
  }
  if (pagina.lang !== 'pt-BR') erros.push(`${pagina.route}: lang inválido (${pagina.lang})`);
  if ($('meta[name="viewport"]').length === 0) erros.push(`${pagina.route}: sem meta viewport`);
  if (!title) erros.push(`${pagina.route}: sem title`);
  const artigoRadar = jsonLdItens.find((item) => item && item['@type'] === 'NewsArticle');
  if (artigoRadar) {
    const imagemArtigo = Array.isArray(artigoRadar.image) ? artigoRadar.image : [artigoRadar.image];
    if (!imagemArtigo.some((imagem) => typeof imagem === 'string' && imagem.includes('/og/radar/'))) {
      erros.push(`${pagina.route}: NewsArticle sem imagem social específica do Radar`);
    }
    if (artigoRadar.dateModified && artigoRadar.dateModified === artigoRadar.datePublished) {
      avisos.push(`${pagina.route}: confira se dateModified representa revisão editorial real`);
    }
  }
  if (artigoRadar && typeof artigoRadar.genre === 'string' && /^Análise jurídica/i.test(artigoRadar.genre)) {
    if (!/^\[Análise\]/.test(title)) erros.push(`${pagina.route}: análise jurídica sem prefixo [Análise] no title`);
    if (!/análise jurídica|conjur/i.test(desc)) erros.push(`${pagina.route}: análise jurídica sem identificação na description`);
    if (!/^https?:\/\//.test(String(artigoRadar.isBasedOn || ''))) erros.push(`${pagina.route}: análise jurídica sem isBasedOn`);
    if (artigoRadar.author?.['@type'] !== 'Organization' || artigoRadar.author?.name === 'WLF Soluções Fiscais') {
      erros.push(`${pagina.route}: análise jurídica com autoria incorreta no JSON-LD`);
    }
  }
  if (!desc) erros.push(`${pagina.route}: sem meta description`);
  if (!jsonLdOk) erros.push(`${pagina.route}: JSON-LD inválido`);
  if (imgsSemAlt > 0) erros.push(`${pagina.route}: ${imgsSemAlt} imagem(ns) sem alt`);
  if (blankSemNoopener > 0) erros.push(`${pagina.route}: ${blankSemNoopener} link(s) target=_blank sem noopener`);
  if (provaSocialInventada) erros.push(`${pagina.route}: prova social (review/aggregateRating) em JSON-LD`);
  if (!ogTitle || !ogDesc || !ogImage || !ogUrl || !twitterCard) {
    erros.push(`${pagina.route}: metadados Open Graph/Twitter incompletos`);
  }
  // og:image institucional versionada ou imagem própria de guia, ferramenta ou notícia do Radar,
  // gerada no build (/og/guias/<slug>.png, /og/ferramentas/<slug>.png, /og/radar/<slug>.png).
  // Sempre URL absoluta e com o arquivo presente no dist/.
  const ogPropria = new RegExp(`^${SITE.replace(/\./g, '\\.')}/og/(guias|ferramentas|radar)/[a-z0-9-]+\\.pngimport fs from 'node:fs';
import path from 'node:path';
import { load } from './lib/dom.mjs';

/**
 * Validação pós-build de SEO técnico e metadados.
 * Não faz requisições externas: lê os arquivos estáticos gerados em dist/.
 */
const wd = process.cwd();
const dist = path.join(wd, 'dist');

const SITE = 'https://wlfsolucoesfiscais.online';
const REDES_INSTITUCIONAIS = [
  'https://www.linkedin.com/company/wlf-solucoes-fiscais',
  'https://www.facebook.com/profile.php?id=61597339214551',
  'https://www.instagram.com/wlfsolucoesfiscais',
];
const LINKEDIN_PESSOAL = 'https://www.linkedin.com/in/walison-ferreira';
const CANAIS_RODAPE = [...REDES_INSTITUCIONAIS, LINKEDIN_PESSOAL];
const rotasNoindex = new Set([
  '/404.html/',
  '/offline.html/',
  '/ferramentas/diagnostico-guiado/relatorio/',
  '/radar-tributario/reuniao/',
]);

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

if (!fs.existsSync(dist)) {
  console.error('ERRO: dist/ não encontrado. Rode npm run build antes de check:seo.');
  process.exit(1);
}

const erros = [];
const avisos = [];
const files = walk(dist);
const paginas = [];
const titulos = new Map();
const descricoes = new Map();

for (const file of files) {
  const rel = path.relative(dist, file).replace(/\\/g, '/');
  const route = '/' + rel.replace(/index\.html$/, '').replace(/\/$/, '');
  const html = fs.readFileSync(file, 'utf8');
  const $ = load(html);
  const title = $('title').first().text().replace(/\s+/g, ' ').trim();
  const desc = ($('meta[name="description"]').attr('content') || '').replace(/\s+/g, ' ').trim();
  const canonical = $('link[rel="canonical"]').attr('href') || '';
  const robots = $('meta[name="robots"]').attr('content') || '';
  const noindex = /noindex/i.test(robots);
  const h1 = $('h1').map((_, el) => $(el).text().replace(/\s+/g, ' ').trim()).get();
  const imgsSemAlt = $('img:not([alt])').length;
  const blankSemNoopener = $('a[target="_blank"]')
    .filter((_, el) => !/noopener/.test($(el).attr('rel') || ''))
    .length;

  let jsonLdOk = true;
  let provaSocialInventada = false;
  const jsonLdItens = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const dados = JSON.parse($(el).text());
      const itens = Array.isArray(dados) ? dados : [dados];
      for (const item of itens) {
        if (!item || typeof item !== 'object') continue;
        jsonLdItens.push(item);
        if (item.aggregateRating || item.review) provaSocialInventada = true;
      }
    } catch {
      jsonLdOk = false;
    }
  });

  const ogTitle = ($('meta[property="og:title"]').attr('content') || '').trim();
  const ogDesc = ($('meta[property="og:description"]').attr('content') || '').trim();
  const ogImage = ($('meta[property="og:image"]').attr('content') || '').trim();
  const ogUrl = ($('meta[property="og:url"]').attr('content') || '').trim();
  const ogSiteName = ($('meta[property="og:site_name"]').attr('content') || '').trim();
  const ogLocale = ($('meta[property="og:locale"]').attr('content') || '').trim();
  const twitterCard = ($('meta[name="twitter:card"]').attr('content') || '').trim();

  const pagina = {
    route: route === '/' ? '/' : route + '/',
    file: rel,
    title,
    desc,
    canonical,
    noindex,
    h1,
    jsonLdOk,
    provaSocialInventada,
    ogTitle,
    ogDesc,
    ogImage,
    ogUrl,
    ogSiteName,
    ogLocale,
    twitterCard,
    jsonLdItens,
    imgsSemAlt,
    blankSemNoopener,
    lang: $('html').attr('lang'),
  };
  paginas.push(pagina);

  // Rotas /ir/ sao paginas intermediarias de clique e /offline.html e a
  // pagina de reserva do PWA (ambas noindex, sem layout institucional):
  // exigem apenas lang, title e noindex.
  // /radar/ e redirect estatico para /radar-tributario/ (meta refresh do Astro):
  // nao e pagina de conteudo, so conferimos o destino.
  if (pagina.route === '/radar/' || pagina.route === '/consultoria/') {
    const destino = pagina.route === '/radar/' ? '/radar-tributario/' : '/consultoria-fiscal/';
    const refresh = $('meta[http-equiv="refresh"]').attr('content') || '';
    if (!refresh.includes(destino)) erros.push(`${pagina.route}: redirect sem destino ${destino}`);
    continue;
  }
  if (pagina.route.startsWith('/ir/') || pagina.route === '/offline.html/') {
    if (pagina.lang !== 'pt-BR') erros.push(`${pagina.route}: lang inválido (${pagina.lang})`);
    if (!title) erros.push(`${pagina.route}: sem title`);
    if (!noindex) erros.push(`${pagina.route}: página intermediária deveria estar noindex`);
    continue;
  }
  if (pagina.lang !== 'pt-BR') erros.push(`${pagina.route}: lang inválido (${pagina.lang})`);
  if ($('meta[name="viewport"]').length === 0) erros.push(`${pagina.route}: sem meta viewport`);
  if (!title) erros.push(`${pagina.route}: sem title`);
  const artigoRadar = jsonLdItens.find((item) => item && item['@type'] === 'NewsArticle');
  if (artigoRadar && typeof artigoRadar.genre === 'string' && /^Análise jurídica/i.test(artigoRadar.genre)) {
    if (!/^\[Análise\]/.test(title)) erros.push(`${pagina.route}: análise jurídica sem prefixo [Análise] no title`);
    if (!/análise jurídica|conjur/i.test(desc)) erros.push(`${pagina.route}: análise jurídica sem identificação na description`);
    if (!/^https?:\/\//.test(String(artigoRadar.isBasedOn || ''))) erros.push(`${pagina.route}: análise jurídica sem isBasedOn`);
    if (artigoRadar.author?.['@type'] !== 'Organization' || artigoRadar.author?.name === 'WLF Soluções Fiscais') {
      erros.push(`${pagina.route}: análise jurídica com autoria incorreta no JSON-LD`);
    }
  }
  if (!desc) erros.push(`${pagina.route}: sem meta description`);
  if (!jsonLdOk) erros.push(`${pagina.route}: JSON-LD inválido`);
  if (imgsSemAlt > 0) erros.push(`${pagina.route}: ${imgsSemAlt} imagem(ns) sem alt`);
  if (blankSemNoopener > 0) erros.push(`${pagina.route}: ${blankSemNoopener} link(s) target=_blank sem noopener`);
  if (provaSocialInventada) erros.push(`${pagina.route}: prova social (review/aggregateRating) em JSON-LD`);
  if (!ogTitle || !ogDesc || !ogImage || !ogUrl || !twitterCard) {
    erros.push(`${pagina.route}: metadados Open Graph/Twitter incompletos`);
  }
  );
  if (ogImage !== SITE + '/og-wlf-2026-12.png' && !ogPropria.test(ogImage)) {
    erros.push(`${pagina.route}: og:image deve usar URL absoluta versionada ou própria (${ogImage || 'ausente'})`);
  }
  if (ogPropria.test(ogImage) && !fs.existsSync(path.join(dist, ogImage.slice(SITE.length)))) {
    erros.push(`${pagina.route}: og:image própria sem arquivo no build (${ogImage})`);
  }
  if (ogSiteName !== 'WLF Soluções Fiscais') {
    erros.push(`${pagina.route}: og:site_name inválido (${ogSiteName || 'ausente'})`);
  }
  if (ogLocale !== 'pt_BR') {
    erros.push(`${pagina.route}: og:locale inválido (${ogLocale || 'ausente'})`);
  }
  if (twitterCard !== 'summary_large_image') {
    erros.push(`${pagina.route}: twitter:card inválido (${twitterCard || 'ausente'})`);
  }
  if (ogUrl !== canonical) {
    erros.push(`${pagina.route}: og:url diverge do canonical`);
  }

  // Robots meta explícito e hreflang pt-BR/x-default apontando ao canonical.
  if (!robots) erros.push(`${pagina.route}: sem meta robots`);
  if (!noindex && !/max-image-preview:large/.test(robots)) {
    erros.push(`${pagina.route}: meta robots sem max-image-preview:large`);
  }
  for (const lang of ['pt-BR', 'x-default']) {
    const href = $(`link[rel="alternate"][hreflang="${lang}"]`).attr('href') || '';
    if (href !== canonical) erros.push(`${pagina.route}: hreflang ${lang} diverge do canonical`);
  }
  // BreadcrumbList: URLs de itens na forma canônica (com barra final).
  for (const item of jsonLdItens) {
    if (item['@type'] !== 'BreadcrumbList') continue;
    for (const el of item.itemListElement || []) {
      if (el.item && !String(el.item).endsWith('/')) {
        erros.push(`${pagina.route}: BreadcrumbList sem barra final (${el.item})`);
      }
    }
  }

  const organizacao = jsonLdItens.find((item) => item['@type'] === 'ProfessionalService');
  if (!organizacao) {
    erros.push(`${pagina.route}: JSON-LD sem organização`);
  } else {
    const logoUrl = typeof organizacao.logo === 'string' ? organizacao.logo : organizacao.logo?.url;
    if (logoUrl !== SITE + '/marca/wlf-logo-completo-2026-12.webp') {
      erros.push(`${pagina.route}: logo do JSON-LD inválido (${logoUrl || 'ausente'})`);
    }
    const sameAs = Array.isArray(organizacao.sameAs) ? organizacao.sameAs : [];
    for (const rede of REDES_INSTITUCIONAIS) {
      if (!sameAs.includes(rede)) {
        erros.push(`${pagina.route}: sameAs sem ${rede}`);
      }
    }
    if (sameAs.includes(LINKEDIN_PESSOAL)) {
      erros.push(`${pagina.route}: sameAs da organização não deve incluir o LinkedIn pessoal`);
    }
    if (sameAs.some((href) => /wa\.me|whatsapp/i.test(href))) {
      erros.push(`${pagina.route}: sameAs da organização não deve incluir WhatsApp`);
    }
    if ('address' in organizacao || JSON.stringify(organizacao).includes('PostalAddress')) {
      erros.push(`${pagina.route}: JSON-LD da organização não deve ter PostalAddress/address`);
    }
    if (!Array.isArray(organizacao.areaServed) || organizacao.areaServed.length < 3) {
      erros.push(`${pagina.route}: JSON-LD da organização sem areaServed`);
    }
    const founderSameAs = Array.isArray(organizacao.founder?.sameAs) ? organizacao.founder.sameAs : [];
    if (!founderSameAs.includes(LINKEDIN_PESSOAL)) {
      erros.push(`${pagina.route}: founder.sameAs sem o LinkedIn pessoal`);
    }
  }

  // Ícones e manifest referenciados no head.
  for (const href of ['/favicon.ico', '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png', '/site.webmanifest']) {
    if ($(`link[href^="${href}"]`).length === 0) {
      erros.push(`${pagina.route}: head sem link para ${href}`);
    }
  }

  // Canais no rodapé: uma única ocorrência por canal, nova aba, rel completo e aria-label.
  for (const canal of CANAIS_RODAPE) {
    const links = $(`.site-footer a[href="${canal}"]`);
    if (links.length === 0) {
      erros.push(`${pagina.route}: rodapé sem link para ${canal}`);
      continue;
    }
    if (links.length !== 1) {
      erros.push(`${pagina.route}: rodapé deveria ter 1 link para ${canal} (encontrados ${links.length})`);
    }
    links.each((_, el) => {
      const link = $(el);
      const rel = link.attr('rel') || '';
      if (link.attr('target') !== '_blank') erros.push(`${pagina.route}: link social sem target=_blank (${canal})`);
      if (!/noopener/.test(rel) || !/noreferrer/.test(rel) || !/(^|\s)me(\s|$)/.test(rel)) {
        erros.push(`${pagina.route}: rel social incompleto em ${canal} (${rel})`);
      }
      const aria = (link.attr('aria-label') || '').trim();
      if (aria.length < 8) erros.push(`${pagina.route}: link social sem aria-label descritivo (${canal})`);
    });
  }
  const whatsRodape = $('.site-footer a[href^="https://wa.me/"], .site-footer a[href^="/ir/whatsapp/"]');
  if (whatsRodape.length !== 1) {
    erros.push(`${pagina.route}: rodapé deveria ter 1 CTA de WhatsApp (encontrados ${whatsRodape.length})`);
  }
  if (!$('.site-footer').text().includes('@wlfsolucoesfiscais')) {
    erros.push(`${pagina.route}: rodapé sem identificação @wlfsolucoesfiscais`);
  }

  if (!noindex) {
    if (!canonical.startsWith(SITE + '/') || !canonical.endsWith('/')) {
      erros.push(`${pagina.route}: canonical inválido (${canonical || 'ausente'})`);
    }
    if (title.length < 20 || title.length > 65) {
      avisos.push(`${pagina.route}: title com ${title.length} caracteres`);
    }
    if (desc.length < 50 || desc.length > 160) {
      avisos.push(`${pagina.route}: description com ${desc.length} caracteres`);
    }
    if (h1.length !== 1) erros.push(`${pagina.route}: ${h1.length} h1 encontrado(s)`);
    if (titulos.has(title)) erros.push(`${pagina.route}: title duplicado com ${titulos.get(title)}`);
    else titulos.set(title, pagina.route);
    if (descricoes.has(desc)) erros.push(`${pagina.route}: description duplicada com ${descricoes.get(desc)}`);
    else descricoes.set(desc, pagina.route);
  }
}

// Páginas noindex previstas devem continuar fora da indexação.
for (const rota of rotasNoindex) {
  const pagina = paginas.find((item) => item.route === rota);
  if (!pagina) erros.push(`rota noindex esperada não encontrada (${rota})`);
  else if (!pagina.noindex) erros.push(`${rota}: deveria estar noindex`);
}

// Sitemap: todas as URLs devem existir, ser indexáveis e ter canonical correspondente.
const sitemapFile = path.join(dist, 'sitemap-0.xml');
if (!fs.existsSync(sitemapFile)) {
  erros.push('sitemap-0.xml não encontrado');
} else {
  const xml = fs.readFileSync(sitemapFile, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (locs.length === 0) erros.push('sitemap-0.xml sem URLs');
  const porCanonical = new Map(paginas.filter((p) => p.canonical).map((p) => [p.canonical, p]));
  for (const loc of locs) {
    const pagina = porCanonical.get(loc);
    if (!pagina) {
      erros.push(`sitemap: URL sem página construída correspondente (${loc})`);
      continue;
    }
    if (pagina.noindex) erros.push(`sitemap: página noindex listada (${loc})`);
  }
  for (const pagina of paginas) {
    if (pagina.noindex || page404(pagina)) continue;
    if (!locs.includes(pagina.canonical)) erros.push(`sitemap: página indexável ausente (${pagina.canonical})`);
  }
  // Notícias do Radar levam lastmod real (data oficial de publicação).
  const blocos = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  for (const bloco of blocos) {
    const loc = bloco.match(/<loc>([^<]+)<\/loc>/)?.[1] || '';
    if (/\/radar-tributario\/[^/]+\/$/.test(loc) && !loc.endsWith('/categoria/') && !/<lastmod>/.test(bloco)) {
      // Categorias do Radar não são notícias e não têm data própria.
      if (!loc.includes('/categoria/')) erros.push(`sitemap: notícia do Radar sem lastmod (${loc})`);
    }
  }
  if (!fs.existsSync(path.join(dist, 'sitemap-index.xml'))) erros.push('sitemap-index.xml não encontrado');
}

function page404(pagina) {
  return pagina.file === '404.html';
}

if (avisos.length > 0) {
  console.warn(`Avisos de SEO (${avisos.length}):`);
  for (const aviso of avisos) console.warn('  - ' + aviso);
}

if (erros.length > 0) {
  console.error(`Falhas de SEO (${erros.length}):`);
  for (const erro of erros) console.error('  - ' + erro);
  process.exit(1);
}

console.log(`OK: SEO técnico validado em ${paginas.length} páginas (${paginas.filter((p) => !p.noindex && !page404(p)).length} indexáveis, ${paginas.filter((p) => p.noindex).length} noindex).`);
