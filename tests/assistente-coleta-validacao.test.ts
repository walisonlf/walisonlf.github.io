import test from 'node:test';
import assert from 'node:assert/strict';

import { validarColeta, validarDataISO, validarUF } from '../src/lib/assistente/coleta.ts';

test('UF: aceita somente as 27 unidades federativas e normaliza para maiúsculas', () => {
  const ufs = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
  ];

  for (const uf of ufs) assert.equal(validarUF(uf.toLowerCase()), uf);
  assert.equal(validarUF('XX'), null);
  assert.equal(validarUF('ZZ'), null);
  assert.equal(validarUF('BR'), null);
  assert.equal(validarUF('M'), null);
  assert.equal(validarUF('MG1'), null);
});

test('Coleta: rejeita UF inexistente sem conservar o valor inválido', () => {
  const resultado = validarColeta('icms', {
    regime: 'presumido',
    ufOrigem: 'MG',
    ufDestino: 'ZZ',
    tipoOperacao: 'venda-mercadoria',
    descricao: 'Venda interestadual de mercadoria para revenda.',
  });

  assert.equal(resultado.ok, false);
  assert.ok(resultado.erros.some((erro) => /UF de destino.*sigla de UF válida/i.test(erro)));
  assert.equal(resultado.dados.ufDestino, undefined);
  assert.equal(resultado.dados.ufOrigem, 'MG');
});

test('Datas: valida calendário real, incluindo anos bissextos', () => {
  assert.equal(validarDataISO('2024-02-29'), '2024-02-29');
  assert.equal(validarDataISO('2026-12-18'), '2026-12-18');
  assert.equal(validarDataISO('2026-02-29'), null);
  assert.equal(validarDataISO('2026-13-01'), null);
  assert.equal(validarDataISO('2026-04-31'), null);
  assert.equal(validarDataISO('18/12/2026'), null);
});

test('Privacidade local: bloqueia telefone e chave de acesso e não devolve o texto sensível', () => {
  const telefone = validarColeta('erros', {
    descricao: 'Falha na emissão. Contato do cliente: (31) 98765-4321.',
  });
  assert.equal(telefone.ok, false);
  assert.ok(telefone.alertasPii.some((alerta) => /telefone/i.test(alerta)));
  assert.equal(telefone.dados.descricao, undefined);

  const chave = validarColeta('erros', {
    descricao: 'Conferir documento 12345678901234567890123456789012345678901234.',
  });
  assert.equal(chave.ok, false);
  assert.ok(chave.alertasPii.length > 0);
  assert.equal(chave.dados.descricao, undefined);
});

test('Valores: interpreta moeda no padrão brasileiro sem alterar a precisão informada', () => {
  const resultado = validarColeta('cenarios', {
    valorVenda: 'R$ 1.234,56',
    custo: 'R$ 300,00',
    percentualAtual: '10,5',
    percentualHipotetico: '12,75',
  });

  assert.equal(resultado.ok, true);
  assert.equal(resultado.dados.valorVenda, 1234.56);
  assert.equal(resultado.dados.custo, 300);
  assert.equal(resultado.dados.percentualAtual, 10.5);
  assert.equal(resultado.dados.percentualHipotetico, 12.75);
});
