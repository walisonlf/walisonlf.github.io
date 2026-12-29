import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modulosFiltroNotas, notasSap, revisaoCatalogoNotas } from '../src/data/sap-notas.ts';

const PAGINA = readFileSync(new URL('../src/pages/sap-reforma/notas.astro', import.meta.url), 'utf8');
const CENTRAL = readFileSync(new URL('../src/pages/sap-reforma.astro', import.meta.url), 'utf8');

test('catálogo de SAP Notes só inclui IDs e referências SAP Help explícitos', () => {
  assert.equal(revisaoCatalogoNotas, '2026-12-29');
  assert.ok(notasSap.length >= 8);
  for (const item of notasSap) {
    assert.ok(item.ids.length > 0);
    assert.ok(item.ids.every((id) => /^\d{7}$/.test(id)));
    assert.match(item.documentacao, /^https:\/\/help\.sap\.com\//);
    assert.ok(item.documentacaoTitulo);
    assert.ok(item.orientacao);
    assert.ok(item.ressalva);
    assert.ok(item.objetos.length > 0);
    assert.ok(item.modulos.length > 0);
    assert.ok(item.releases.length > 0);
  }
});

test('catálogo separa SAP ERP (ECC) de SAP S/4HANA e destaca escopo especializado', () => {
  const ecc = notasSap.find((item) => item.ids.includes('3810005'));
  const util = notasSap.find((item) => item.ids.includes('3644470'));
  assert.ok(ecc);
  assert.equal(ecc.familia, 'ecc');
  assert.match(ecc.produto, /ECC/);
  assert.match(ecc.ressalva, /não é a referência geral|não usar/i);
  assert.ok(util);
  assert.equal(util.familia, 'especializado');
  assert.match(util.ressalva, /IS-U|Utilities/);
});

test('catálogo possui filtros, fonte da documentação e alerta de aplicação por ambiente', () => {
  assert.ok(modulosFiltroNotas.some((item) => item.value === 'SD'));
  assert.ok(modulosFiltroNotas.some((item) => item.value === 'MM'));
  assert.match(PAGINA, /data-filtro-nota/);
  assert.match(PAGINA, /SAP for Me/);
  assert.match(PAGINA, /não significa que a SAP Note esteja instalada/i);
  assert.match(PAGINA, /data-total-notas/);
  assert.match(CENTRAL, /\/sap-reforma\/notas\//);
});
