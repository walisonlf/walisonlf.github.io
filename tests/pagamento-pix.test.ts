import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8').replace(/\s+/g, ' ');

test('pagamento Pix metade/metade com nota nas páginas de compra', () => {
  const superficies = [
    'src/components/PagamentoPix.astro',
    'src/config/planos.ts',
    'src/data/faq.ts',
    'src/data/consultoria.ts',
    'src/pages/index.astro',
    'src/pages/servicos-e-planos.astro',
    'src/pages/diagnostico-reforma-2027.astro',
    'src/pages/consultoria-fiscal.astro',
    'src/pages/contato.astro',
  ];
  for (const rel of superficies) {
    const texto = ler(rel);
    assert.match(texto, /Pix/, rel);
    assert.match(texto, /metade no início/, rel);
    assert.match(texto, /metade na entrega/, rel);
    assert.match(texto, /nota fiscal/, rel);
    assert.doesNotMatch(texto, /parcelamento no cartão|desconto no Pix/i, rel);
  }
  assert.match(ler('src/data/faq.ts'), /proposta fechada por escrito/);
  assert.match(ler('src/pages/contato.astro'), /nunca pedimos sua senha nem seu certificado digital/);
});

// Condição decidida por Walison em 2026-12-22.

test('Pix uma vez abaixo dos cards, sem repetir em cada card', () => {
  assert.doesNotMatch(ler('src/components/PlanCard.astro'), /Pix: metade/);
  const secao = ler('src/components/SecaoPlanos.astro');
  assert.equal((secao.match(/<PagamentoPix \/>/g) ?? []).length, 1);
  assert.ok(secao.indexOf('secao-planos__grade') < secao.indexOf('<PagamentoPix />'));
});
