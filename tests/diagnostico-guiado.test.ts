import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHAVE_DIAGNOSTICO,
  PONTUACAO_MAXIMA,
  avaliarDiagnostico,
  classificarPontuacao,
  nivelPorValor,
  normalizarRespostas,
  parsearDiagnosticoSalvo,
  perguntasDiagnostico,
  resultadoDoDiagnosticoSalvo,
  serializarDiagnosticoSalvo,
  type IdDimensaoDiagnostico,
  type RespostasDiagnosticoCompletas,
} from '../src/lib/ferramentas/diagnostico-guiado.ts';
import {
  renderizarDimensoesDetalhadas,
  renderizarMapaExposicao,
  renderizarPlanoSugerido,
  renderizarPrioridades,
} from '../src/lib/ferramentas/diagnostico-relatorio.ts';
import { dimensoesImpacto } from '../src/data/impacto-dimensoes.ts';
import { planos } from '../src/config/planos.ts';

const DATA_FIXA = '2026-12-15T18:00:00.000Z';

function todasRespostas(valor: number): RespostasDiagnosticoCompletas {
  return Object.fromEntries(
    perguntasDiagnostico.map((pergunta) => [pergunta.id, valor]),
  ) as RespostasDiagnosticoCompletas;
}

test('diagnóstico: sete dimensões alinhadas ao módulo de impacto e planos', () => {
  assert.equal(perguntasDiagnostico.length, 7);
  assert.equal(PONTUACAO_MAXIMA, 21);
  assert.equal(CHAVE_DIAGNOSTICO, 'wlf-diagnostico-guiado-v1');
  assert.deepEqual(
    perguntasDiagnostico.map((p) => p.id),
    dimensoesImpacto.map((d) => d.id),
  );
  for (const pergunta of perguntasDiagnostico) {
    assert.equal(pergunta.opcoes.length, 4);
    assert.deepEqual(
      pergunta.opcoes.map((o) => o.valor),
      [0, 1, 2, 3],
    );
    assert.ok(pergunta.pergunta.length > 15);
    const meta = dimensoesImpacto.find((d) => d.id === pergunta.id);
    assert.ok(meta);
    assert.equal(pergunta.dimensao, meta.titulo);
    assert.equal(pergunta.subtitulo, meta.subtitulo);
  }

  const resultado = avaliarDiagnostico(todasRespostas(1), DATA_FIXA);
  assert.equal(resultado.plano.nome, 'Diagnóstico Completo Reforma 2027');
  for (const plano of planos) {
    const config = plano.id;
    const amostra =
      config === 'essencial'
        ? avaliarDiagnostico(todasRespostas(0), DATA_FIXA)
        : config === 'completo'
          ? avaliarDiagnostico(todasRespostas(1), DATA_FIXA)
          : avaliarDiagnostico(todasRespostas(2), DATA_FIXA);
    assert.equal(amostra.plano.nome, plano.nome);
    assert.equal(amostra.plano.preco, plano.preco);
    assert.equal(amostra.plano.whatsappContexto, plano.contextoWhatsApp);
    assert.equal(amostra.plano.href, `/servicos-e-planos#plano-${plano.id}`);
  }
});

