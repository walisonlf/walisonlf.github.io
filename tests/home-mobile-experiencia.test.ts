import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('home mobile: preço em blocos escaneáveis, sem perder condições comerciais', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /class="home-hero-clean__preco-planos"/);
  assert.match(home, /<span>Diagnóstico Essencial<\/span>/);
  assert.match(home, /<strong>A partir de R\$ 990<\/strong>/);
  assert.match(home, /<span>Completo Reforma 2027<\/span>/);
  assert.match(home, /<strong>R\$ 2\.200<\/strong>/);
  assert.match(home, /Completo Reforma 2027: <strong>R\$ 2\.200<\/strong>/);
  assert.match(home, /class="home-hero-clean__preco-condicoes"/);
  assert.match(home, /50% na contratação e 50% na entrega/);
  assert.match(home, /com nota fiscal/);
  assert.match(home, /Escopo e prazo definidos antes do início/);
  assert.match(home, /ver planos e preços/);
  assert.match(home, /primeira conversa no WhatsApp, sem compromisso/);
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

test('home mobile: hierarquia responsiva e cards de preço têm layout próprio', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /home-hero-clean__preco-planos\s*\{[^}]*display:\s*grid/);
  assert.match(home, /home-hero-clean__preco-item\s*\{/);
  assert.match(home, /@media \(max-width: 560px\)[\s\S]*home-hero-clean h1/);
  assert.match(home, /home-hero-clean__preco-condicoes/);
});
