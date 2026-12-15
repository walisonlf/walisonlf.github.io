import test from 'node:test';
import assert from 'node:assert/strict';

import {
  avaliarQuiz,
  perguntasQuiz,
  resultadoTexto,
} from '../src/lib/ferramentas/qual-plano.ts';

test('qual-plano: três perguntas com três opções cada', () => {
  assert.equal(perguntasQuiz.length, 3);
  for (const p of perguntasQuiz) {
    assert.equal(p.opcoes.length, 3);
    assert.ok(['a', 'b', 'c'].includes(p.opcoes[0]!.id));
  }
});

test('qual-plano: todas essenciais -> Diagnóstico Essencial', () => {
  const resultado = avaliarQuiz(['a', 'a', 'a']);
  assert.equal(resultado.plano, 'essencial');
  assert.ok(resultado.justificativa.includes('primeiro retrato'));
  assert.equal(resultado.whatsappContexto, 'planoEssencial');
});

test('qual-plano: todas completas -> Diagnóstico Completo', () => {
  const resultado = avaliarQuiz(['b', 'b', 'b']);
  assert.equal(resultado.plano, 'completo');
  assert.ok(resultado.justificativa.includes('aprofundada'));
  assert.equal(resultado.whatsappContexto, 'planoCompleto');
});

test('qual-plano: todas correcao -> Completo + Correção Assistida', () => {
  const resultado = avaliarQuiz(['c', 'c', 'c']);
  assert.equal(resultado.plano, 'correcao-assistida');
  assert.ok(resultado.justificativa.includes('correção'));
  assert.equal(resultado.whatsappContexto, 'planoCorrecao');
});

test('qual-plano: empate entre completo e essencial vence completo', () => {
  // q1 essencial, q2 completo, q3 completo -> 2 completo, 1 essencial
  const resultado = avaliarQuiz(['a', 'b', 'b']);
  assert.equal(resultado.plano, 'completo');
});

test('qual-plano: resultadoTexto retorna nomes corretos', () => {
  assert.equal(resultadoTexto('essencial'), 'Diagnóstico Essencial');
  assert.equal(resultadoTexto('completo'), 'Diagnóstico Completo Reforma 2027');
  assert.equal(
    resultadoTexto('correcao-assistida'),
    'Completo + Correção Assistida',
  );
  assert.equal(resultadoTexto('essencial' as never), 'Diagnóstico Essencial');
});
