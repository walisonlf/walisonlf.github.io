import test from 'node:test';
import assert from 'node:assert/strict';
import { FONTES_IS, ITENS_PREPARACAO_IS } from '../src/lib/ferramentas/checklist-imposto-seletivo.ts';

test('Checklist do Imposto Seletivo cobre preparação sem prometer classificação automática', () => {
  assert.equal(ITENS_PREPARACAO_IS.length, 10);
  assert.equal(new Set(ITENS_PREPARACAO_IS.map((item) => item.id)).size, ITENS_PREPARACAO_IS.length);
  assert.ok(ITENS_PREPARACAO_IS.every((item) => item.titulo.length > 10 && item.evidencia.length > 20));
  assert.ok(ITENS_PREPARACAO_IS.some((item) => /NCMIS/.test(item.evidencia)));
  assert.ok(ITENS_PREPARACAO_IS.some((item) => /cClassTribIS/.test(item.titulo)));
  assert.ok(ITENS_PREPARACAO_IS.some((item) => /CSTIS/.test(item.evidencia)));
  assert.ok(ITENS_PREPARACAO_IS.some((item) => /25\/01\/2027/.test(item.evidencia)));
  assert.ok(ITENS_PREPARACAO_IS.some((item) => /15\/03\/2027/.test(item.evidencia)));
  assert.ok(ITENS_PREPARACAO_IS.every((item) => ['essencial', 'importante'].includes(item.prioridade)));
});

test('Fontes do checklist são documentos oficiais HTTPS do Portal Nacional da NF-e', () => {
  for (const fonte of Object.values(FONTES_IS)) {
    assert.match(fonte.url, /^https:\/\/www\.nfe\.fazenda\.gov\.br\//);
    assert.ok(fonte.titulo.length > 15);
  }
  assert.match(FONTES_IS.informeTecnico.titulo, /IT 2026\.004 v1\.00/);
  assert.match(FONTES_IS.notaTecnica.titulo, /NT 2026\.013 v1\.00/);
});
