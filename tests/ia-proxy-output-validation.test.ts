import assert from 'node:assert/strict';
import test from 'node:test';
import { validarSaidaIA } from '../ia-proxy/lib.mjs';

const payload = {
  trechos: [{
    id: 'glossario-ibs',
    fonteUrl: 'https://wlfsolucoesfiscais.online/glossario/ibs',
  }],
};

test('validador aceita resposta direta fundamentada sem seções opcionais', () => {
  const resposta = {
    resposta: 'O IBS é o Imposto sobre Bens e Serviços, previsto na Reforma Tributária.',
    fundamentacao: [],
    aplicacaoPratica: [],
    pontosAtencao: [],
    informacoesPendentes: [],
    fontes: ['glossario-ibs'],
    tipo: 'glossario',
    certeza: 'alta',
    limitacoes: [],
    validacaoHumana: true,
  };
  const validada = validarSaidaIA(resposta, payload);
  assert.ok(validada);
  assert.equal(validada.resposta, resposta.resposta);
  assert.deepEqual(validada.fundamentacao, []);
  assert.deepEqual(validada.aplicacaoPratica, []);
  assert.deepEqual(validada.pontosAtencao, []);
  assert.deepEqual(validada.fontes, ['glossario-ibs']);
});

test('validador continua rejeitando resposta direta sem fonte raiz', () => {
  const resposta = {
    resposta: 'O IBS é o Imposto sobre Bens e Serviços, previsto na Reforma Tributária.',
    fundamentacao: [],
    aplicacaoPratica: [],
    pontosAtencao: [],
    informacoesPendentes: [],
    fontes: [],
    tipo: 'glossario',
    certeza: 'alta',
    limitacoes: [],
    validacaoHumana: true,
  };
  assert.equal(validarSaidaIA(resposta, payload), null);
});

test('validador rejeita URL bruta em resposta textual', () => {
  const resposta = {
    resposta: 'O IBS é o Imposto sobre Bens e Serviços. Consulte https://example.com para detalhes.',
    fundamentacao: [],
    aplicacaoPratica: [],
    pontosAtencao: [],
    informacoesPendentes: [],
    fontes: ['glossario-ibs'],
    tipo: 'glossario',
    certeza: 'alta',
    limitacoes: [],
    validacaoHumana: true,
  };
  assert.equal(validarSaidaIA(resposta, payload), null);
});
