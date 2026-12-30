import test from 'node:test';
import assert from 'node:assert/strict';

import {
  avaliarReforma,
  itensReforma,
  classificarNivel,
  LIMITE_BAIXO,
  LIMITE_MODERADO,
} from '../src/lib/ferramentas/checklist-reforma.ts';
import { avaliarSaudeFiscal, itensSaude } from '../src/lib/ferramentas/checklist-saude-fiscal.ts';
import { calcularSplit, validarSplit } from '../src/lib/ferramentas/split-payment.ts';
import { calcularMargem, validarMargem } from '../src/lib/ferramentas/simulador-margem.ts';
import { calcularRetrabalho } from '../src/lib/ferramentas/retrabalho.ts';
import { calcularComplexidade } from '../src/lib/ferramentas/complexidade.ts';
import { resumirOrganizador, documentosDiagnostico } from '../src/lib/ferramentas/organizador-documentos.ts';
import { avaliarErp, itensErp } from '../src/lib/ferramentas/checklist-erp.ts';
import { termosGlossario, categoriasGlossario } from '../src/lib/ferramentas/glossario-data.ts';
import { FONTES_OFICIAIS_BASE, fontesDaFerramenta } from '../src/config/fontes-ferramentas.ts';
import {
  converterNumero,
  formatarData,
  formatarDataLonga,
  formatarMoeda,
  formatarPercentual,
  resumir,
} from '../src/lib/format.ts';

function respostasTodos(itens: { id: string }[], valor: string): Record<string, string> {
  return Object.fromEntries(itens.map((item) => [item.id, valor]));
}

test('datas: dia sem hora não volta um dia no fuso de Brasília', () => {
  assert.equal(formatarData('2026-12-14'), '14/12/2026');
  assert.equal(formatarDataLonga('2026-12-14'), '14 de dezembro de 2026');
});

test('checklist reforma: sem respostas gera nível alto e todas as pendências', () => {
  const resultado = avaliarReforma({});
  assert.equal(resultado.percentual, 0);
  assert.equal(resultado.nivel, 'alto');
  assert.equal(resultado.respondidos, 0);
  assert.equal(resultado.pendencias.length, itensReforma.length);
  assert.equal(resultado.porArea.length, 12);
  assert.equal(resultado.plano.length, 3);
});

test('checklist reforma: todas as respostas prontas geram 100% e atenção baixa', () => {
  const resultado = avaliarReforma(respostasTodos(itensReforma, 'pronto'));
  assert.equal(resultado.percentual, 100);
  assert.equal(resultado.nivel, 'baixo');
  assert.equal(resultado.pendencias.length, 0);
  assert.equal(resultado.respondidos, itensReforma.length);
});

test('checklist reforma: respostas parciais geram 50% e atenção moderada', () => {
  const resultado = avaliarReforma(respostasTodos(itensReforma, 'parcial'));
  assert.equal(resultado.percentual, 50);
  assert.equal(resultado.nivel, 'moderado');
  assert.equal(resultado.pendencias.length, itensReforma.length);
});

test('checklist reforma: prioridades explicam a pendência e preservam o status', () => {
  const item = itensReforma[0]!;
  const resultado = avaliarReforma({ [item.id]: 'pendente' });
  const prioridade = resultado.prioridades.find((p) => p.id === item.id);
  assert.ok(prioridade);
  assert.equal(prioridade.status, 'pendente');
  assert.equal(prioridade.texto, item.texto);
  assert.equal(prioridade.detalhe, item.detalhe);
  assert.ok(
    resultado.plano.some((etapa) =>
      etapa.itens.some((linha) => linha.includes('Pendente —') && linha.includes(item.detalhe)),
    ),
  );
});

test('checklist reforma: prioridades começam pelos itens críticos', () => {
  const resultado = avaliarReforma(respostasTodos(itensReforma, 'pendente'));
  assert.equal(resultado.prioridades[0]?.critico, true);
  const primeiroNaoCritico = resultado.prioridades.findIndex((p) => !p.critico);
  const ultimoCritico = resultado.prioridades.map((p) => p.critico).lastIndexOf(true);
  assert.ok(primeiroNaoCritico === -1 || ultimoCritico < primeiroNaoCritico);
});

