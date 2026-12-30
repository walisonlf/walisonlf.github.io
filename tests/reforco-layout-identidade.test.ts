import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('reforço: home mostra o método próprio e identificação empresarial objetiva', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /Da identificação da causa à prevenção de novos erros/);
  assert.match(home, /etapasMetodo/);
  assert.match(home, /Correção orientada e validada/);
  assert.match(home, /Empresa identificada/);
  // Exemplo de achado sempre marcado como ilustrativo, sem dado de cliente.
  assert.match(home, /exemplo simplificado/i); assert.match(home, /Não é de nenhum cliente/);
  assert.match(home, /Não é de nenhum cliente/);
});

test('reforço: hero convida aos planos sem exibir valores e ferramentas são nomeadas', () => {
  const home = ler('src/pages/index.astro');
  assert.match(home, /Planos com escopo definido e investimento transparente/);
  const heroInicio = home.indexOf('<section class="home-hero-clean">');
  const heroFim = home.indexOf('<section class="home-trust"');
  assert.ok(heroInicio >= 0 && heroFim > heroInicio);
  assert.doesNotMatch(home.slice(heroInicio, heroFim), /R\$\s?990|R\$\s?2\.200/);
  for (const slug of [
    'simulador-cbs-ibs-margem',
    'calculadora-split-payment',
    'checklist-reforma-2027',
  ]) {
    assert.ok(home.includes(`/ferramentas/${slug}`), `home sem ferramenta ${slug}`);
  }
  assert.ok((home.match(/Você sai com:/g) ?? []).length >= 3);
  assert.ok(ler('src/config/navegacao.ts').includes('/guias/'));
  assert.ok(ler('src/components/RadarDestaqueHome.astro').includes('href="/radar-tributario/"'));
  assert.ok(home.includes('href="/autor/"'));
});

test('reforço: identidade verificável no cabeçalho (rel=me) e GitHub na config', () => {
  const site = ler('src/config/site.ts');
  assert.ok(site.includes("github: 'https://github.com/walisonlf/walisonlf.github.io'"));
  const seo = ler('src/components/SEO.astro');
  for (const campo of ['site.linkedinEmpresa', 'site.facebook', 'site.instagram', 'site.github']) {
    assert.ok(seo.includes(`rel="me" href={${campo}}`), `SEO sem rel=me para ${campo}`);
  }
  assert.ok(seo.includes('article:author'));
  // WhatsApp continua fora da identidade sameAs/rel=me.
  assert.ok(!/rel="me"[^>]*wa\.me/.test(seo));
});


test('hero claro da home mantém contraste entre fundo, títulos, textos e painel', () => {
  const css = ler('src/styles/layout.css');
  const hero = css.slice(css.lastIndexOf('/* Correção de contraste do hero claro'));
  for (const regra of [
    /body \.home-hero-clean h1\s*\{[^}]*color:\s*var\(--navy-950/,
    /body \.home-hero-clean \.home-hero-clean__lead\s*\{[^}]*color:\s*var\(--ink-700/,
    /body \.home-hero-clean \.home-hero-clean__painel h2\s*\{[^}]*color:\s*var\(--navy-950/,
    /body \.home-hero-clean \.home-hero-clean__painel small,[\s\S]*?color:\s*var\(--ink-600/,
    /body \.home-hero-clean \.btn--outline\s*\{[^}]*color:\s*var\(--navy-900/,
  ]) assert.match(hero, regra);
});

test('home evita repetir a explicação de início e mantém um único fluxo de contratação', () => {
  const home = ler('src/pages/index.astro');
  assert.ok(!home.includes('class="home-comeca"'), 'fluxo duplicado dentro do exemplo de achados');
  assert.match(home, /class="home-compra__passos"/);
  assert.match(home, /Proposta fechada por escrito/);
  assert.match(home, /Arquivos com sigilo/);
});
