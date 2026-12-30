import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('vlibras: widget oficial só carrega sob demanda, fora da primeira carga', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  const componente = ler('src/components/VLibras.astro');
  assert.match(layout, /import VLibras from '..\/components\/VLibras\.astro'/);
  assert.match(layout, /<VLibras \/>/);
  // Nenhum script estático do VLibras no HTML: a busca é no clique.
  assert.doesNotMatch(layout, /<script[^>]+src="https:\/\/vlibras\.gov\.br/);
  assert.match(componente, /script\.src = 'https:\/\/vlibras\.gov\.br\/app\/vlibras-plugin\.js'/);
  assert.match(componente, /addEventListener\('click'/);
});

test('vlibras: posição esquerda não cobre WhatsApp nem menu', () => {
  const componente = ler('src/components/VLibras.astro');
  assert.match(componente, /const position = window\.matchMedia\('\(max-width: 639px\)'\)\.matches \? 'R' : 'L'/);
  assert.match(componente, /window\.addEventListener\('resize', atualizarPosicaoWidget/);
  assert.match(componente, /window\.addEventListener\('orientationchange', atualizarPosicaoWidget/);
  assert.match(componente, /atualizarPosicaoWidget\(\);\s*const script = document\.createElement\('script'\)/);
  assert.match(componente, /widget\.access\.style\.right = ladoEsquerdo \? '' : '10px'/);
  assert.match(componente, /widget\.initBtn\.style\.right = ladoEsquerdo \? '' : '0px'/);
  assert.match(componente, /left: max\(1rem, env\(safe-area-inset-left\)\)/);
  assert.match(componente, /body\.menu-aberto\) \.vlibras-acionador/);
  // WhatsApp segue à direita e oculto no celular.
  const whatsapp = ler('src/components/WhatsAppFlutuante.astro');
  assert.match(whatsapp, /right: max\(1rem, env\(safe-area-inset-right\)\)/);
  assert.match(whatsapp, /@media \(max-width: 639px\) \{\s*\.whatsapp-flutuante \{\s*display: none/);
});

test('vlibras: acessibilidade do acionador (alvo, foco, estado)', () => {
  const componente = ler('src/components/VLibras.astro');
  assert.match(componente, /min-height: 48px/);
  assert.match(componente, /min-width: 48px/);
  assert.match(componente, /\.vlibras-acionador:focus-visible/);
  assert.match(componente, /aria-label="Abrir tradução para Libras \(VLibras\)"/);
  assert.match(componente, /role="status"/);
  assert.match(componente, /prefers-reduced-motion: reduce/);
  assert.match(componente, /--vlibras-btn-focus-visible-outline/);
});

test('vlibras: CSP libera só os domínios oficiais documentados', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  // Script oficial (com redirect para o CDN jsDelivr).
  assert.match(
    layout,
    /script-src 'self' 'unsafe-inline' https:\/\/static\.cloudflareinsights\.com https:\/\/vlibras\.gov\.br https:\/\/cdn\.jsdelivr\.net/,
  );
  // Iframe do avatar e fonte Rawline, conforme a documentação do VLibras.
  assert.match(layout, /frame-src https:\/\/www\.youtube-nocookie\.com https:\/\/www\.youtube\.com https:\/\/vlibras\.gov\.br/);
  assert.match(layout, /font-src 'self' data: https:\/\/vlibras\.gov\.br https:\/\/cdn\.jsdelivr\.net/);
  // Portas perigosas continuam fechadas.
  assert.match(layout, /object-src 'none'/);
  assert.match(layout, /base-uri 'self'/);
});

test('vlibras: privacidade explica o carregamento sob demanda', () => {
  const privacidade = ler('src/pages/politica-de-privacidade.astro');
  assert.match(privacidade, /VLibras \(tradução para Libras\)/);
  assert.match(privacidade, /somente quando você toca no botão/);
});