test('checklist reforma: classificação de níveis nos limites', () => {
  assert.equal(classificarNivel(LIMITE_BAIXO), 'baixo');
  assert.equal(classificarNivel(LIMITE_BAIXO - 1), 'moderado');
  assert.equal(classificarNivel(LIMITE_MODERADO), 'moderado');
  assert.equal(classificarNivel(LIMITE_MODERADO - 1), 'alto');
});

test('saúde fiscal: extremos e prioridades', () => {
  const bom = avaliarSaudeFiscal(respostasTodos(itensSaude, 'pronto'));
  assert.equal(bom.pontuacao, 100);
  assert.equal(bom.nivel, 'boa');

  const critico = avaliarSaudeFiscal(respostasTodos(itensSaude, 'pendente'));
  assert.equal(critico.pontuacao, 0);
  assert.equal(critico.nivel, 'critica');
  assert.equal(critico.prioridades.length, 8);

  const parcial = avaliarSaudeFiscal(respostasTodos(itensSaude, 'parcial'));
  assert.equal(parcial.pontuacao, 50);
  assert.equal(parcial.nivel, 'critica');
});

test('split payment: cálculo base com premissas explícitas', () => {
  const resultado = calcularSplit({
    receitaMensal: 1_000_000,
    percentualB2B: 60,
    prazoMedioDias: 30,
    percentualRetencao: 20,
  });

  assert.equal(resultado.receitaB2B, 600_000);
  assert.equal(resultado.receitaB2C, 400_000);
  assert.equal(resultado.retidoMes, 120_000);
  assert.equal(resultado.retidoAno, 1_440_000);
  assert.equal(resultado.prazoMeses, 1);
  assert.equal(resultado.capitalComprometido, 120_000);
  assert.equal(resultado.percentualDaReceita, 12);
  assert.equal(resultado.cenarios.length, 3);
  assert.equal(resultado.sensibilidade.length, 5);

  const base = resultado.cenarios.find((c) => c.chave === 'base');
  assert.ok(base);
  assert.equal(base.capitalComprometido, 120_000);

  const otimista = resultado.cenarios.find((c) => c.chave === 'otimista');
  assert.ok(otimista);
  assert.equal(otimista.retencao, 15);
  assert.equal(otimista.prazoDias, 15);
  assert.equal(otimista.capitalComprometido, 45_000);

  const pessimista = resultado.cenarios.find((c) => c.chave === 'pessimista');
  assert.ok(pessimista);
  assert.equal(pessimista.retencao, 25);
  assert.equal(pessimista.prazoDias, 60);
  assert.equal(pessimista.capitalComprometido, 300_000);
});

test('split payment: sensibilidade não repete níveis nos limites de 0% e 100%', () => {
  const noZero = calcularSplit({
    receitaMensal: 100_000,
    percentualB2B: 100,
    prazoMedioDias: 30,
    percentualRetencao: 0,
  });
  assert.deepEqual(
    noZero.sensibilidade.map((linha) => linha.retencao),
    [0, 5, 10],
  );

  const noCem = calcularSplit({
    receitaMensal: 100_000,
    percentualB2B: 100,
    prazoMedioDias: 30,
    percentualRetencao: 100,
  });
  assert.deepEqual(
    noCem.sensibilidade.map((linha) => linha.retencao),
    [90, 95, 100],
  );

  const meio = calcularSplit({
    receitaMensal: 100_000,
    percentualB2B: 100,
    prazoMedioDias: 30,
    percentualRetencao: 10,
  });
  assert.deepEqual(
    meio.sensibilidade.map((linha) => linha.retencao),
    [0, 5, 10, 15, 20],
  );
});

test('split payment: prazo zero zera o capital comprometido', () => {
  const resultado = calcularSplit({
    receitaMensal: 500_000,
    percentualB2B: 100,
    prazoMedioDias: 0,
    percentualRetencao: 26.5,
  });
  assert.equal(resultado.capitalComprometido, 0);
  assert.equal(resultado.sensibilidade[2]?.variacaoCapital, 0);
});

