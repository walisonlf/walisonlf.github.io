/**
 * Conferências estruturais de CFOP e CEST.
 * Não substituem as tabelas oficiais completas (ainda não integradas como base local):
 * o CFOP é conferido por formato, tipo de operação e abrangência; o CEST, por formato.
 */

export type TipoOperacaoFiscal = 'entrada' | 'saida';
export type AbrangenciaFiscal = 'interna' | 'interestadual' | 'exterior';

export type AnaliseCfop = {
  codigo: string;
  formatoValido: boolean;
  tipoOperacao: TipoOperacaoFiscal | null;
  abrangencia: AbrangenciaFiscal | null;
  problemas: string[];
};

export type AnaliseCest = {
  codigo: string;
  formatoValido: boolean;
  problemas: string[];
};

export function analisarCfop(valor: string): AnaliseCfop {
  const codigo = valor.replace(/\D+/g, '');
  const problemas: string[] = [];
  if (codigo.length !== 4) {
    problemas.push('CFOP deve ter 4 dígitos (' + codigo.length + ' encontrado(s)).');
    return { codigo, formatoValido: false, tipoOperacao: null, abrangencia: null, problemas };
  }
  const primeiro = codigo[0];
  let tipoOperacao: TipoOperacaoFiscal | null = null;
  let abrangencia: AbrangenciaFiscal | null = null;
  if (primeiro === '1') { tipoOperacao = 'entrada'; abrangencia = 'interna'; }
  else if (primeiro === '2') { tipoOperacao = 'entrada'; abrangencia = 'interestadual'; }
  else if (primeiro === '3') { tipoOperacao = 'entrada'; abrangencia = 'exterior'; }
  else if (primeiro === '5') { tipoOperacao = 'saida'; abrangencia = 'interna'; }
  else if (primeiro === '6') { tipoOperacao = 'saida'; abrangencia = 'interestadual'; }
  else if (primeiro === '7') { tipoOperacao = 'saida'; abrangencia = 'exterior'; }
  else {
    problemas.push('Primeiro dígito do CFOP deve ser 1, 2, 3, 5, 6 ou 7.');
  }
  return {
    codigo,
    formatoValido: problemas.length === 0,
    tipoOperacao,
    abrangencia,
    problemas,
  };
}

export function analisarCest(valor: string): AnaliseCest {
  const codigo = valor.replace(/\D+/g, '');
  const problemas: string[] = [];
  if (codigo.length !== 7) {
    problemas.push('CEST deve ter 7 dígitos (' + codigo.length + ' encontrado(s)).');
  }
  return { codigo, formatoValido: problemas.length === 0, problemas };
}

export function rotuloAbrangenciaFiscal(abrangencia: AbrangenciaFiscal | null): string {
  if (abrangencia === 'interna') return 'interna';
  if (abrangencia === 'interestadual') return 'interestadual';
  if (abrangencia === 'exterior') return 'exterior';
  return 'não identificada';
}
