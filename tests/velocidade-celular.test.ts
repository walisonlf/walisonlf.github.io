import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), 'utf8');

test('velocidade celular: script do Radar só entra nas páginas do Radar', () => {
  const base = ler('src/layouts/BaseLayout.astro');
  assert.match(base, /const ehRadar =/);
  assert.match(base, /\{ehRadar && <RadarSalvarScript \/>\}/);
});

test('velocidade celular: beacon de visitas fora do caminho crítico', () => {
  const base = ler('src/layouts/BaseLayout.astro');
  assert.doesNotMatch(base, /<script defer src="https:\/\/static\.cloudflareinsights\.com/);
  assert.match(base, /requestIdleCallback\(carregarBeacon/);
  // A medição continua existindo (token presente), só muda o momento.
  assert.match(base, /7513c0f8303c4cf9b174be2cb2c2fad0/);
  // Meta de verificação do Search Console intacta.
  assert.match(base, /google-site-verification/);
});

test('velocidade celular: renderização preguiçosa abaixo da dobra', () => {
  const css = ler('src/styles/global.css');
  assert.match(css, /content-visibility: auto/);
  assert.match(css, /contain-intrinsic-size/);
});
