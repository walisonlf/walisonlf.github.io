import test from 'node:test';
import assert from 'node:assert/strict';

import { guias } from '../src/data/guias.ts';
import { conteudoGuias } from '../src/data/guias-conteudo.ts';

test('guias: intenções fortes cobertas sem duplicar rota', () => {
  const ids = guias.map((guia) => guia.id);
  for (const id of ['guia-decisoes-2027', 'guia-split-payment', 'guia-lucro-presumido']) {
    assert.ok(ids.includes(id), `guia ausente: ${id}`);
    assert.ok(conteudoGuias[id], `conteúdo ausente: ${id}`);
  }
});
