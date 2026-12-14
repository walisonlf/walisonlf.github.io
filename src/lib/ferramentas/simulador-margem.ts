/**
 * Ferramenta 4 — Simulador educativo CBS/IBS e margem.
 * Compara cenários a partir de percentuais informados pelo usuário.
 * Não apura imposto devido, não indica regime e não promete economia.
 */

export interface EntradaMargem {
  valorVenda: number;
  custo: number;
  margemAtualInformada: number;
  percentualAtual: number;
  percentualHipotetico: number;
}

export interface CenarioMargem {
  nome: string;
  preco: number;
  custo: number;
  tributos: number;
  margemValor: number;
  margemPercentual: number;
}

export interface ResultadoMargem {
  atual: CenarioMargem;
  hipotetico: CenarioMargem;
  comRepasse: CenarioMargem;
  variacaoMargemValor: number;
  variacaoMargemPP: number;
  precoParaManterLucro: number;
  aumentoPrecoValor: number;
  aumentoPrecoPercentual: number;
  precoEquilibrio: number;
  divergenciaMargemInformadaPP: number;
  alertas: string[];
}

const TAXA_MAXIMA = 95;

function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

export function validarMargem(entrada: EntradaMargem): string[] {
  const erros: string[] = [];
  const { valorVenda, custo, margemAtualInformada, percentualAtual, percentualHipotetico } = entrada;

  if (!Number.isFinite(valorVenda) || valorVenda <= 0) {
    erros.push('Informe um valor de venda maior que zero.');
  }
  if (!Number.isFinite(custo) || custo < 0) {
    erros.push('O custo não pode ser negativo.');
  }
  if (!Number.isFinite(margemAtualInformada) || margemAtualInformada < -100 || margemAtualInformada > 100) {
    erros.push('A margem atual informada deve estar entre -100% e 100%.');
  }
  if (!Number.isFinite(percentualAtual) || percentualAtual < 0 || percentualAtual > TAXA_MAXIMA) {
    erros.push('O percentual atual de tributos deve estar entre 0% e 95%.');
  }
  if (!Number.isFinite(percentualHipotetico) || percentualHipotetico < 0 || percentualHipotetico > TAXA_MAXIMA) {
    erros.push('O percentual hipotético de tributos deve estar entre 0% e 95%.');
  }

  return erros;
}

function montarCenario(
  nome: string,
  preco: number,
  custo: number,
  percentual: number,
): CenarioMargem {
  const tributos = preco * (percentual / 100);
  const margemValor = preco - custo - tributos;
  return {
    nome,
    preco: arredondar(preco),
    custo: arredondar(custo),
    tributos: arredondar(tributos),
    margemValor: arredondar(margemValor),
    margemPercentual: preco > 0 ? arredondar((margemValor / preco) * 100, 2) : 0,
  };
}

export function calcularMargem(entrada: EntradaMargem): ResultadoMargem {
  const erros = validarMargem(entrada);
  if (erros.length > 0) {
    throw new RangeError(erros.join(' '));
  }

  const { valorVenda, custo, margemAtualInformada, percentualAtual, percentualHipotetico } = entrada;

  const atual = montarCenario('Cenário atual', valorVenda, custo, percentualAtual);
  const hipotetico = montarCenario(
    'Cenário hipotético, sem repasse',
    valorVenda,
    custo,
    percentualHipotetico,
  );

  const variacaoMargemValor = arredondar(hipotetico.margemValor - atual.margemValor);
  const variacaoMargemPP = arredondar(hipotetico.margemPercentual - atual.margemPercentual, 2);

  // Preço que preserva o lucro absoluto atual no novo cenário.
  const fatorLiquido = 1 - percentualHipotetico / 100;
  const precoParaManterLucro = (atual.margemValor + custo) / fatorLiquido;
  const comRepasse = montarCenario(
    'Cenário hipotético, com repasse de preço',
    precoParaManterLucro,
    custo,
    percentualHipotetico,
  );

  const aumentoPrecoValor = arredondar(precoParaManterLucro - valorVenda);
  const aumentoPrecoPercentual = arredondar((precoParaManterLucro / valorVenda - 1) * 100, 2);
  const precoEquilibrio = arredondar(custo / fatorLiquido);

  const divergenciaMargemInformadaPP = arredondar(
    atual.margemPercentual - margemAtualInformada,
    2,
  );

  const alertas: string[] = [];
  if (Math.abs(divergenciaMargemInformadaPP) > 1.5) {
    alertas.push(
      `A margem calculada (${atual.margemPercentual.toFixed(2).replace('.', ',')}%) difere da margem informada (${margemAtualInformada.toFixed(2).replace('.', ',')}%). O simulador usa a margem calculada; a diferença pode vir de outros custos, despesas, benefícios ou tributos não informados.`,
    );
  }
  if (hipotetico.margemValor < 0) {
    alertas.push(
      'No cenário hipotético sem repasse, a operação fica com margem negativa. Isso indica que o preço atual não cobre custo e tributos na premissa informada.',
    );
  }
  if (percentualHipotetico < percentualAtual) {
    alertas.push(
      'O percentual hipotético é menor que o atual. Verifique se a premissa faz sentido para a sua operação antes de tirar conclusões.',
    );
  }
  if (precoParaManterLucro > valorVenda * 2) {
    alertas.push(
      'O preço necessário para preservar o lucro mais que dobra. Reforce a negociação comercial e revise a premissa de carga tributária antes de repassar esse valor.',
    );
  }
  if (custo > valorVenda) {
    alertas.push('O custo informado é maior que o preço de venda: a operação já parte de margem negativa.');
  }

  return {
    atual,
    hipotetico,
    comRepasse,
    variacaoMargemValor,
    variacaoMargemPP,
    precoParaManterLucro: arredondar(precoParaManterLucro),
    aumentoPrecoValor,
    aumentoPrecoPercentual,
    precoEquilibrio,
    divergenciaMargemInformadaPP,
    alertas,
  };
}
