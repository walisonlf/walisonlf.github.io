import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizarCodigoCnae,
  urlConsultaCnaeIbge,
  lerRegistroCnaeIbge,
} from '../src/lib/ferramentas/consulta-cnae.ts';

test('CNAE IBGE: normaliza o formato oficial de subclasse para sete dígitos', () => {
  assert.equal(normalizarCodigoCnae('6201-5/01'), '6201501');
  assert.equal(normalizarCodigoCnae('6201501'), '6201501');
  assert.equal(normalizarCodigoCnae(' 6201.5/01 '), '6201501');
});

test('CNAE IBGE: rejeita entradas incompletas ou com caracteres não permitidos', () => {
  assert.equal(normalizarCodigoCnae('6201-5/0'), null);
  assert.equal(normalizarCodigoCnae('62015010'), null);
  assert.equal(normalizarCodigoCnae('CNAE 6201501'), null);
  assert.equal(normalizarCodigoCnae(''), null);
  assert.equal(normalizarCodigoCnae(6201501), null);
});

test('CNAE IBGE: monta URL fixa e não aceita parâmetros injetados', () => {
  assert.equal(
    urlConsultaCnaeIbge('6201-5/01'),
    'https://servicodados.ibge.gov.br/api/v2/cnae/subclasses/6201501',
  );
  assert.throws(() => urlConsultaCnaeIbge('6201501/../classes'), /sete dígitos/);
});

test('CNAE IBGE: lê hierarquia aninhada no objeto classe conforme a API v2 oficial', () => {
  const resposta = [{
    id: '6201501',
    descricao: 'DESENVOLVIMENTO DE PROGRAMAS DE COMPUTADOR SOB ENCOMENDA',
    classe: {
      id: '62015',
      descricao: 'DESENVOLVIMENTO DE PROGRAMAS DE COMPUTADOR SOB ENCOMENDA',
      grupo: {
        id: '6201',
        descricao: 'DESENVOLVIMENTO DE PROGRAMAS DE COMPUTADOR SOB ENCOMENDA',
        divisao: {
          id: '62',
          descricao: 'ATIVIDADES DOS SERVIÇOS DE TECNOLOGIA DA INFORMAÇÃO',
          secao: { id: 'J', descricao: 'INFORMAÇÃO E COMUNICAÇÃO' },
        },
      },
    },
    observacoes: ['Esta subclasse compreende atividades de desenvolvimento sob encomenda.'],
    atividades: [{ id: '1', descricao: 'DESENVOLVIMENTO DE APLICATIVO INFORMÁTICO SOB ENCOMENDA' }],
  }];

  const registro = lerRegistroCnaeIbge(resposta, '6201501');
  assert.ok(registro);
  assert.equal(registro.codigo, '6201501');
  assert.equal(registro.descricao, 'DESENVOLVIMENTO DE PROGRAMAS DE COMPUTADOR SOB ENCOMENDA');
  assert.equal(registro.secao?.id, 'J');
  assert.equal(registro.secao?.descricao, 'INFORMAÇÃO E COMUNICAÇÃO');
  assert.equal(registro.divisao?.id, '62');
  assert.equal(registro.grupo?.id, '6201');
  assert.equal(registro.classe?.id, '62015');
  assert.deepEqual(registro.observacoes, ['Esta subclasse compreende atividades de desenvolvimento sob encomenda.']);
  assert.deepEqual(registro.atividades, ['DESENVOLVIMENTO DE APLICATIVO INFORMÁTICO SOB ENCOMENDA']);
});

test('CNAE IBGE: código inexistente com resposta vazia não gera falso resultado', () => {
  assert.equal(lerRegistroCnaeIbge([], '9999999'), null);
});

test('CNAE IBGE: mantém compatibilidade com resposta plana', () => {
  const resposta = {
    id: '6201501',
    descricao: 'DESCRIÇÃO DE TESTE',
    classe: { id: '62015', descricao: 'CLASSE DE TESTE' },
    grupo: {
      id: '6201',
      descricao: 'GRUPO DE TESTE',
      divisao: {
        id: '62',
        descricao: 'DIVISÃO DE TESTE',
        secao: { id: 'J', descricao: 'SEÇÃO DE TESTE' },
      },
    },
    observacoes: ['Nota explicativa de teste'],
    atividades: [{ id: '1', descricao: 'Atividade de teste' }],
  };

  const registro = lerRegistroCnaeIbge(resposta, '6201501');
  assert.ok(registro);
  assert.equal(registro.secao?.id, 'J');
  assert.equal(registro.divisao?.id, '62');
  assert.equal(registro.grupo?.id, '6201');
  assert.equal(registro.classe?.id, '62015');
  assert.deepEqual(registro.observacoes, ['Nota explicativa de teste']);
  assert.deepEqual(registro.atividades, ['Atividade de teste']);
});

test('CNAE IBGE: aceita resposta em lista, mas ignora outro código ou descrição ausente', () => {
  const registro = lerRegistroCnaeIbge([
    { id: '9999999', descricao: 'Outro código' },
    { id: '6201501', descricao: 'Código solicitado' },
  ], '6201501');
  assert.equal(registro?.descricao, 'Código solicitado');
  assert.equal(lerRegistroCnaeIbge({ id: '9999999', descricao: 'Outro' }, '6201501'), null);
  assert.equal(lerRegistroCnaeIbge({ id: '6201501' }, '6201501'), null);
});
