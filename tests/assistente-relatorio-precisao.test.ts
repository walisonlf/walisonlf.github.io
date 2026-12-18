import test from 'node:test';
import assert from 'node:assert/strict';

import { htmlRelatorio, montarRelatorio, textoRelatorio } from '../src/lib/assistente/relatorio.ts';

const entrada = {
  titulo: 'Análise fiscal de teste',
  atividade: 'operacao' as const,
  objetivo: 'Avaliar cenário informado.',
  cenario: 'Massa sintética para teste.',
  resultado: 'Não há conclusão sem evidência suficiente.',
  data: '2026-12-18',
};

test('Relatório: não afirma pesquisa ou fonte consultada quando nenhuma foi associada', () => {
  const relatorio = montarRelatorio(entrada);
  const metodologia = relatorio.metodologia.join(' ');

  assert.match(metodologia, /fontes efetivamente associadas/i);
  assert.match(metodologia, /quando nenhuma fonte for localizada/i);
  assert.doesNotMatch(metodologia, /pesquisa na base pública local.*sem envio externo/i);
  assert.equal(relatorio.fontes.length, 0);
});

test('Relatório: informa corretamente que a geração local não faz novo envio externo', () => {
  const relatorio = montarRelatorio(entrada);
  const texto = textoRelatorio(relatorio);
  const html = htmlRelatorio(relatorio);

  assert.match(texto, /montado localmente/i);
  assert.match(texto, /não realiza novo envio de dados a serviços externos/i);
  assert.match(texto, /pesquisas externas eventualmente autorizadas são independentes/i);
  assert.match(html, /montado localmente/i);
  assert.match(html, /não realiza novo envio de dados a serviços externos/i);
  assert.match(html, /aviso de privacidade da consulta/i);
});
