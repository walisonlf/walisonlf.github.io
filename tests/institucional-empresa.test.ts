import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('institucional: WLF empresa na frente, CNPJ visível e responsável técnico assinando', () => {
  const footer = ler('src/components/Footer.astro');
  assert.match(footer, /Empresa de consultoria fiscal/);
  assert.match(footer, /CNPJ \{site\.cnpj\}/);
  assert.match(footer, /Responsável técnico: Walison Leopoldino Ferreira · CRC MG-132497\/O/);
  const home = ler('src/pages/index.astro');
  assert.match(home, /Da identificação da causa à prevenção de novos erros/);
  assert.match(home, /CNPJ 70\.790\.875\/0001-10/);
  assert.match(home, /Você contrata a WLF\. Quem assina é quem analisa\./);
  assert.match(home, /Pesquisar grátis, com fonte/);
  const sobre = ler('src/pages/sobre.astro');
  assert.match(sobre, /Sobre a WLF Soluções Fiscais/);
  assert.match(sobre, /Dados da empresa/);
  assert.match(sobre, /CNPJ \{site\.cnpj\}/);
  assert.doesNotMatch(sobre, /fundador/i);
  for (const rel of ['src/pages/consultoria-fiscal.astro','src/pages/servicos-e-planos.astro','src/pages/autor.astro','src/data/sobre.ts']) {
    assert.match(ler(rel), /70\.790\.875\/0001-10/, rel);
    assert.doesNotMatch(ler(rel), /fundador/i, rel);
  }
  const base = ler('src/layouts/BaseLayout.astro');
  assert.match(base, /legalName: site\.razaoSocial/);
  assert.match(base, /taxID: site\.cnpj/);
});

test('planos no celular: entrada curta, comparativo de relance e card enxuto', () => {
  const home = ler('src/pages/index.astro');
  assert.doesNotMatch(home, /Essencial R\$ 990 · Completo Reforma 2027 R\$ 2\.200 · Completo \+ Correção Assistida a partir de R\$ 3\.900\. O que entra/);
  assert.match(home, /<SecaoPlanos compacto mostrarComparacao>/);
  assert.match(home, /href="\/servicos-e-planos\/#quiz-plano"/, 'home oferece entrada direta ao quiz de planos');
  const secao = ler('src/components/SecaoPlanos.astro');
  assert.match(secao, /A Reforma chegou\. Sua empresa está pronta\?/);
  assert.match(secao, /Preço fechado, escopo claro\. Escolha por onde começar\./);
  assert.match(secao, /\{planos\.map\(\(plano\) => <PlanCard/);
  const card = ler('src/components/PlanCard.astro');
  assert.match(card, /Você recebe/);
  assert.match(card, /plano__detalhes/);
  assert.match(card, /Ver detalhes do escopo/);
});
