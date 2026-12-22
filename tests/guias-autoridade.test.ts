import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { guias } from '../src/data/guias.ts';
import { conteudoGuias } from '../src/data/guias-conteudo.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('guias: intenções fortes cobertas sem duplicar rota', () => {
  const ids = guias.map((guia) => guia.id);
  for (const id of ['guia-decisoes-2027', 'guia-split-payment', 'guia-lucro-presumido']) {
    assert.ok(ids.includes(id), `guia ausente: ${id}`);
    assert.ok(conteudoGuias[id], `conteúdo ausente: ${id}`);
  }
  const caminhos = guias.map((guia) => guia.caminho);
  assert.equal(new Set(caminhos).size, caminhos.length, 'rota de guia duplicada');
  const titulos = guias.map((guia) => guia.titulo);
  assert.equal(new Set(titulos).size, titulos.length, 'título de guia duplicado');
});

test('guias: revisão atual, fontes oficiais e links com barra final', () => {
  for (const id of ['guia-decisoes-2027', 'guia-split-payment', 'guia-lucro-presumido']) {
    const guia = guias.find((item) => item.id === id);
    assert.ok(guia);
    assert.equal(guia.revisao, '2026-12-22', `${id}: revisão desatualizada`);
    assert.ok(
      guia.fontes.some((fonte) => fonte.includes('planalto.gov.br')),
      `${id}: sem fonte oficial do Planalto`,
    );
    const conteudo = conteudoGuias[id];
    assert.ok(conteudo, `${id}: conteúdo ausente`);
    assert.ok(conteudo.ferramenta.href.endsWith('/'), `${id}: ferramenta sem barra final`);
    assert.ok(conteudo.plano.href.endsWith('/'), `${id}: plano sem barra final`);
  }
});

test('guias: referendo do STF tratado como pendente, sem antecipar resultado', () => {
  const texto = JSON.stringify(conteudoGuias);
  assert.ok(texto.includes('referendo do Plenário ainda pendente'));
  assert.ok(!/referendo (foi )?aprovad/i.test(texto), 'não afirmar referendo aprovado');
  assert.ok(!/plenário (confirmou|referendou)/i.test(texto), 'não afirmar decisão do plenário');
});

test('sobre: autoridade factual, sem inventar competência', () => {
  const sobre = ler('src/pages/sobre.astro') + ler('src/data/sobre.ts');
  for (const trecho of [
    'analista fiscal sênior',
    'CRC ativo',
    'mais de 15 anos',
    'SAP S/4HANA como Key User',
    'Tax One',
    'ICMS-ST',
    'DIFAL',
    'SPED',
    'DCTF',
    'ECF',
    'linkedin.com/in/walison-ferreira',
  ]) {
    assert.ok(sobre.toLowerCase().includes(trecho.toLowerCase()), `sobre sem: ${trecho}`);
  }
  assert.ok(!/SAP ECC|TAXBRA/i.test(sobre), 'sobre não pode citar SAP ECC/TAXBRA');
});
