import {
  calcularMargem,
  validarMargem,
  type EntradaMargem,
  type ResultadoMargem,
} from '../ferramentas/simulador-margem.ts';
import {
  calcularSplit,
  validarSplit,
  type EntradaSplit,
  type ResultadoSplit,
} from '../ferramentas/split-payment.ts';
import { formatarMoeda } from '../format.ts';
import { criarAchado, consolidarRiscos } from './riscos.ts';
import type { Achado, MemoriaCalculo } from './tipos.ts';

export const PREMISSAS_CALCULO = [
  'Os percentuais e valores são informados pelo usuário; o assistente não fixa alíquota oficial nem promete economia.',
  'O cálculo é educativo e linear: tributos = preço × percentual informado; margem = preço − custo − tributos.',
  'Não considera créditos, substituição tributária, benefícios, regimes específicos ou efeitos financeiros reais.',
  'Arredondamento em centavos (R$ 0,01) e percentuais em duas casas decimais.',
];

function pct(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
}

export type ResultadoCalculo = {
  margem: ResultadoMargem;
  achados: Achado[];
  calculos: MemoriaCalculo[];
  premissas: string[];
};

/** Calcula margem reutilizando a ferramenta existente e expõe a memória de cálculo. */
export function compararMargens(entrada: EntradaMargem): ResultadoCalculo {
  const resultado = calcularMargem(entrada);
  const atual = resultado.atual;
  const hipotetico = resultado.hipotetico;
  const calculos: MemoriaCalculo[] = [
    {
      titulo: 'Cenário atual — tributos e margem',
      formula: 'tributos = preço × (percentualAtual / 100); margem = preço − custo − tributos',
      variaveis: [
        { nome: 'preço', valor: formatarMoeda(entrada.valorVenda) },
        { nome: 'custo', valor: formatarMoeda(entrada.custo) },
        { nome: 'percentualAtual', valor: pct(entrada.percentualAtual) },
      ],
      resultado: 'tributos ' + formatarMoeda(atual.tributos) + '; margem ' + formatarMoeda(atual.margemValor) + ' (' + pct(atual.margemPercentual) + ')',
      premissas: ['Percentual atual informado pelo usuário.'],
    },
    {
      titulo: 'Cenário hipotético — sem repasse',
      formula: 'tributos = preço × (percentualHipotetico / 100); margem = preço − custo − tributos',
      variaveis: [
        { nome: 'preço', valor: formatarMoeda(entrada.valorVenda) },
        { nome: 'custo', valor: formatarMoeda(entrada.custo) },
        { nome: 'percentualHipotetico', valor: pct(entrada.percentualHipotetico) },
      ],
      resultado: 'tributos ' + formatarMoeda(hipotetico.tributos) + '; margem ' + formatarMoeda(hipotetico.margemValor) + ' (' + pct(hipotetico.margemPercentual) + ')',
      premissas: ['Preço mantido e percentual hipotético informado pelo usuário.'],
    },
    {
      titulo: 'Preço para preservar o lucro atual',
      formula: '(margem atual + custo) / (1 − percentualHipotetico / 100)',
      variaveis: [
        { nome: 'margem atual', valor: formatarMoeda(atual.margemValor) },
        { nome: 'custo', valor: formatarMoeda(entrada.custo) },
        { nome: 'percentualHipotetico', valor: pct(entrada.percentualHipotetico) },
      ],
      resultado: formatarMoeda(resultado.precoParaManterLucro) + ' (aumento de ' + formatarMoeda(resultado.aumentoPrecoValor) + ', ' + pct(resultado.aumentoPrecoPercentual) + ')',
      premissas: ['O custo e a margem absoluta desejada permanecem constantes.'],
    },
    {
      titulo: 'Preço de equilíbrio (margem zero no cenário hipotético)',
      formula: 'custo / (1 − percentualHipotetico / 100)',
      variaveis: [
        { nome: 'custo', valor: formatarMoeda(entrada.custo) },
        { nome: 'percentualHipotetico', valor: pct(entrada.percentualHipotetico) },
      ],
      resultado: formatarMoeda(resultado.precoEquilibrio),
      premissas: ['Ponto em que a margem antes dos tributos cobre apenas o custo informado.'],
    },
  ];

  const achados: Achado[] = [];
  if (Math.abs(resultado.divergenciaMargemInformadaPP) > 1) {
    achados.push(criarAchado({
      prefixo: 'calc-margem', categoria: 'Cálculo · premissa', severidade: 'atencao',
      campo: 'margemAtualInformada',
      valor: pct(entrada.margemAtualInformada) + ' informada × ' + pct(atual.margemPercentual) + ' calculada',
      motivo: 'A margem informada difere da margem calculada com os valores e o percentual atual.',
      consequencia: 'A diferença pode indicar premissa inconsistente (custo, tributos ou margem).',
      providencia: 'Conferir os valores de entrada antes de usar o comparativo.',
    }));
  }
  if (resultado.variacaoMargemPP < -2) {
    achados.push(criarAchado({
      prefixo: 'calc-margem', categoria: 'Cálculo · margem', severidade: 'atencao',
      campo: 'margemPercentual',
      valor: 'variação de ' + pct(resultado.variacaoMargemPP) + ' pontos percentuais',
      motivo: 'O cenário hipotético reduz a margem em relação ao atual com o mesmo preço.',
      consequencia: 'A queda pode comprimir a margem e exigir revisão de preço ou custo.',
      providencia: 'Comparar o preço para preservar o lucro e validar as premissas com o responsável comercial.',
    }));
  }
  for (const alerta of resultado.alertas) {
    achados.push(criarAchado({
      prefixo: 'calc-alerta', categoria: 'Cálculo · alerta', severidade: 'atencao',
      motivo: alerta,
      consequencia: 'A ferramenta sinalizou uma condição que merece conferência.',
      providencia: 'Revisar as premissas informadas.',
    }));
  }

  return {
    margem: resultado,
    achados: consolidarRiscos(achados),
    calculos,
    premissas: PREMISSAS_CALCULO,
  };
}

