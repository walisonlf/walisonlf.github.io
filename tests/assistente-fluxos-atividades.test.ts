import test from 'node:test';
import assert from 'node:assert/strict';

import { montarBaseAssistente } from '../src/lib/assistente-base.ts';
import { executarAnalise } from '../src/lib/assistente/motor.ts';
import { camposPorAtividade } from '../src/lib/assistente/coleta.ts';

const base = montarBaseAssistente();

const OPERACAO = {
  regime: 'presumido',
  ufOrigem: 'MG',
  ufDestino: 'SP',
  tipoOperacao: 'venda-mercadoria',
  descricao: 'Venda interestadual de mercadoria para revenda.',
  finalidade: 'revenda',
  ncm: '10063021',
  documento: 'nfe',
  valor: 10000,
  temSt: 'sim',
  temCredito: 'nao-sei',
};

test('Atividade ICMS: entrega tributos, documentos e providências sem fixar alíquota', () => {
  const resposta = executarAnalise({
    atividade: 'icms',
    dados: OPERACAO,
    base,
    data: '2026-12-18',
  });

  assert.equal(resposta.titulo, 'Análise de ICMS, substituição tributária e DIFAL');
  assert.ok(resposta.secoes.some((secao) => secao.id === 'tributos'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'documentos'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'providencias'));
  assert.match(resposta.conclusao, /não fixa alíquota/i);
});

test('Atividade de erros: transforma rejeição informada em roteiro e pendências explícitas', () => {
  const resposta = executarAnalise({
    atividade: 'erros',
    dados: {
      descricao: 'Rejeição na emissão de NF-e por divergência de CST.',
      codigoErro: 'cStat 999',
      documento: 'NF-e',
      periodo: '12/2026',
    },
    base,
    data: '2026-12-18',
  });

  assert.equal(resposta.titulo, 'Investigação de erro tributário');
  assert.ok(resposta.secoes.some((secao) => secao.id === 'roteiro'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'pendentes'));
  assert.equal(resposta.informacoesPendentes.length, 0);
  assert.ok(resposta.achados.length > 0);
});

test('Atividade PIS/COFINS: sinaliza crédito a confirmar e não calcula crédito automaticamente', () => {
  const resposta = executarAnalise({
    atividade: 'pis-cofins',
    dados: {
      regime: 'presumido',
      descricao: 'Compra de insumo para atividade da empresa.',
      tipoReceita: 'insumo',
      receita: 10000,
      custo: 4000,
      temCredito: 'sim',
    },
    base,
    data: '2026-12-18',
  });

  assert.equal(resposta.titulo, 'Análise de PIS, COFINS e créditos');
  assert.ok(resposta.secoes.some((secao) => secao.id === 'tributos'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'creditos'));
  assert.ok(resposta.achados.some((achado) => achado.categoria.includes('PIS/COFINS')));
  assert.match(resposta.conclusao, /dependem de documento e regra vigente/i);
  assert.equal(resposta.calculos.length, 0);
});

test('Atividade IBS/CBS: retorna consulta local rastreável ou recusa honesta', () => {
  const resposta = executarAnalise({
    atividade: 'ibs-cbs',
    dados: { descricao: 'O que são IBS e CBS na transição tributária de 2027?' },
    texto: 'O que são IBS e CBS na transição tributária de 2027?',
    base,
    data: '2026-12-18',
  });

  assert.equal(resposta.titulo, 'Consulta sobre IBS, CBS e Reforma Tributária');
  assert.ok(resposta.secoes.length > 0);
  assert.ok(Array.isArray(resposta.informacoesPendentes));
  assert.ok(Array.isArray(resposta.limitacoes));
});

test('Atividade diagnóstico tributário: gera pontuação, prioridades e plano com respostas válidas', () => {
  const dados = Object.fromEntries(
    camposPorAtividade.diagnostico.map((campo) => [
      campo.id,
      campo.opcoes?.[0]?.valor ?? '0',
    ]),
  );

  const resposta = executarAnalise({
    atividade: 'diagnostico',
    dados,
    base,
    data: '2026-12-18',
  });

  assert.equal(resposta.titulo, 'Diagnóstico tributário orientativo');
  assert.ok(resposta.secoes.some((secao) => secao.id === 'resultado'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'prioridades'));
  assert.ok(resposta.secoes.some((secao) => secao.id === 'plano'));
  assert.match(resposta.conclusao, /pontuação \d+\/\d+/i);
});