test('split payment: validação rejeita NaN, infinito e limites excedidos', () => {
  const base = { receitaMensal: 100_000, percentualB2B: 50, prazoMedioDias: 30, percentualRetencao: 10 };
  assert.ok(validarSplit({ ...base, receitaMensal: Number.NaN }).length > 0);
  assert.ok(validarSplit({ ...base, percentualB2B: Number.POSITIVE_INFINITY }).length > 0);
  assert.ok(validarSplit({ ...base, prazoMedioDias: Number.NaN }).length > 0);
  assert.ok(validarSplit({ ...base, percentualRetencao: Number.NaN }).length > 0);
  assert.ok(validarSplit({ ...base, receitaMensal: 1_000_000_000_001 }).length > 0);
  assert.ok(validarSplit({ ...base, prazoMedioDias: 365 }).length === 0);
  assert.ok(validarSplit({ ...base, prazoMedioDias: 365.01 }).length > 0);
  assert.ok(validarSplit({ ...base, percentualB2B: 0, percentualRetencao: 100 }).length === 0);
});

test('split payment: vendas B2B zeradas não geram retenção nem capital comprometido', () => {
  const resultado = calcularSplit({
    receitaMensal: 250_000,
    percentualB2B: 0,
    prazoMedioDias: 60,
    percentualRetencao: 25,
  });
  assert.equal(resultado.receitaB2B, 0);
  assert.equal(resultado.receitaB2C, 250_000);
  assert.equal(resultado.retidoMes, 0);
  assert.equal(resultado.retidoAno, 0);
  assert.equal(resultado.capitalComprometido, 0);
  assert.ok(resultado.sensibilidade.every((linha) => linha.capitalComprometido === 0));
});

test('split payment: validação rejeita entradas inválidas', () => {
  assert.ok(
    validarSplit({ receitaMensal: 0, percentualB2B: 50, prazoMedioDias: 30, percentualRetencao: 10 })
      .length > 0,
  );
  assert.ok(
    validarSplit({ receitaMensal: 100, percentualB2B: 150, prazoMedioDias: 30, percentualRetencao: 10 })
      .length > 0,
  );
  assert.ok(
    validarSplit({ receitaMensal: 100, percentualB2B: 50, prazoMedioDias: 400, percentualRetencao: 10 })
      .length > 0,
  );
  assert.ok(
    validarSplit({ receitaMensal: 100, percentualB2B: 50, prazoMedioDias: 30, percentualRetencao: -1 })
      .length > 0,
  );
  assert.throws(
    () =>
      calcularSplit({
        receitaMensal: -10,
        percentualB2B: 50,
        prazoMedioDias: 30,
        percentualRetencao: 10,
      }),
    RangeError,
  );
});

test('simulador de margem: cenários e variação', () => {
  const resultado = calcularMargem({
    valorVenda: 1000,
    custo: 600,
    margemAtualInformada: 30,
    percentualAtual: 10,
    percentualHipotetico: 20,
  });

  assert.equal(resultado.atual.tributos, 100);
  assert.equal(resultado.atual.margemValor, 300);
  assert.equal(resultado.atual.margemPercentual, 30);

  assert.equal(resultado.hipotetico.tributos, 200);
  assert.equal(resultado.hipotetico.margemValor, 200);
  assert.equal(resultado.hipotetico.margemPercentual, 20);
  assert.equal(resultado.variacaoMargemValor, -100);
  assert.equal(resultado.variacaoMargemPP, -10);

  assert.equal(resultado.precoParaManterLucro, 1125);
  assert.equal(resultado.aumentoPrecoValor, 125);
  assert.equal(resultado.aumentoPrecoPercentual, 12.5);
  assert.equal(resultado.precoEquilibrio, 750);
  assert.equal(resultado.comRepasse.margemValor, 300);
  assert.equal(resultado.divergenciaMargemInformadaPP, 0);
});

test('simulador de margem: divergência de margem informada gera alerta', () => {
  const resultado = calcularMargem({
    valorVenda: 1000,
    custo: 600,
    margemAtualInformada: 15,
    percentualAtual: 10,
    percentualHipotetico: 12,
  });
  assert.ok(resultado.divergenciaMargemInformadaPP > 1.5);
  assert.ok(resultado.alertas.some((a) => a.includes('difere da margem informada')));
});