export type ResultadoSplitCalculo = {
  split: ResultadoSplit;
  achados: Achado[];
  calculos: MemoriaCalculo[];
  premissas: string[];
};

export function calcularSplitComMemoria(entrada: EntradaSplit): ResultadoSplitCalculo {
  const resultado = calcularSplit(entrada);
  const receitaB2B = entrada.receitaMensal * (entrada.percentualB2B / 100);
  const calculos: MemoriaCalculo[] = [
    {
      titulo: 'Receita B2B mensal',
      formula: 'receitaB2B = receitaMensal × (percentualB2B / 100)',
      variaveis: [
        { nome: 'receitaMensal', valor: formatarMoeda(entrada.receitaMensal) },
        { nome: 'percentualB2B', valor: pct(entrada.percentualB2B) },
      ],
      resultado: formatarMoeda(receitaB2B),
      premissas: ['O percentual B2B é informado pelo usuário.'],
    },
    {
      titulo: 'Valor retido no mês',
      formula: 'retidoMes = receitaB2B × (percentualRetencao / 100)',
      variaveis: [
        { nome: 'receitaB2B', valor: formatarMoeda(receitaB2B) },
        { nome: 'percentualRetencao', valor: pct(entrada.percentualRetencao) },
      ],
      resultado: formatarMoeda(resultado.retidoMes),
      premissas: ['Hipótese linear de retenção informada pelo usuário.'],
    },
    {
      titulo: 'Capital comprometido no prazo médio',
      formula: 'capital = retidoMes × (prazoMedioDias / 30)',
      variaveis: [
        { nome: 'retidoMes', valor: formatarMoeda(resultado.retidoMes) },
        { nome: 'prazoMedioDias', valor: String(entrada.prazoMedioDias) + ' dias' },
      ],
      resultado: formatarMoeda(resultado.capitalComprometido),
      premissas: ['O prazo médio representa o tempo entre a venda e o recebimento.'],
    },
    {
      titulo: 'Retenção anual projetada (12 meses)',
      formula: 'retidoAno = retidoMes × 12',
      variaveis: [{ nome: 'retidoMes', valor: formatarMoeda(resultado.retidoMes) }],
      resultado: formatarMoeda(resultado.retidoAno),
      premissas: ['Projeção simples, sem sazonalidade.'],
    },
  ];
  const achados = resultado.alertas.map((alerta) => criarAchado({
    prefixo: 'calc-split', categoria: 'Cálculo · split payment', severidade: 'atencao',
    motivo: alerta,
    consequencia: 'A pressão de caixa pode aumentar conforme o prazo de recebimento.',
    providencia: 'Revisar prazo médio, mix B2B e reserva de capital de giro.',
  }));
  return {
    split: resultado,
    achados: consolidarRiscos(achados),
    calculos,
    premissas: [
      ...PREMISSAS_CALCULO,
      'A retenção e o percentual B2B são hipóteses do usuário; não representam alíquota oficial do split payment.',
    ],
  };
}

