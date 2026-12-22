import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('layout: camada de evolução é a última da cascata no BaseLayout', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  const global = layout.indexOf("import '../styles/global.css';");
  const paginas = layout.indexOf("import '../styles/paginas.css';");
  const evolucao = layout.indexOf("import '../styles/layout.css';");
  assert.ok(global >= 0 && paginas > global, 'ordem global → paginas quebrada');
  assert.ok(evolucao > paginas, 'layout.css precisa vir depois de paginas.css');
});

test('layout: piso de leitura — rótulos e metadados sem texto minúsculo', () => {
  const css = ler('src/styles/layout.css');
  assert.match(css, /body \.eyebrow \{[^}]*font-size: 0\.82rem/);
  assert.match(css, /body \.badge \{[^}]*font-size: 0\.8rem/);
  assert.match(css, /body \.card__kicker \{[^}]*font-size: 0\.78rem/);
  assert.match(css, /body \.site-footer \.footer__titulo \{[^}]*font-size: 0\.82rem/);
  assert.match(css, /body \.tool-index__cat \{[^}]*font-size: 0\.76rem/);
  // Nenhuma regra desta camada volta a encolher texto abaixo de 0,76rem.
  const tamanhos = [...css.matchAll(/font-size:\s*(0\.\d+)rem/g)].map((m) => Number(m[1]));
  assert.ok(tamanhos.length > 0);
  assert.ok(Math.min(...tamanhos) >= 0.76, `fonte pequena demais: ${Math.min(...tamanhos)}rem`);
});

test('layout: respiro no desktop sem desfazer o ritmo enxuto do celular', () => {
  const css = ler('src/styles/layout.css');
  assert.match(css, /--section-y: clamp\(4rem, 7\.5vw, 7rem\)/);
  assert.match(
    css,
    /@media \(max-width: 767px\) \{[^}]*--section-y: clamp\(2\.9rem, 10vw, 3\.75rem\)/s,
  );
});

test('layout: diagnóstico e plano destaque em evidência, sem mexer em valores', () => {
  const css = ler('src/styles/layout.css');
  assert.match(css, /body \.home-solutions \.card--passo-um \{/);
  assert.match(css, /body \.plano--destaque\[class\] \{[^}]*border-width: 1px/);
  assert.match(css, /body \.plano \.plano__valor \{/);
  // A camada é só visual: nenhum preço, número ou link mora nela
  // (comentários fora da conta: eles citam o que a camada não toca).
  const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(
    !/R\$|wa\.me|whatsapp/i.test(semComentarios),
    'layout.css não pode carregar preço/WhatsApp',
  );
});

test('layout: alvos de toque generosos em ferramentas e diagnóstico', () => {
  const css = ler('src/styles/layout.css');
  assert.match(css, /body \.diag-opcao \{[^}]*min-height: 56px/);
  assert.match(css, /body \.btn--lg \{[^}]*min-height: 56px/);
  assert.match(css, /body \.input,[\s\S]*?min-height: 52px/);
});
