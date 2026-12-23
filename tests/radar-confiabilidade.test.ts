import test from 'node:test';
import assert from 'node:assert/strict';

import { motivoForaDoEscopo } from '../radar/lib/classify.mjs';
import { resumirStatusExecucao } from '../radar/lib/status.mjs';

test('Radar exclui sorteios de programas de cidadania fiscal sem bloquear pauta tributária', () => {
  assert.match(motivoForaDoEscopo('Nota Fiscal Mineira: veja os ganhadores do sorteio de dezembro') ?? '', /nota fiscal mineira/i);
  assert.match(motivoForaDoEscopo('Programa de Cidadania Fiscal divulga bilhetes premiados') ?? '', /programa de cidadania fiscal/i);
  assert.equal(motivoForaDoEscopo('Nota técnica altera campos da NF-e para IBS e CBS'), null);
  assert.equal(motivoForaDoEscopo('Resolução atualiza regras do ICMS para operações interestaduais'), null);
});

test('Radar diferencia coleta integral, parcial e sem resposta', () => {
  const fontes = [
    { id: 'receita' },
    { id: 'cgibs' },
    { id: 'conjur', naturezaFonte: 'analise_juridica' },
  ];
  assert.deepEqual(
    resumirStatusExecucao(fontes, fontes.map((f) => ({ id: f.id, ok: true }))),
    { statusExecucao: 'completa', fontesAtivas: 3, fontesOk: 3, fontesFalhas: [] },
  );
  assert.deepEqual(
    resumirStatusExecucao(fontes, [{ id: 'receita', ok: true }, { id: 'cgibs', ok: false }, { id: 'conjur', ok: true }]),
    { statusExecucao: 'parcial', fontesAtivas: 3, fontesOk: 2, fontesFalhas: ['cgibs'] },
  );
  assert.deepEqual(
    resumirStatusExecucao(fontes, fontes.map((f) => ({ id: f.id, ok: false }))),
    { statusExecucao: 'falha', fontesAtivas: 3, fontesOk: 0, fontesFalhas: ['receita', 'cgibs', 'conjur'] },
  );
});


test('Radar exclui prêmios, sorteios e comunicados institucionais sem bloquear mudanças fiscais', () => {
  assert.match(motivoForaDoEscopo('Balanço: Nota Fiscal Mineira já distribuiu 40 mil prêmios') ?? '', /nota fiscal mineira/i);
  assert.match(motivoForaDoEscopo('Prêmio especial da Nota Fiscal Mineira sai para consumidor') ?? '', /nota fiscal mineira/i);
  assert.match(motivoForaDoEscopo('Conselho de Contribuintes de Minas Gerais celebra 80 anos e reinaugura sede') ?? '', /conselho de contribuintes/i);
  assert.match(motivoForaDoEscopo('Comitê Gestor do IBS publica portaria e instala comissão de ética') ?? '', /comiss[aã]o de [eé]tica/i);
  assert.match(motivoForaDoEscopo('Receita Federal divulga resultado do Exame de Qualificação Técnica para Despachante Aduaneiro') ?? '', /exame de qualifica/i);
  assert.equal(motivoForaDoEscopo('SEF-MG automatiza autorização para facilitar pagamento do ICMS-ST'), null);
  assert.equal(motivoForaDoEscopo('Nova lei altera tributação de passagens aéreas e de projetos culturais'), null);
});
