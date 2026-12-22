import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ferramentas } from '../src/config/ferramentas.ts';
import { planos } from '../src/config/planos.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('polimento: hero da home com promessa direta, autoridade e um próximo passo', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /Onde sua empresa corre risco no fiscal\?/);
  assert.match(home, /Descubra antes da Reforma de 2027/);
  assert.match(home, /Lucro Real e do Lucro Presumido/);
  assert.match(home, /sem promessa de economia/);
  assert.match(home, /CRC MG-132497\/O/);
  assert.match(home, /15\+ anos/);
  assert.match(home, /fontes oficiais/);
  assert.match(home, /Pedir meu diagnóstico/);
  assert.match(home, /Ver planos e preços/);
  // Sem terceiro caminho competindo no hero.
  assert.doesNotMatch(home, /home-hero-clean__atalho/);
  // O que a pessoa recebe, dito no painel e nos cards.
  assert.match(home, /O que você recebe no diagnóstico/);
  assert.match(home, /Mapa de riscos por gravidade/);
  assert.ok((home.match(/Você sai com:/g) ?? []).length >= 3);
});

test('polimento: preços e atendimento intactos na mensagem', () => {
  assert.deepEqual(
    planos.map((plano) => plano.preco),
    ['R$ 990', 'R$ 2.200', 'A partir de R$ 3.900'],
  );
  const home = ler('src/pages/index.astro');
  assert.match(home, /planos-atalhos/);
  assert.match(ler('src/config/planos.ts'), /preco: 'R\$ 990'/);
  assert.match(ler('src/config/planos.ts'), /preco: 'R\$ 2\.200'/);
  assert.match(ler('src/config/planos.ts'), /preco: 'A partir de R\$ 3\.900'/);
  assert.match(home, /100% online/);
});

test('polimento: toda ferramenta diz o que a pessoa leva ao terminar', () => {
  assert.ok(ferramentas.length >= 15);
  for (const ferramenta of ferramentas) {
    assert.ok(
      ferramenta.resultado.trim().length >= 15,
      `${ferramenta.slug} sem resultado claro`,
    );
    assert.ok(ferramenta.resumo.trim().length >= 30, `${ferramenta.slug} sem resumo`);
  }
  const indice = ler('src/pages/ferramentas/index.astro');
  assert.match(indice, /Ferramentas fiscais gratuitas, sem cadastro/);
  assert.match(indice, /Você sai com:/);
  const layout = ler('src/layouts/FerramentaLayout.astro');
  assert.match(layout, /lead=\{ferramenta\.resumo\}/);
  assert.match(layout, /Você sai com:/);
});

test('polimento: heróis internos diretos e consistentes', () => {
  assert.match(ler('src/pages/radar-tributario/index.astro'), /O que mudou no fiscal/);
  assert.match(ler('src/pages/radar-tributario/index.astro'), /análise jurídica complementar/);
  assert.match(ler('src/pages/guias/index.astro'), /Guias fiscais gratuitos, em linguagem simples/);
  assert.match(ler('src/pages/regiao/index.astro'), /Consultoria fiscal em Contagem, BH e Betim/);
  assert.match(ler('src/pages/servicos-e-planos.astro'), /preço fechado, escopo claro/);
  assert.match(ler('src/pages/diagnostico-reforma-2027.astro'), /preço, prazo e o que você recebe/);
  assert.match(ler('src/pages/consultoria-fiscal.astro'), /CRC MG-132497\/O/);
  assert.match(ler('src/components/Footer.astro'), /CRC MG-132497\/O/);
  assert.match(ler('src/components/PlanCard.astro'), /Você recebe/);
});

test('polimento: camada visual com foco, resultado e botão largo no celular', () => {
  const css = ler('src/styles/layout.css');
  assert.match(css, /body \.card-resultado \{/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /body \.page-hero \.btn-row/);
  assert.match(css, /text-wrap: balance/);
});