test('diagnóstico: pontuação, níveis e plano sugerido evoluem com a exposição', () => {
  const zero = avaliarDiagnostico(todasRespostas(0), DATA_FIXA);
  assert.equal(zero.pontuacao, 0);
  assert.equal(zero.percentualExposicao, 0);
  assert.equal(zero.nivel, 'baixa');
  assert.equal(zero.plano.id, 'essencial');
  assert.equal(zero.prioridades.length, 0);
  assert.match(zero.mensagemWhatsApp, /0\/21 pontos/);
  assert.match(zero.mensagemWhatsApp, /exposição baixa/);
  assert.match(zero.mensagemWhatsApp, /nenhuma com exposição relevante/);
  assert.match(zero.mensagemWhatsApp, /Diagnóstico Essencial/);

  const um = avaliarDiagnostico(todasRespostas(1), DATA_FIXA);
  assert.equal(um.pontuacao, 7);
  assert.equal(um.nivel, 'moderada');
  assert.equal(um.plano.id, 'completo');
  assert.equal(um.prioridades.length, 3);

  const dois = avaliarDiagnostico(todasRespostas(2), DATA_FIXA);
  assert.equal(dois.pontuacao, 14);
  assert.equal(dois.nivel, 'alta');
  assert.equal(dois.plano.id, 'correcao-assistida');

  const tres = avaliarDiagnostico(todasRespostas(3), DATA_FIXA);
  assert.equal(tres.pontuacao, 21);
  assert.equal(tres.percentualExposicao, 100);
  assert.equal(tres.nivel, 'critica');
  assert.equal(tres.plano.id, 'correcao-assistida');

  assert.equal(classificarPontuacao(4), 'baixa');
  assert.equal(classificarPontuacao(5), 'moderada');
  assert.equal(classificarPontuacao(9), 'moderada');
  assert.equal(classificarPontuacao(10), 'alta');
  assert.equal(classificarPontuacao(14), 'alta');
  assert.equal(classificarPontuacao(15), 'critica');
  assert.equal(nivelPorValor(0), 'baixa');
  assert.equal(nivelPorValor(1), 'moderada');
  assert.equal(nivelPorValor(2), 'alta');
  assert.equal(nivelPorValor(3), 'critica');
});

test('diagnóstico: prioridades ordenam por exposição e preservam a ordem em empate', () => {
  const respostas: RespostasDiagnosticoCompletas = {
    margem: 1,
    caixa: 3,
    preco: 2,
    contratos: 3,
    sistemas: 0,
    dados: 0,
    governanca: 0,
  };
  const resultado = avaliarDiagnostico(respostas, DATA_FIXA);
  assert.equal(resultado.pontuacao, 9);
  assert.equal(resultado.nivel, 'moderada');
  assert.equal(resultado.plano.id, 'correcao-assistida');
  assert.deepEqual(
    resultado.prioridades.map((d) => d.id),
    ['caixa', 'contratos', 'preco'],
  );
  assert.equal(resultado.dimensoes.length, 7);
  assert.equal(resultado.dimensoes[0]!.id, 'margem');
  assert.equal(resultado.prioridades[0]!.nivel, 'critica');
  assert.equal(resultado.prioridades[0]!.nivelRotulo, 'Crítica');
  assert.ok(resultado.prioridades[0]!.acaoSugerida.length > 10);
  assert.match(resultado.mensagemWhatsApp, /Caixa \(crítica\), Contratos \(crítica\), Preço \(alta\)/);
});

test('diagnóstico: valida respostas incompletas, inválidas e data', () => {
  assert.equal(normalizarRespostas(null), null);
  assert.equal(normalizarRespostas({}), null);
  const incompletas = { margem: 0 } as Record<string, number>;
  assert.equal(normalizarRespostas(incompletas as never), null);

  const invalidas = todasRespostas(1) as unknown as Record<IdDimensaoDiagnostico, number>;
  invalidas.margem = 4;
  assert.equal(normalizarRespostas(invalidas), null);
  invalidas.margem = 1.5;
  assert.equal(normalizarRespostas(invalidas), null);

  assert.throws(() => avaliarDiagnostico(incompletas as never, DATA_FIXA), /sete dimensões/);
  assert.throws(() => avaliarDiagnostico(todasRespostas(1), 'data-invalida'), /Data de geração/);
});

