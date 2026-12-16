/**
 * Ferramenta 3 — Calculadora de Impacto do Split Payment no Caixa.
 * Modelo educativo, com premissas explícitas. Não representa apuração oficial.
 */

export interface EntradaSplit {
  receitaMensal: number;
  percentualB2B: number;
  prazoMedioDias: number;
  percentualRetencao: number;
}

export interface CenarioSplit {
  chave: 'otimista' | 'base' | 'pessimista';
  nome: string;
  retencao: number;
  prazoDias: number;
  receitaB2B: number;
  retidoMes: number;
  capitalComprometido: number;
}

export interface LinhaSensibilidade {
  retencao: number;
  retidoMes: number;
  capitalComprometido: number;
  variacaoCapital: number;
}

export interface ResultadoSplit {
  receitaB2B: number;
  receitaB2C: number;
  retidoMes: number;
  retidoAno: number;
  prazoMeses: number;
  capitalComprometido: number;
  percentualDaReceita: number;
  cenarios: CenarioSplit[];
  sensibilidade: LinhaSensibilidade[];
  alertas: string[];
}

export const LIMITES_SPLIT = {
  receitaMaxima: 1_000_000_000_000,
  prazoMaximoDias: 365,
} as const;

function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(Math.max(valor, min), max);
}

export function validarSplit(entrada: EntradaSplit): string[] {
  const erros: string[] = [];
  const { receitaMensal, percentualB2B, prazoMedioDias, percentualRetencao } = entrada;

  if (!Number.isFinite(receitaMensal) || receitaMensal <= 0) {
    erros.push('Informe uma receita mensal maior que zero.');
  } else if (receitaMensal > LIMITES_SPLIT.receitaMaxima) {
    erros.push('A receita informada excede o limite da calculadora (R$ 1 trilhão).');
  }

  if (!Number.isFinite(percentualB2B) || percentualB2B < 0 || percentualB2B > 100) {
    erros.push('O percentual de vendas B2B deve estar entre 0% e 100%.');
  }

  if (!Number.isFinite(prazoMedioDias) || prazoMedioDias < 0 || prazoMedioDias > LIMITES_SPLIT.prazoMaximoDias) {
    erros.push('O prazo médio de recebimento deve estar entre 0 e 365 dias.');
  }

  if (!Number.isFinite(percentualRetencao) || percentualRetencao < 0 || percentualRetencao > 100) {
    erros.push('O percentual hipotético de retenção deve estar entre 0% e 100%.');
  }

  return erros;
}

function montarCenario(
  chave: CenarioSplit['chave'],
  nome: string,
  receitaMensal: number,
  percentualB2B: number,
  prazoDias: number,
  retencao: number,
): CenarioSplit {
  const receitaB2B = receitaMensal * (percentualB2B / 100);
  const retidoMes = receitaB2B * (retencao / 100);
  const prazoMeses = prazoDias / 30;
  return {
    chave,
    nome,
    retencao: arredondar(retencao, 1),
    prazoDias: arredondar(prazoDias, 0),
    receitaB2B: arredondar(receitaB2B),
    retidoMes: arredondar(retidoMes),
    capitalComprometido: arredondar(retidoMes * prazoMeses),
  };
}

export function calcularSplit(entrada: EntradaSplit): ResultadoSplit {
  const erros = validarSplit(entrada);
  if (erros.length > 0) {
    throw new RangeError(erros.join(' '));
  }

  const receitaMensal = entrada.receitaMensal;
  const percentualB2B = entrada.percentualB2B;
  const prazoDias = entrada.prazoMedioDias;
  const retencao = entrada.percentualRetencao;

  const receitaB2B = receitaMensal * (percentualB2B / 100);
  const receitaB2C = receitaMensal - receitaB2B;
  const retidoMes = receitaB2B * (retencao / 100);
  const prazoMeses = prazoDias / 30;
  const capitalComprometido = retidoMes * prazoMeses;

  const cenarios: CenarioSplit[] = [
    montarCenario(
      'otimista',
      'Otimista',
      receitaMensal,
      percentualB2B,
      Math.max(0, prazoDias - 15),
      Math.max(0, retencao - 5),
    ),
    montarCenario('base', 'Base (suas premissas)', receitaMensal, percentualB2B, prazoDias, retencao),
    montarCenario(
      'pessimista',
      'Pessimista',
      receitaMensal,
      percentualB2B,
      prazoDias + 30,
      Math.min(100, retencao + 5),
    ),
  ];

  // Remove níveis repetidos quando a retenção informada está perto de 0% ou 100%.
  const niveisSensibilidade = Array.from(
    new Set([
      limitar(retencao - 10, 0, 100),
      limitar(retencao - 5, 0, 100),
      limitar(retencao, 0, 100),
      limitar(retencao + 5, 0, 100),
      limitar(retencao + 10, 0, 100),
    ]),
  ).sort((a, b) => a - b);

  const sensibilidade: LinhaSensibilidade[] = niveisSensibilidade.map((nivel) => {
    const retido = receitaB2B * (nivel / 100);
    const capital = retido * prazoMeses;
    return {
      retencao: arredondar(nivel, 1),
      retidoMes: arredondar(retido),
      capitalComprometido: arredondar(capital),
      variacaoCapital: arredondar(capital - capitalComprometido),
    };
  });

  const alertas: string[] = [];
  if (prazoDias > 60) {
    alertas.push(
      'Ciclo de recebimento longo: quanto maior o prazo médio, maior o volume de tributos embutido nos recebíveis.',
    );
  }
  if (percentualB2B >= 60) {
    alertas.push(
      'Concentração em vendas B2B: a exposição ao split payment tende a ser proporcionalmente maior nesse canal.',
    );
  }
  if (retencao === 0) {
    alertas.push(
      'Com retenção hipotética em 0%, não há efeito simulado. Altere a premissa para visualizar cenários.',
    );
  }
  if (prazoDias === 0) {
    alertas.push(
      'Com prazo de recebimento zero, o efeito no ciclo de recebíveis é mínimo — mas o momento do recolhimento ainda precisa ser planejado.',
    );
  }

  return {
    receitaB2B: arredondar(receitaB2B),
    receitaB2C: arredondar(receitaB2C),
    retidoMes: arredondar(retidoMes),
    retidoAno: arredondar(retidoMes * 12),
    prazoMeses: arredondar(prazoMeses, 2),
    capitalComprometido: arredondar(capitalComprometido),
    percentualDaReceita:
      receitaMensal > 0 ? arredondar((capitalComprometido / receitaMensal) * 100, 1) : 0,
    cenarios,
    sensibilidade,
    alertas,
  };
}
