import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { impactoDaCategoria } from '../src/data/radar-impacto.ts';
import { navegacaoPrincipal } from '../src/config/navegacao.ts';
import { ferramentas } from '../src/config/ferramentas.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('descoberta: menu Ferramentas é link direto ao catálogo (1 clique)', () => {
  const item = navegacaoPrincipal.find((i) => i.rotulo === 'Ferramentas');
  assert.equal(item?.href, '/ferramentas/');
  assert.ok(!item?.itens?.length, 'sem submenu escondendo o catálogo');
});

test('descoberta: faixa na home após os cards de problema, 4 principais + todas', () => {
  const home = ler('src/pages/index.astro');
  const faixa = home.indexOf('home-ferramentas-faixa');
  assert.ok(faixa > home.indexOf('home-solutions'), 'faixa depois dos cards de problema');
  assert.ok(faixa < home.indexOf('home-metodo'), 'faixa antes do método');
  for (const href of [
    '/ferramentas/assistente-fiscal/',
    '/ferramentas/simulador-cbs-ibs-margem/',
    '/ferramentas/calculadora-split-payment/',
    '/ferramentas/checklist-reforma-2027/',
  ]) {
    assert.ok(home.slice(faixa, faixa + 1600).includes(`href="${href}"`), href);
  }
  assert.ok(home.includes('Todas as {ferramentas.length} ferramentas'));
  assert.equal(ferramentas.length, 20);
});

test('descoberta: notícia do Radar leva à ferramenta certa por categoria', () => {
  const hrefs = (categoria: string) => {
    const impacto = impactoDaCategoria(categoria);
    return (impacto.ferramentas ?? (impacto.ferramenta ? [impacto.ferramenta] : [])).map((f) => f.href);
  };
  assert.ok(hrefs('NFS-e').includes('/ferramentas/consulta-iss/'));
  assert.ok(hrefs('Reforma Tributária').includes('/ferramentas/checklist-reforma-2027/'));
  assert.ok(hrefs('Reforma Tributária').includes('/ferramentas/simulador-cbs-ibs-margem/'));
  assert.ok(hrefs('Tecnologia e ERP').includes('/ferramentas/checklist-erp-cadastro/'));
  assert.ok(hrefs('ICMS').includes('/ferramentas/analisador-fiscal/'));
  for (const categoria of ['NFS-e', 'Reforma Tributária', 'ICMS', 'CBS', 'Simples Nacional']) {
    for (const href of hrefs(categoria)) assert.ok(href.endsWith('/'), href);
  }
});

test('descoberta: Consulta ISS no grupo de cadastro e sinônimos na busca', () => {
  const catalogo = ler('src/pages/ferramentas/index.astro');
  assert.ok(catalogo.includes("'consulta-cnae-ibge', 'consulta-iss'"));
  for (const termo of ['nota', 'alíquota', 'preço', 'caixa', 'cadastro', 'xml']) {
    assert.ok(catalogo.toLowerCase().includes(termo), termo);
  }
  assert.ok(catalogo.includes('sinonimosBusca[ferramenta.slug]'));
});

test('descoberta: bloco comece por aqui com 4 portas, sem inventar uso', () => {
  const catalogo = ler('src/pages/ferramentas/index.astro');
  assert.ok(catalogo.includes('Comece por aqui'));
  assert.ok(catalogo.includes('Quatro portas de entrada'));
  assert.ok(!/mais usad/i.test(catalogo), 'sem ranking de uso inventado');
});

test('consolidação: home tem uma vitrine de ferramentas, sem blocos repetidos', () => {
  const home = ler('src/pages/index.astro');
  assert.equal((home.match(/home-ferramentas-faixa"/g) ?? []).length, 1, 'uma faixa');
  assert.ok(!home.includes('Quer testar antes de contratar?'), 'sem seção duplicada');
  assert.ok(!home.includes('aria-label="Pesquisa Tributária gratuita"'), 'sem card duplicado');
  const contar = (href: string) => (home.match(new RegExp(`href="${href}"`, 'g')) ?? []).length;
  assert.equal(contar('/ferramentas/assistente-fiscal/'), 2, 'hero + faixa');
  assert.equal(contar('/ferramentas/simulador-cbs-ibs-margem/'), 2, 'faixa jan–fev/2027 + faixa de ferramentas');
  assert.equal(contar('/ferramentas/calculadora-split-payment/'), 1);
  assert.equal(contar('/ferramentas/checklist-reforma-2027/'), 1);
  assert.equal(contar('/ferramentas/'), 1, 'catálogo uma vez na faixa');
});
