import test from 'node:test';
import assert from 'node:assert/strict';

import * as ai from '../radar/lib/ai.mjs';

test('ai: extrairJson aceita JSON direto, com markdown e com texto ao redor', () => {
  assert.deepEqual(ai.extrairJson('{"resumo":"ok"}'), { resumo: 'ok' });
  assert.deepEqual(ai.extrairJson('```json\n{"resumo":"ok"}\n```'), { resumo: 'ok' });
  assert.deepEqual(ai.extrairJson('Texto antes {"a":1,"b":"x"} texto depois'), { a: 1, b: 'x' });
  assert.equal(ai.extrairJson('sem json'), null);
  assert.equal(ai.extrairJson(''), null);
});

test('ai: modelosIA lê lista separada por vírgula ou ponto e vírgula', () => {
  const originalModel = process.env.AI_MODEL;
  const originalModels = process.env.AI_MODELS;
  try {
    delete process.env.AI_MODELS;
    process.env.AI_MODEL = 'modelo-a, modelo-b;modelo-a\nmodelo-c';
    assert.deepEqual(ai.modelosIA(), ['modelo-a', 'modelo-b', 'modelo-c']);
    process.env.AI_MODEL = '';
    assert.deepEqual(ai.modelosIA(), ['gpt-4o-mini']);
  } finally {
    if (originalModel === undefined) delete process.env.AI_MODEL;
    else process.env.AI_MODEL = originalModel;
    if (originalModels === undefined) delete process.env.AI_MODELS;
    else process.env.AI_MODELS = originalModels;
  }
});

test('ai: sem AI_API_KEY a IA não está configurada', () => {
  const original = process.env.AI_API_KEY;
  try {
    delete process.env.AI_API_KEY;
    assert.equal(ai.iaConfigurada(), false);
    process.env.AI_API_KEY = 'teste';
    assert.equal(ai.iaConfigurada(), true);
  } finally {
    if (original === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = original;
  }
});

test('ai: timeouts e orçamento respeitam limites mínimos', () => {
  assert.ok(ai.iaTimeoutMs() >= 5000);
  assert.ok(ai.iaOrcamentoMs() >= 30000);
});
