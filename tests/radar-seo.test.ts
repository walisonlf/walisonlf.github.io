import test from 'node:test';
import assert from 'node:assert/strict';
import { abreviarTituloParaDescricao } from '../src/lib/radar-seo.mjs';

test('SEO do Radar preserva o número do ato ao abreviar títulos longos', () => {
  const numero11 = 'ATO TÉCNICO CONJUNTO RFB/SUANA/CGIBS/DIRETORIA-EXECUTIVA Nº 11, DE 10 DE NOVEMBRO DE 2026';
  const numero12 = 'ATO TÉCNICO CONJUNTO RFB/SUANA/CGIBS/DIRETORIA-EXECUTIVA Nº 12, DE 10 DE NOVEMBRO DE 2026';

  const abreviado11 = abreviarTituloParaDescricao(numero11);
  const abreviado12 = abreviarTituloParaDescricao(numero12);

  assert.match(abreviado11, /Nº 11/i);
  assert.match(abreviado12, /Nº 12/i);
  assert.notEqual(abreviado11, abreviado12);
  assert.ok(abreviado11.length <= 56);
  assert.ok(abreviado12.length <= 56);
});

test('SEO do Radar mantém títulos curtos sem alteração', () => {
  const titulo = 'Receita Federal publica nova orientação sobre IBS';
  assert.equal(abreviarTituloParaDescricao(titulo), titulo);
});