test('simulador de margem: validação rejeita entradas inválidas', () => {
  assert.ok(
    validarMargem({
      valorVenda: 0,
      custo: 100,
      margemAtualInformada: 10,
      percentualAtual: 10,
      percentualHipotetico: 10,
    }).length > 0,
  );
  assert.ok(
    validarMargem({
      valorVenda: 1000,
      custo: -1,
      margemAtualInformada: 10,
      percentualAtual: 10,
      percentualHipotetico: 10,
    }).length > 0,
  );
  assert.ok(
    validarMargem({
      valorVenda: 1000,
      custo: 500,
      margemAtualInformada: 10,
      percentualAtual: 96,
      percentualHipotetico: 10,
    }).length > 0,
  );
});

test('retrabalho fiscal: mensal, anual e horas', () => {
  const resultado = calcularRetrabalho({ horasPorPessoaMes: 10, custoHora: 80, pessoas: 2 });
  assert.equal(resultado.custoMensal, 1600);
  assert.equal(resultado.custoTrimestral, 4800);
  assert.equal(resultado.custoAnual, 19_200);
  assert.equal(resultado.horasMesTotal, 20);
  assert.equal(resultado.horasAnoTotal, 240);
  assert.equal(resultado.custoMensalPorPessoa, 800);
  assert.equal(resultado.custoAnualPorPessoa, 9600);
  assert.equal(resultado.diasUteisEquivalentesAno, 30);
});

test('retrabalho fiscal: rejeita pessoas fracionadas', () => {
  assert.throws(
    () => calcularRetrabalho({ horasPorPessoaMes: 10, custoHora: 80, pessoas: 2.5 }),
    RangeError,
  );
});

test('complexidade: operação simples resulta em índice baixo', () => {
  const resultado = calcularComplexidade({
    estadosVenda: 1,
    skus: 10,
    percentualDevolucoes: 0,
    canaisMarketplace: 0,
    fornecedores: 3,
    regimesEnvolvidos: 1,
    operaInterestadual: false,
  });
  assert.equal(resultado.pontos, 0);
  assert.equal(resultado.indice, 0);
  assert.equal(resultado.nivel, 'baixa');
  assert.equal(resultado.fatores.length, 0);
});

test('complexidade: operação máxima resulta em 100', () => {
  const resultado = calcularComplexidade({
    estadosVenda: 27,
    skus: 10_000,
    percentualDevolucoes: 15,
    canaisMarketplace: 10,
    fornecedores: 1000,
    regimesEnvolvidos: 4,
    operaInterestadual: true,
  });
  assert.equal(resultado.pontos, 138);
  assert.equal(resultado.indice, 100);
  assert.equal(resultado.nivel, 'alta');
  assert.ok(resultado.atencao.length >= 4);
  assert.ok(resultado.plano.length >= 5);
});

test('complexidade: cenário intermediário resulta em nível médio', () => {
  const resultado = calcularComplexidade({
    estadosVenda: 5,
    skus: 300,
    percentualDevolucoes: 3,
    canaisMarketplace: 2,
    fornecedores: 50,
    regimesEnvolvidos: 2,
    operaInterestadual: true,
  });
  assert.equal(resultado.pontos, 73);
  assert.equal(resultado.indice, 53);
  assert.equal(resultado.nivel, 'media');
});

test('complexidade: validação rejeita estados e regimes fora da faixa', () => {
  assert.throws(
    () =>
      calcularComplexidade({
        estadosVenda: 0,
        skus: 10,
        percentualDevolucoes: 0,
        canaisMarketplace: 0,
        fornecedores: 3,
        regimesEnvolvidos: 1,
        operaInterestadual: false,
      }),
    RangeError,
  );
  assert.throws(
    () =>
      calcularComplexidade({
        estadosVenda: 3,
        skus: 10,
        percentualDevolucoes: 0,
        canaisMarketplace: 0,
        fornecedores: 3,
        regimesEnvolvidos: 5,
        operaInterestadual: true,
      }),
    RangeError,
  );
});

