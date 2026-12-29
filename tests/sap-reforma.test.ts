import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dadosLandscape,
  objetosSap,
  revisaoSap,
  testesSap,
  trilhasSap,
} from '../src/data/sap-reforma.ts';

test('Roteiro WLF Reforma Lab contém trilhas e evidências para o ciclo fiscal SAP', () => {
  assert.equal(revisaoSap, '2026-12-29');
  assert.ok(trilhasSap.length >= 7);
  for (const trilha of trilhasSap) {
    assert.ok(trilha.titulo);
    assert.ok(trilha.objetivo);
    assert.ok(trilha.conferir.length >= 3);
    assert.ok(trilha.evidencia);
  }
});

test('Objetos SAP publicados têm referência oficial, URL segura e ressalva de versão', () => {
  assert.ok(objetosSap.length >= 6);
  for (const objeto of objetosSap) {
    assert.match(objeto.url, /^https:\/\/help\.sap\.com\//);
    assert.ok(objeto.referencia);
    assert.ok(objeto.ressalva);
  }
  assert.ok(objetosSap.some((item) => item.objetos.includes('J_1BTAX_SITNV')));
  assert.ok(objetosSap.some((item) => item.objetos.includes('J_1BTAXCODEV')));
  assert.ok(objetosSap.some((item) => item.objetos.includes('VBAP')));
});

test('Roteiro de testes e dados mínimos de landscape são acionáveis', () => {
  assert.ok(testesSap.length >= 6);
  assert.ok(testesSap.every((item) => item.cenario && item.verificar));
  assert.ok(dadosLandscape.length >= 5);
});
