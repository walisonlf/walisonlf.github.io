import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('modelo de relatório: demonstra estrutura sem simular cliente ou resultado real', () => {
  const pagina = ler('src/pages/modelo-relatorio-diagnostico.astro');
  assert.match(pagina, /Exemplo ilustrativo/);
  assert.match(pagina, /não representa análise de cliente/);
  assert.match(pagina, /Evidência observada/);
  assert.match(pagina, /Impacto potencial/);
  assert.match(pagina, /Recomendação/);
  assert.match(pagina, /Plano de ação/);
  assert.match(pagina, /Premissas e limites/);
  assert.match(pagina, /não comprovam economia, redução de risco ou resultado financeiro/);
  assert.match(pagina, /@media\(max-width:700px\)/);
  assert.match(pagina, /CTAWhatsApp/);
});

test('home e planos apresentam o modelo demonstrativo de relatório', () => {
  const home = ler('src/pages/index.astro');
  const planos = ler('src/pages/servicos-e-planos.astro');
  assert.match(home, /Empresa identificada/);
  assert.match(home, /href="\/modelo-relatorio-diagnostico\//);
  assert.match(planos, /href="\/modelo-relatorio-diagnostico\//);
});
