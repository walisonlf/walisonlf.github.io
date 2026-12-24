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
  // O identificador é reconstruído no cliente; na rota do mapa o beacon
  // carrega imediatamente para capturar a navegação inicial do funil.
  assert.match(base, /token: atob\('NzUxM2MwZjgzMDNjNGNmOWIxNzRiZTJjYjJjMmZhZDA='\)/);
  assert.match(base, /startsWith\('\/radar-tributario\/mapa-de-preparacao\/'\)/);
  assert.match(base, /spa: true/);
  // Meta de verificação do Search Console intacta.
  assert.match(base, /google-site-verification/);
});

test('velocidade celular: renderização preguiçosa abaixo da dobra', () => {
  const css = ler('src/styles/global.css');
  assert.match(css, /content-visibility: auto/);
  assert.match(css, /contain-intrinsic-size/);
});
