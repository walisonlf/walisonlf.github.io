import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('cabeçalho: página inicial tem acesso direto em telas móveis e desktop', () => {
  const header = ler('src/components/Header.astro');
  const icon = ler('src/components/Icon.astro');

  assert.match(header, /class="header-home-mobile"/);
  assert.match(header, /aria-label="Ir para a página inicial"/);
  assert.match(header, /href="\/"[\s\S]{0,180}aria-current=\{caminhoAtual === '\/' \? 'page' : undefined\}/);
  assert.match(header, /class="navegacao__item navegacao__item--inicio"/);
  assert.match(header, /class:list=\{\['navegacao__link', 'navegacao__link--inicio'/);
  assert.match(header, /<span>Início<\/span>/);
  assert.match(header, /\.header-home-mobile\s*\{[\s\S]*?display: inline-flex/);
  assert.match(header, /\.navegacao__item--inicio\s*\{[\s\S]*?display: none/);
  // Menu desktop medido em produção (01/01/2027): em 1024px a navegação
  // estourava para 1248px, cortando "Sobre" e o CTA fora da tela em todas
  // as páginas. Desktop só a partir de 1280px; abaixo, menu hambúrguer.
  assert.match(header, /@media \(min-width: 1280px\)[\s\S]*?\.header-home-mobile\s*\{[\s\S]*?display: none/);
  assert.match(header, /@media \(min-width: 1280px\)[\s\S]*?\.navegacao__item--inicio\s*\{[\s\S]*?display: block/);
  assert.doesNotMatch(header, /@media \(min-width: 1024px\)/);
  assert.match(header, /matchMedia\('\(min-width: 1280px\)'\)/);
  assert.match(header, /@media \(max-width: 380px\)[\s\S]*?padding-inline: 1rem[\s\S]*?header-home-mobile/);
  assert.match(icon, /home: '<path/);
});

test('cabeçalho: navegação móvel mantém controle acessível e fechamento por teclado', () => {
  const header = ler('src/components/Header.astro');
  assert.match(header, /aria-expanded="false"/);
  assert.match(header, /aria-controls="menu-principal"/);
  assert.match(header, /data-menu-toggle/);
  assert.match(header, /data-menu/);
  assert.match(header, /event\.key === 'Escape'/);
  assert.match(header, /function fecharMenu\(\): void/);
  assert.match(header, /event\.key === 'Escape' && botao && botao\.getAttribute\('aria-expanded'\) === 'true'/);
  assert.match(header, /botao\.focus\(\{ preventScroll: true \}\)/);
});

test('navegação enxuta (M1): Consultoria, Ferramentas e Radar na frente', () => {
  const nav = ler('src/config/navegacao.ts');
  const ordem = ['Consultoria', 'Planos e preços', 'Ferramentas', 'Radar Tributário', 'Conteúdo', 'Sobre'];
  let pos = -1;
  for (const rotulo of ordem) {
    const i = nav.indexOf(`rotulo: '${rotulo}'`);
    assert.ok(i > pos, `${rotulo} fora de ordem no menu`);
    pos = i;
  }
  // Rodapé sem a coluna de 14 links.
  assert.ok(!nav.includes("titulo: 'Inteligência fiscal'"));
  assert.ok(nav.includes("titulo: 'Ferramentas e conteúdo'"));
});

test('home (M2): diagnóstico como passo nº 1', () => {
  const home = ler('src/pages/index.astro');
  assert.ok(home.includes('Passo nº 1 · Diagnóstico Reforma 2027'));
  assert.ok(home.includes('card--passo-um'));
  assert.ok(home.includes('href="#planos"'));
});
