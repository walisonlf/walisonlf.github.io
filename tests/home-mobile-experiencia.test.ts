import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('home mobile: primeira dobra sem preços, com acesso claro aos planos', () => {
  const home = ler('src/pages/index.astro');
  const inicioHero = home.indexOf('<section class="home-hero-clean">');
  const fimHero = home.indexOf('<section class="home-trust"');
  assert.ok(inicioHero >= 0 && fimHero > inicioHero, 'estrutura do hero e da faixa de confiança deve existir');
  const hero = home.slice(inicioHero, fimHero);

  assert.doesNotMatch(hero, /R\$\s?990|R\$\s?2\.200|50% na contratação/);
  assert.match(hero, /Planos com escopo definido e investimento transparente/);
  assert.match(hero, /href="#planos"/);
  assert.match(hero, /Conheça os planos e preços/);
  assert.match(home, /<SecaoPlanos compacto mostrarComparacao>/);

  const planos = ler('src/config/planos.ts');
  assert.match(planos, /preco: 'R\$ 990'/);
  assert.match(planos, /preco: 'R\$ 2\.200'/);
  assert.match(planos, /preco: 'A partir de R\$ 3\.900'/);
  assert.match(planos, /50% na contratação e 50% na entrega, com nota fiscal/);
});

test('home mobile: primeiro bloco reduz texto e mantém a proposta técnica', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /Prepare sua empresa para a Reforma Tributária de 2027\./);
  assert.match(home, /A WLF analisa documentos, apuração, cadastros e sistemas/);
  assert.match(home, /diagnóstico técnico, prioridades e um plano de ação claro/);
  assert.match(home, /Lucro Real e Presumido/);
  assert.match(home, /Clareza sobre impactos, riscos e prioridades para agir/);
  assert.match(home, /Pesquisar grátis, com fonte/);
  assert.match(home, /Quero preparar minha empresa para 2027/);
});

test('home mobile: mensagem de preço discreta e responsiva, sem cartões na primeira dobra', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /home-hero-clean__preco-resumo/);
  assert.match(home, /home-hero-clean__preco-resumo\s*\{[^}]*display:\s*flex/);
  assert.match(home, /@media \(max-width: 560px\)[\s\S]*home-hero-clean h1/);
  assert.match(home, /home-hero-clean__preco-resumo a/);
  assert.doesNotMatch(home, /home-hero-clean__preco-planos|home-hero-clean__preco-item/);
});
