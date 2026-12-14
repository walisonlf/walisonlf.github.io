/**
 * Ferramenta 5 — Calculadora de Retrabalho Fiscal.
 * Estima custo direto de horas gastas refazendo atividades fiscais.
 */

export interface EntradaRetrabalho {
  /** Horas mensais de retrabalho por pessoa envolvida. */
  horasPorPessoaMes: number;
  custoHora: number;
  pessoas: number;
}

export interface ResultadoRetrabalho {
  horasMesTotal: number;
  horasAnoTotal: number;
  custoMensal: number;
  custoTrimestral: number;
  custoAnual: number;
  custoMensalPorPessoa: number;
  custoAnualPorPessoa: number;
  diasUteisEquivalentesAno: number;
}

function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

export function validarRetrabalho(entrada: EntradaRetrabalho): string[] {
  const erros: string[] = [];
  const { horasPorPessoaMes, custoHora, pessoas } = entrada;

  if (!Number.isFinite(horasPorPessoaMes) || horasPorPessoaMes < 0 || horasPorPessoaMes > 744) {
    erros.push('As horas mensais de retrabalho devem estar entre 0 e 744 por pessoa.');
  }
  if (!Number.isFinite(custoHora) || custoHora < 0 || custoHora > 100_000) {
    erros.push('O custo por hora deve estar entre R$ 0 e R$ 100.000.');
  }
  if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 1000) {
    erros.push('A quantidade de pessoas deve ser um número inteiro entre 1 e 1.000.');
  }

  return erros;
}

export function calcularRetrabalho(entrada: EntradaRetrabalho): ResultadoRetrabalho {
  const erros = validarRetrabalho(entrada);
  if (erros.length > 0) {
    throw new RangeError(erros.join(' '));
  }

  const { horasPorPessoaMes, custoHora, pessoas } = entrada;
  const custoMensalPorPessoa = horasPorPessoaMes * custoHora;
  const custoMensal = custoMensalPorPessoa * pessoas;
  const horasMesTotal = horasPorPessoaMes * pessoas;

  return {
    horasMesTotal: arredondar(horasMesTotal, 1),
    horasAnoTotal: arredondar(horasMesTotal * 12, 1),
    custoMensal: arredondar(custoMensal),
    custoTrimestral: arredondar(custoMensal * 3),
    custoAnual: arredondar(custoMensal * 12),
    custoMensalPorPessoa: arredondar(custoMensalPorPessoa),
    custoAnualPorPessoa: arredondar(custoMensalPorPessoa * 12),
    // Jornada de referência de 8 horas por dia útil.
    diasUteisEquivalentesAno: arredondar((horasMesTotal * 12) / 8, 1),
  };
}
