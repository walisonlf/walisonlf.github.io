import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as ai from '../radar/lib/ai.mjs';

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/ia-golden.json', import.meta.url), 'utf8'),
);

test('golden: publicações reais sustentam o trecho de apoio e passam na verificação', () => {
  assert.ok(fixture.publicacoes.length >= 2, 'o golden set precisa ter ao menos duas publicações reais');
  for (const publicacao of fixture.publicacoes) {
    const textoOficial = [publicacao.titulo, publicacao.resumoOficial].join('\n');
    assert.equal(
      ai.trechoConfere(publicacao.trechoApoio, textoOficial),
      true,
      `${publicacao.id}: trecho real deveria ser localizado no texto oficial`,
    );

    const confirmada = ai.avaliarVerificacao({
      verificacao: {
        fidelidade: 'confirmada',
        confianca: 'alta',
        problemas: [],
        trechoApoio: publicacao.trechoApoio,
      },
      textoOficial,
    });
    assert.equal(confirmada.verificado, true, `${publicacao.id}: deveria ser verificada`);
    assert.equal(confirmada.iaVerificacao, 'confirmada');
    assert.equal(confirmada.trechoApoio, publicacao.trechoApoio);
  }
});

test('golden: trecho inventado nunca confirma a publicação', () => {
  for (const publicacao of fixture.publicacoes) {
    const textoOficial = [publicacao.titulo, publicacao.resumoOficial].join('\n');
    assert.equal(ai.trechoConfere(publicacao.trechoInventado, textoOficial), false);

    const resultado = ai.avaliarVerificacao({
      verificacao: {
        fidelidade: 'confirmada',
        confianca: 'alta',
        problemas: [],
        trechoApoio: publicacao.trechoInventado,
      },
      textoOficial,
    });
    assert.equal(resultado.verificado, false, `${publicacao.id}: não pode confirmar trecho inventado`);
    assert.equal(resultado.iaVerificacao, 'parcial');
    assert.equal(resultado.trechoApoio, null);
  }
});

test('golden: cache de fidelidade é estável para o mesmo conteúdo e muda com o resumo', () => {
  for (const publicacao of fixture.publicacoes) {
    const item = {
      url: `https://exemplo.gov.br/${publicacao.id}`,
      titulo: publicacao.titulo,
      resumoOriginal: publicacao.resumoOficial,
    };
    const gerado = { resumo: publicacao.resumo, analiseWlf: 'Análise de teste.', modelo: 'modelo-a' };
    const chave = ai.chaveFidelidade(item, gerado);
    assert.equal(chave, ai.chaveFidelidade(item, { ...gerado }));
    assert.notEqual(
      chave,
      ai.chaveFidelidade(item, { ...gerado, resumo: `${publicacao.resumo} Ajuste.` }),
    );
  }
});
