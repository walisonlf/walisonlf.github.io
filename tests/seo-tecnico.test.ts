import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { ferramentas, caminhoFerramenta } from '../src/config/ferramentas.ts';
import { navegacaoPrincipal, navegacaoRodape } from '../src/config/navegacao.ts';

const ler = (caminho: string) => fs.readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

test('SEO: toda ferramenta tem título próprio com intenção de busca', () => {
  const titulos = new Set<string>();
  for (const ferramenta of ferramentas) {
    assert.ok(ferramenta.tituloSeo, `tituloSeo ausente em ${ferramenta.slug}`);
    const tituloFinal = `${ferramenta.tituloSeo} | WLF Soluções Fiscais`;
    assert.ok(tituloFinal.length <= 65, `título longo em ${ferramenta.slug}: ${tituloFinal.length}`);
    assert.ok(!titulos.has(tituloFinal), `título duplicado: ${tituloFinal}`);
    titulos.add(tituloFinal);
    const descricao = ferramenta.descricaoSeo ?? ferramenta.resumo;
    assert.ok(
      descricao.length >= 70 && descricao.length <= 160,
      `descrição fora da faixa em ${ferramenta.slug}: ${descricao.length}`,
    );
  }
});

test('SEO: caminhos internos do menu e das ferramentas usam barra final canônica', () => {
  for (const ferramenta of ferramentas) {
    assert.ok(caminhoFerramenta(ferramenta.slug).endsWith('/'));
  }
  const hrefs: string[] = [];
  const coletar = (itens: unknown): void => {
    if (Array.isArray(itens)) itens.forEach(coletar);
    else if (itens && typeof itens === 'object') {
      const obj = itens as Record<string, unknown>;
      if (typeof obj.href === 'string') hrefs.push(obj.href);
      Object.values(obj).forEach(coletar);
    }
  };
  coletar([navegacaoPrincipal, navegacaoRodape]);
  assert.ok(hrefs.length > 10);
  for (const href of hrefs) {
    if (href.startsWith('/') && href !== '/') {
      // Âncora depois da barra final continua canônica (ex.: /ferramentas/#diagnosticos).
      assert.ok(href.split('#')[0]?.endsWith('/'), `href sem barra final: ${href}`);
    }
  }
});

test('SEO: componente emite robots completo, hreflang e feed do Radar', () => {
  const seo = ler('src/components/SEO.astro');
  assert.match(seo, /max-image-preview:large/);
  assert.match(seo, /hreflang="pt-BR"/);
  assert.match(seo, /hreflang="x-default"/);
  assert.match(seo, /application\/rss\+xml/);
  assert.match(seo, /og:image:secure_url/);
  assert.doesNotMatch(seo, /name="keywords"/);
});

test('SEO: robots.txt não bloqueia páginas noindex e aponta o sitemap', () => {
  const robots = ler('src/pages/robots.txt.ts');
  assert.doesNotMatch(robots, /Disallow:/);
  assert.match(robots, /Sitemap:/);
});

test('SEO: sitemap declara lastmod real das notícias do Radar', () => {
  const config = ler('astro.config.mjs');
  assert.match(config, /publicadoEm/);
  assert.match(config, /item\.lastmod/);
  assert.match(config, /serialize\(item\)/);
});


test('SEO: rotas internas do funil do Mapa ficam fora do sitemap', () => {
  const config = ler('astro.config.mjs');
  assert.match(config, /mapa-de-preparacao\/iniciado/);
  assert.match(config, /mapa-de-preparacao\/concluido/);
});
