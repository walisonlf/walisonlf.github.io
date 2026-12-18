import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../src/styles/ferramentas.css', import.meta.url), 'utf8');
const PAGINA_SPLIT = readFileSync(new URL('../src/pages/ferramentas/calculadora-split-payment.astro', import.meta.url), 'utf8');

test('Split Payment: mantém resultados e gráficos dentro da largura em telas móveis', () => {
  assert.match(CSS, /\.wlf-tool,[\s\S]*?\.tabela-scroll\s*\{[^}]*min-width:\s*0/s);
  assert.match(CSS, /\.tabela-scroll\s*\{[^}]*overflow-x:\s*auto/s);
  assert.match(CSS, /@media \(max-width: 560px\)[\s\S]*?\.metricas,[\s\S]*?\.cenarios\s*\{[^}]*grid-template-columns:\s*1fr/s);
  assert.match(CSS, /\.tabela-resultado--cards-mobile tbody td\s*\{[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(CSS, /@media \(max-width: 560px\)[\s\S]*?\.grafico__valor\s*\{[^}]*white-space:\s*normal/s);
  assert.match(CSS, /@media \(max-width: 380px\)[\s\S]*?\.tool-box,[\s\S]*?\.tool-resultado\s*\{[^}]*padding:\s*1rem/s);
  assert.match(PAGINA_SPLIT, /tabela-resultado--cards-mobile/);
  assert.match(PAGINA_SPLIT, /class="tabela-scroll"/);
});