export type LinhaComparacaoCenario = {
  percentual: number;
  tributos: number;
  margemValor: number;
  margemPercentual: number;
  precoManterLucro: number;
  variacaoPP: number;
};

export type ComparacaoCenarios = {
  linhas: LinhaComparacaoCenario[];
  calculos: MemoriaCalculo[];
  achados: Achado[];
  premissas: string[];
};

/** Compara vários percentuais hipotéticos reutilizando calcularMargem. */
export function compararCenariosMargem(
  entrada: EntradaMargem,
  percentuaisHipoteticos: number[],
): ComparacaoCenarios {
  const percentuais = percentuaisHipoteticos.filter((valor) => Number.isFinite(valor) && valor >= 0 && valor <= 100).slice(0, 6);
  if (percentuais.length === 0) throw new RangeError('Informe ao menos um percentual hipotético entre 0% e 100%.');
  const linhas: LinhaComparacaoCenario[] = [];
  const achados: Achado[] = [];
  const calculos: MemoriaCalculo[] = [];

  for (const percentual of percentuais) {
    const resultado = calcularMargem({ ...entrada, percentualHipotetico: percentual });
    linhas.push({
      percentual,
      tributos: resultado.hipotetico.tributos,
      margemValor: resultado.hipotetico.margemValor,
      margemPercentual: resultado.hipotetico.margemPercentual,
      precoManterLucro: resultado.precoParaManterLucro,
      variacaoPP: resultado.variacaoMargemPP,
    });
    calculos.push({
      titulo: 'Cenário com ' + pct(percentual),
      formula: 'tributos = preço × percentual; margem = preço − custo − tributos',
      variaveis: [
        { nome: 'preço', valor: formatarMoeda(entrada.valorVenda) },
        { nome: 'custo', valor: formatarMoeda(entrada.custo) },
        { nome: 'percentual', valor: pct(percentual) },
      ],
      resultado: 'margem ' + formatarMoeda(resultado.hipotetico.margemValor) + ' (' + pct(resultado.hipotetico.margemPercentual) + ')',
      premissas: ['Custo e preço constantes; percentual informado pelo usuário.'],
    });
    if (resultado.variacaoMargemPP < -2) {
      achados.push(criarAchado({
        prefixo: 'calc-cenario-' + percentual, categoria: 'Cálculo · cenário', severidade: 'atencao',
        campo: 'cenário ' + pct(percentual),
        motivo: 'A margem cai ' + pct(Math.abs(resultado.variacaoMargemPP)) + ' pontos percentuais em relação ao cenário atual.',
        consequencia: 'O cenário reduz a rentabilidade e pode exigir repasse de preço.',
        providencia: 'Discutir preço de manutenção de lucro (' + formatarMoeda(resultado.precoParaManterLucro) + ') com o responsável comercial.',
      }));
    }
  }

  calculos.push({
    titulo: 'Preço para preservar o lucro',
    formula: '(margem atual + custo) / (1 − percentual / 100)',
    variaveis: percentuais.map((valor, indice) => ({ nome: 'cenário ' + (indice + 1), valor: pct(valor) })),
    resultado: linhas.map((linha) => pct(linha.percentual) + ': ' + formatarMoeda(linha.precoManterLucro)).join('; '),
    premissas: ['O lucro absoluto atual é mantido em cada cenário.'],
  });

  return {
    linhas,
    calculos,
    achados: consolidarRiscos(achados),
    premissas: PREMISSAS_CALCULO,
  };
}

export function validarEntradasMargem(entrada: EntradaMargem): string[] {
  return validarMargem(entrada);
}

export function validarEntradasSplit(entrada: EntradaSplit): string[] {
  return validarSplit(entrada);
}
