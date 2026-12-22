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
  assert.match(planos, /Plano central para Lucro Real ou Presumido: impacto da Reforma em preço, crédito e caixa, com operação interestadual, ICMS-ST, DIFAL e créditos conferidos junto\./);
  assert.match(planos, /Pagamento por Pix, com nota fiscal/);
  assert.match(planos, /Metade no início e metade na entrega, por Pix, com nota fiscal/);
  assert.match(planos, /O valor final é fechado por escrito antes de começar/);
  assert.match(card, /plano__prazo/);
  assert.match(card, /Sem compromisso · resposta em horário comercial/);
  for (const rel of ['src/pages/index.astro', 'src/pages/servicos-e-planos.astro']) {
    const pagina = ler(rel);
    assert.match(pagina, /CRC ativo MG-132497\/O/, rel);
    assert.match(pagina, /15\+ anos de/, rel);
    assert.match(pagina, /informações da\s+empresa tratadas com confidencialidade/, rel);
    // Reforma como gargalo central: Completo primeiro na exibição.
    assert.match(pagina, /const ordemPlanos = \['completo', 'essencial', 'correcao-assistida'\]/, rel);
  }
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
});