test('organizador de documentos: estados de organização', () => {
  assert.equal(documentosDiagnostico.length, 10);

  const inicial = resumirOrganizador([]);
  assert.equal(inicial.percentual, 0);
  assert.equal(inicial.situacao, 'inicial');
  assert.equal(inicial.essenciaisPendentes.length, 8);

  const completo = resumirOrganizador(documentosDiagnostico.map((d) => d.id));
  assert.equal(completo.percentual, 100);
  assert.equal(completo.situacao, 'completo');
  assert.equal(completo.grupos.length, 4);

  const parcial = resumirOrganizador(['xml-nfe-saidas', 'sped-fiscal']);
  assert.equal(parcial.situacao, 'em-andamento');
  assert.equal(parcial.prontos, 2);
  assert.equal(parcial.pendentes, 8);
});

test('checklist ERP: pontuação e prioridades', () => {
  const inicial = avaliarErp([]);
  assert.equal(inicial.percentual, 0);
  assert.equal(inicial.nivel, 'critico');
  assert.equal(inicial.prioridades[0]?.critico, true);

  const completo = avaliarErp(itensErp.map((i) => i.id));
  assert.equal(completo.percentual, 100);
  assert.equal(completo.nivel, 'organizado');
  assert.equal(completo.pendentesPorGrupo.length, 0);
});

test('glossário: estrutura íntegra e categorias cobertas', () => {
  const ids = new Set<string>();
  for (const termo of termosGlossario) {
    assert.ok(!ids.has(termo.id), `id duplicado: ${termo.id}`);
    ids.add(termo.id);
    assert.ok(termo.termo.length > 2);
    assert.ok(termo.definicao.length > 40);
    assert.ok(termo.pratica.length > 20);
    assert.ok(termo.exemplo.length > 20);
    assert.ok(termo.relacao.length > 20);
    assert.ok(categoriasGlossario.includes(termo.categoria));
    if (termo.fonte) {
      assert.match(termo.fonte.url, /^https?:\/\//);
    }
  }
  for (const categoria of categoriasGlossario) {
    assert.ok(
      termosGlossario.some((t) => t.categoria === categoria),
      `categoria sem termos: ${categoria}`,
    );
  }
});

test('formatadores pt-BR: conversão de números digitados', () => {
  assert.equal(converterNumero('1.234,56'), 1234.56);
  assert.equal(converterNumero('1234.56'), 1234.56);
  assert.equal(converterNumero('1.234'), 1234);
  assert.equal(converterNumero('R$ 12,5%'), 12.5);
  assert.equal(converterNumero('  '), null);
  assert.equal(converterNumero('abc'), null);
  assert.equal(converterNumero('1s'), null);
  assert.equal(converterNumero('2r3'), null);
  assert.equal(converterNumero('12 reais'), null);
  assert.equal(converterNumero('0'), 0);
  assert.equal(converterNumero('-15,5'), -15.5);
  assert.match(formatarMoeda(1234.5), /1\.234,50/);
  assert.equal(formatarPercentual(12.345), '12,3%');
});

test('formatadores pt-BR: resumo de título e descrição não quebra palavra', () => {
  assert.equal(resumir('Texto curto', 40), 'Texto curto');
  const longo = resumir('Publicada a Nota Técnica 009 com evoluções da NFS-e Nacional', 30);
  assert.ok(longo.length <= 30);
  assert.ok(longo.endsWith('…'));
  assert.ok(!/\s…$/.test(longo));
  const semEspaco = resumir('a'.repeat(50), 20);
  assert.equal(semEspaco.length, 20);
});


test('fontes das ferramentas: URLs oficiais HTTPS e cobertura de todas as ferramentas', async () => {
  const { ferramentas } = await import('../src/config/ferramentas.ts');
  assert.ok(FONTES_OFICIAIS_BASE.length >= 4);
  for (const fonte of FONTES_OFICIAIS_BASE) {
    assert.match(fonte.url, /^https:\/\//);
    assert.ok(fonte.nome.length > 5);
    assert.ok(fonte.descricao.length > 10);
  }
  for (const ferramenta of ferramentas) {
    const fontes = fontesDaFerramenta(ferramenta.slug);
    assert.ok(fontes.length >= 3, `poucas fontes para ${ferramenta.slug}`);
    for (const fonte of fontes) {
      assert.match(fonte.url, /^https:\/\//);
    }
  }
});
