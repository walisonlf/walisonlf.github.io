import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publico = path.join(raiz, 'public');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('marca: arte-mestra e derivados oficiais existem com as dimensões corretas', async () => {
  const mestre = await sharp(path.join(raiz, 'src/assets/marca/wlf-logo-falcao-original.jpg')).metadata();
  assert.equal(mestre.width, 1600);
  assert.equal(mestre.height, 1600);
  assert.equal(mestre.format, 'jpeg');

  const esperados: Array<[string, number, number]> = [
    ['public/marca/wlf-logo-completo-2026-12.webp', 800, 800],
    ['public/marca/falcao-wlf-2026-12.webp', 128, 128],
    ['public/favicon-32.png', 32, 32],
    ['public/apple-touch-icon.png', 180, 180],
    ['public/icon-192.png', 192, 192],
    ['public/icon-512.png', 512, 512],
    ['public/og-wlf-2026-12.png', 1200, 630],
  ];
  for (const [rel, largura, altura] of esperados) {
    const meta = await sharp(path.join(raiz, rel)).metadata();
    assert.equal(meta.width, largura, `${rel}: largura`);
    assert.equal(meta.height, altura, `${rel}: altura`);
    assert.ok(fs.statSync(path.join(raiz, rel)).size > 500, `${rel}: arquivo suspeito de estar vazio`);
  }

  const ico = fs.readFileSync(path.join(publico, 'favicon.ico'));
  assert.equal(ico.readUInt16LE(2), 1, 'ICO deve ter tipo 1');
  assert.equal(ico.readUInt16LE(4), 1, 'ICO deve ter um quadro');
  assert.equal(ico[6], 32, 'ICO 32x32 (largura)');
  assert.equal(ico[7], 32, 'ICO 32x32 (altura)');

  const svg = ler('public/favicon.svg');
  assert.match(svg, /<svg[^>]+viewBox="0 0 64 64"/);
  assert.match(svg, /data:image\/png;base64,/);
  assert.ok(fs.statSync(path.join(publico, 'favicon.svg')).size < 12000, 'favicon.svg leve (M3)');

  // M3: PNGs pesados com gêmeo WebP não voltam ao repositório.
  for (const pesado of ['public/marca/wlf-logo-completo-2026-12.png', 'public/marca/falcao-wlf-2026-12.png']) {
    assert.ok(!fs.existsSync(path.join(raiz, pesado)), `${pesado} removido (M3)`);
  }
});

test('marca: manifest referencia apenas arquivos públicos existentes', () => {
  const manifest = JSON.parse(ler('public/site.webmanifest'));
  assert.equal(manifest.lang, 'pt-BR');
  assert.equal(manifest.display, 'standalone');
  const fontes = manifest.icons.map((icone: { src: string }) => icone.src);
  const fontesSemVersao = fontes.map((src: string) => src.split('?')[0]);
  for (const esperado of ['/favicon.svg', '/favicon.ico', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png']) {
    assert.ok(fontesSemVersao.includes(esperado), `manifest sem ${esperado}`);
  }
  for (const src of fontes) {
    assert.ok(fs.existsSync(path.join(publico, src.replace(/^\//, '').split('?')[0])), `ícone ausente: ${src}`);
  }
});

test('marca: SEO, cabeçalho, rodapé, home e contato usam a arte oficial', () => {
  const seo = ler('src/components/SEO.astro');
  assert.match(seo, /imagem = '\/og-wlf-2026-12\.png'/);
  assert.match(seo, /og:image/);
  assert.match(seo, /og:title/);
  assert.match(seo, /og:description/);
  assert.match(seo, /og:site_name/);
  assert.match(seo, /og:locale" content="pt_BR"/);
  assert.match(seo, /og:url/);
  assert.match(seo, /twitter:card" content="summary_large_image"/);
  for (const href of ['/favicon.ico', '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png', '/site.webmanifest']) {
    assert.ok(seo.includes(`${href}?v=`), `SEO sem link versionado para ${href}`);
  }

  const layout = ler('src/layouts/BaseLayout.astro');
  assert.ok(layout.includes('/marca/wlf-logo-completo-2026-12.webp'));
  assert.ok(layout.includes('ImageObject'));

  const header = ler('src/components/Header.astro');
  assert.ok(!header.includes('/marca/falcao-wlf-2026-12.png'), 'cabeçalho sem PNG pesado');
  assert.ok(header.includes('/marca/falcao-wlf-2026-12.webp'), 'versão WebP leve do cabeçalho');
  assert.ok(header.includes('marca__nome') && header.includes('Soluções Fiscais'));
  assert.ok(!header.includes('Monograma'));

  // Nas páginas, o logotipo exibido é gerado da arte-mestra no tamanho de uso
  // (astro:assets, WebP 160/264px) em vez do arquivo público de 800px/37,8 KB;
  // o arquivo público segue existindo para JSON-LD/compartilhamento.
  for (const rel of ['src/components/Footer.astro', 'src/pages/index.astro', 'src/pages/contato.astro']) {
    const conteudo = ler(rel);
    assert.ok(conteudo.includes('wlf-logo-falcao-original.jpg'), `${rel} sem arte-mestra do logotipo`);
    assert.ok(conteudo.includes("from 'astro:assets'"), `${rel} sem Image otimizada`);
    assert.ok(!conteudo.includes('src="/marca/wlf-logo-completo-2026-12.webp"'), `${rel} voltou ao logo de 800px`);
  }
});