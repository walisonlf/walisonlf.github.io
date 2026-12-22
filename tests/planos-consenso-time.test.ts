import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('planos: consenso do time sem exagero nem dado inventado', () => {
  const card = ler('src/components/PlanCard.astro');
  const planos = ler('src/config/planos.ts');
  assert.match(card, />\s*Recomendado\s*</);
  assert.doesNotMatch(card, /Plano recomendado/);
  assert.match(card, /border: 1px solid var\(--gold-500\)/);
  assert.doesNotMatch(card, /linear-gradient\(180deg, rgba\(201, 165, 72/);
  assert.doesNotMatch(card, /variante=\{plano\.recomendado \? 'gold'/);
  assert.match(planos, /Recomendado para Lucro Real ou Presumido com operação interestadual, ICMS-ST, DIFAL ou créditos a avaliar\./);
  assert.match(planos, /O valor final é definido após o diagnóstico, conforme o volume de itens/);
  assert.match(card, /plano__prazo/);
  assert.match(card, /Sem compromisso · resposta em horário comercial/);
  for (const rel of ['src/pages/index.astro', 'src/pages/servicos-e-planos.astro']) {
    const pagina = ler(rel);
    assert.match(pagina, /CRC ativo MG-132497\/O/, rel);
    assert.match(pagina, /15\+ anos de/, rel);
    assert.match(pagina, /informações da\s+empresa tratadas com confidencialidade/, rel);
  }
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
});
