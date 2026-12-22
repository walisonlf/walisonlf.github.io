import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel: string) => fs.readFileSync(path.join(raiz, rel), 'utf8');

test('tabelas largas viram cards no celular, sem cabeçalho quebrado', () => {
  const css = ler('src/styles/global.css');
  assert.match(css, /\.table-cards-mobile tbody td::before/);
  assert.match(css, /content: attr\(data-label\)/);
  assert.match(css, /code \{ overflow-wrap: anywhere/);

  const fontes = ler('src/pages/fontes-e-tabelas.astro');
  assert.match(fontes, /class="table table-cards-mobile"/);
  for (const rotulo of ['Descrição oficial', 'Documentos indicados', 'Vigência IBS', 'Vigência CBS', 'Apropriação / dedução']) {
    assert.match(fontes, new RegExp(`data-label="${rotulo}"`));
  }

  const planos = ler('src/pages/servicos-e-planos.astro');
  assert.match(planos, /class="compare-table table-cards-mobile"/);
  assert.doesNotMatch(planos, /Deslize a tabela para o lado/);
});

test('radar sem erro técnico cru e RSS depois das publicações', () => {
  const radar = ler('src/pages/radar-tributario/index.astro');
  assert.doesNotMatch(radar, /erro não informado/);
  assert.match(radar, /erroAmigavel\(fonte\.erro\)/);
  assert.ok(radar.indexOf('data-lista-radar') < radar.indexOf('radar-feeds'));
});

test('consultoria redireciona e busca cClassTrib é limitada', () => {
  assert.match(ler('astro.config.mjs'), /'\/consultoria': '\/consultoria-fiscal\/'/);
  assert.match(ler('src/pages/ferramentas/busca-ncm-cclasstrib.astro'), /buscarCClassTrib\(itensCClass, consulta, 50\)/);
});

// Regressão mobile 22/12/2026.
