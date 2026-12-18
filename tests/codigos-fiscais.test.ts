import test from 'node:test';
import assert from 'node:assert/strict';
import { analisarCest, analisarCfop, rotuloAbrangenciaFiscal } from '../src/lib/assistente/codigos-fiscais.ts';

test('CFOP: formato e classificação por tipo de operação e abrangência', () => {
  const casos: Array<[string, 'entrada' | 'saida', 'interna' | 'interestadual' | 'exterior']> = [
    ['1102', 'entrada', 'interna'],
    ['2102', 'entrada', 'interestadual'],
    ['3102', 'entrada', 'exterior'],
    ['5102', 'saida', 'interna'],
    ['6102', 'saida', 'interestadual'],
    ['7102', 'saida', 'exterior'],
  ];
  for (const [codigo, tipo, abrangencia] of casos) {
    const analise = analisarCfop(codigo);
    assert.equal(analise.formatoValido, true, codigo);
    assert.equal(analise.tipoOperacao, tipo, codigo);
    assert.equal(analise.abrangencia, abrangencia, codigo);
    assert.deepEqual(analise.problemas, []);
  }
  assert.equal(analisarCfop('5.102').codigo, '5102');
  assert.equal(analisarCfop('5.102').formatoValido, true);
});

test('CFOP: rejeita tamanho e primeiro dígito inválidos', () => {
  const curto = analisarCfop('510');
  assert.equal(curto.formatoValido, false);
  assert.equal(curto.tipoOperacao, null);
  assert.match(curto.problemas[0] ?? '', /4 dígitos/);
  const longo = analisarCfop('51020');
  assert.equal(longo.formatoValido, false);
  const primeiro = analisarCfop('4102');
  assert.equal(primeiro.formatoValido, false);
  assert.match(primeiro.problemas.join(' '), /Primeiro dígito/);
  const zero = analisarCfop('0102');
  assert.equal(zero.formatoValido, false);
});

test('CEST: exige 7 dígitos e ignora máscara', () => {
  assert.deepEqual(analisarCest('1234567'), { codigo: '1234567', formatoValido: true, problemas: [] });
  assert.deepEqual(analisarCest('12.345.67'), { codigo: '1234567', formatoValido: true, problemas: [] });
  const invalido = analisarCest('123456');
  assert.equal(invalido.formatoValido, false);
  assert.match(invalido.problemas[0] ?? '', /7 dígitos/);
  assert.equal(rotuloAbrangenciaFiscal('interestadual'), 'interestadual');
  assert.equal(rotuloAbrangenciaFiscal(null), 'não identificada');
});