test('diagnóstico: persistência local valida versão, campos e limites', () => {
  const respostas = todasRespostas(2);
  const serializado = serializarDiagnosticoSalvo(respostas, DATA_FIXA);
  const salvo = parsearDiagnosticoSalvo(serializado);
  assert.ok(salvo);
  assert.equal(salvo.versao, 1);
  assert.equal(salvo.geradoEm, DATA_FIXA);
  assert.deepEqual(salvo.respostas, respostas);

  const reconstruido = resultadoDoDiagnosticoSalvo(serializado);
  assert.ok(reconstruido);
  assert.equal(reconstruido.pontuacao, 14);
  assert.equal(reconstruido.geradoEm, DATA_FIXA);

  assert.equal(parsearDiagnosticoSalvo(null), null);
  assert.equal(parsearDiagnosticoSalvo(''), null);
  assert.equal(parsearDiagnosticoSalvo('{quebrado'), null);
  assert.equal(parsearDiagnosticoSalvo(JSON.stringify({ ...salvo, versao: 2 })), null);
  assert.equal(parsearDiagnosticoSalvo(JSON.stringify({ ...salvo, geradoEm: 'xx' })), null);
  const semDimensao = { ...salvo, respostas: { ...respostas, margem: undefined } };
  assert.equal(parsearDiagnosticoSalvo(JSON.stringify(semDimensao)), null);
  const foraDoLimite = { ...salvo, respostas: { ...respostas, caixa: 9 } };
  assert.equal(parsearDiagnosticoSalvo(JSON.stringify(foraDoLimite)), null);
  assert.equal(resultadoDoDiagnosticoSalvo('{quebrado'), null);

  assert.throws(() => serializarDiagnosticoSalvo({ margem: 0 }, DATA_FIXA), /inválidas/);
  assert.throws(() => serializarDiagnosticoSalvo(respostas, 'xx'), /Data de geração/);
});

test('diagnóstico: renderização do mapa, prioridades, detalhes e plano', () => {
  const resultado = avaliarDiagnostico(
    {
      margem: 3,
      caixa: 2,
      preco: 1,
      contratos: 0,
      sistemas: 2,
      dados: 0,
      governanca: 1,
    },
    DATA_FIXA,
  );

  const mapa = renderizarMapaExposicao(resultado);
  assert.match(mapa, /Mapa|Margem/);
  assert.match(mapa, /Margem/);
  assert.match(mapa, /width: 100%/);
  assert.match(mapa, /exposição alta, 2 de 3/);
  assert.equal((mapa.match(/diag-mapa__item/g) ?? []).length, 7);

  const prioridades = renderizarPrioridades(resultado);
  assert.equal((prioridades.match(/class="diag-prioridade /g) ?? []).length, 3);
  assert.match(prioridades, /Margem/);
  assert.match(prioridades, /Ação inicial:/);
  assert.match(prioridades, /href="\/ferramentas\/simulador-cbs-ibs-margem"/);

  const vazio = avaliarDiagnostico(todasRespostas(0), DATA_FIXA);
  assert.match(renderizarPrioridades(vazio), /Nenhuma dimensão com exposição relevante/);

  const detalhes = renderizarDimensoesDetalhadas(resultado);
  assert.equal((detalhes.match(/class="diag-detalhe"/g) ?? []).length, 7);
  assert.match(detalhes, /Situação declarada:/);
  assert.match(detalhes, /Ação inicial sugerida:/);

  const url = 'https://wa.me/5531987100285?text=teste%20com%20%22aspas%22';
  const plano = renderizarPlanoSugerido(resultado, url, true);
  assert.match(plano, new RegExp(resultado.plano.nome));
  assert.match(plano, /Falar no WhatsApp sobre este resultado/);
  assert.ok(plano.includes(`href="${url}"`));
  assert.match(plano, /href="\/servicos-e-planos#plano-/);
  assert.match(plano, /href="\/ferramentas\/diagnostico-guiado\/relatorio\/"/);
  assert.match(plano, /Não representa contratação/);

  const semRelatorio = renderizarPlanoSugerido(resultado, url, false);
  assert.equal(semRelatorio.includes('/ferramentas/diagnostico-guiado/relatorio'), false);
});
