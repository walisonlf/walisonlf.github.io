import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

// Revisor diário 2027-01-01: título com letter-spacing muito negativo colava
// as palavras na tela ("Preparesua empresapara"), o CTA do hero ficava abaixo
// da dobra em desktop 1920x959 e as setas do Radar cobriam o texto dos cards.
test('revisor 2027-01-01: hero legível, compacto e sem palavra colada', () => {
  const home = ler('src/pages/index.astro');
  assert.doesNotMatch(home, /letter-spacing:\s*-0?\.(04|045|055)em/);
  assert.match(home, /padding-block: clamp\(2\.75rem, 4\.5vw, 4rem\)/);
  const layout = ler('src/styles/layout.css');
  assert.doesNotMatch(layout, /letter-spacing:\s*-0\.04em/);
});

test('revisor 2027-01-01: setas do Radar fora dos cards e espaço após nota fiscal', () => {
  const radar = ler('src/components/RadarDestaqueHome.astro');
  assert.match(radar, /\.radar-destaque__carrossel \{[^}]*padding-inline: 3\.25rem/);
  assert.doesNotMatch(radar, /left: -0\.6rem|right: -0\.6rem/);
  const pix = ler('src/components/PagamentoPix.astro');
  assert.match(pix, /com nota fiscal\.<\/strong>\{' '\}/);
});
