import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('performance: fontes só latin/latin-ext, com swap e preload', () => {
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.ok(!layout.includes("import '@fontsource-variable/inter';"), 'pacote inteiro da Inter voltou');
  assert.ok(!layout.includes("import '@fontsource-variable/plus-jakarta-sans';"), 'pacote inteiro da Jakarta voltou');
  assert.match(layout, /inter-latin-wght-normal\.woff2\?url/);
  assert.match(layout, /plus-jakarta-sans-latin-wght-normal\.woff2\?url/);
  assert.match(layout, /font-display:swap/);
  assert.match(layout, /rel="preload" as="font"/);
});

test('performance: logotipo exibido no tamanho de uso (2x), não 800px', () => {
  assert.match(ler('src/pages/index.astro'), /width=\{160\}/);
  assert.match(ler('src/pages/index.astro'), /loading="eager"/);
  assert.match(ler('src/components/Footer.astro'), /width=\{264\}/);
  assert.match(ler('src/pages/contato.astro'), /width=\{264\}/);
});

test('acessibilidade: foco visível com contraste AA e skip link funcional', () => {
  const global = ler('src/styles/global.css');
  // gold-600 #8c6f28 sobre branco = 4,75:1; gold-500 era 2,34:1 (< 3:1 do foco).
  assert.match(global, /:focus-visible \{\s*outline: 3px solid var\(--gold-600\)/);
  assert.match(global, /--gold-700: #6b5315;/);
  const layout = ler('src/layouts/BaseLayout.astro');
  assert.match(layout, /class="skip-link" href="#conteudo"/);
  assert.match(layout, /<main id="conteudo" tabindex="-1">/);
  assert.match(global, /prefers-reduced-motion: reduce/);
});

test('acessibilidade: alvos de toque de pelo menos 44px', () => {
  assert.match(ler('src/styles/global.css'), /\.hero-links a \{[^}]*min-height: 44px/);
  assert.match(ler('src/styles/global.css'), /a\.badge \{\s*min-height: 44px/);
  assert.match(ler('src/components/Footer.astro'), /min-height: 44px/);
  assert.ok(!ler('src/components/Footer.astro').includes('min-height: 38px'));
  assert.match(ler('src/components/NewsCard.astro'), /\.news-card__salvar \{[^}]*min-height: 44px/);
  assert.match(ler('src/styles/assistente.css'), /\.assistente-filtros \.chip \{\s*min-height: 44px/);
  assert.ok(!ler('src/styles/diagnostico.css').includes('min-height: 40px'));
  const header = ler('src/components/Header.astro');
  assert.ok(!/\.header-home-mobile,\s*\.header-zap,\s*\.menu-botao \{\s*width: 40px/.test(header));
});

test('performance: índice de busca do card do Radar é truncado', () => {
  const card = ler('src/components/NewsCard.astro');
  assert.match(card, /resumo\.slice\(0, 230\)/);
  assert.match(card, /\(oQueInforma \?\? ''\)\.slice\(0, 160\)/);
  const indice = card.slice(card.indexOf('const busca')); assert.ok(!/^\s+resumo,$/m.test(indice), 'resumo integral voltou ao data-busca');
});

test('responsivo: cabeçalho cabe em 320px sem cortar o menu', () => {
  const header = ler('src/components/Header.astro');
  assert.match(header, /@media \(max-width: 380px\) \{[\s\S]*?\.marca__descritor \{\s*display: none;/);
});

test('performance: XML e SPED do Assistente carregam sob demanda', () => {
  const script = ler('src/scripts/assistente-fiscal.ts');
  assert.ok(!/^import .*assistente\/xml-analise/m.test(script));
  assert.ok(!/^import .*assistente\/sped/m.test(script));
  assert.match(script, /await import\('\.\.\/lib\/assistente\/xml-analise'\)/);
  assert.match(script, /await import\('\.\.\/lib\/assistente\/sped'\)/);
});

test('performance: motor e tabelas oficiais do Assistente carregam sob demanda', () => {
  const script = ler('src/scripts/assistente-fiscal.ts');
  // Regressão: import estático do motor/cadastro puxava tabelas oficiais
  // (~106 KB de NCM) para o carregamento inicial (401 KB -> 78 KB).
  assert.ok(!/^import .*assistente\/motor/m.test(script));
  assert.ok(!/^import .*assistente\/cadastro/m.test(script));
  assert.match(script, /await import\('\.\.\/lib\/assistente\/motor'\)/);
  assert.match(script, /LIMITE_CSV_CARACTERES,[\s\S]*?from '\.\.\/lib\/assistente\/tipos'/);
});
