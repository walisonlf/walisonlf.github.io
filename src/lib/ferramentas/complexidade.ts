/**
 * Ferramenta 7 — Radar de Complexidade Operacional.
 * Pontua fatores operacionais que aumentam a complexidade fiscal.
 */

export interface EntradaComplexidade {
  estadosVenda: number;
  skus: number;
  percentualDevolucoes: number;
  canaisMarketplace: number;
  fornecedores: number;
  regimesEnvolvidos: number;
  operaInterestadual: boolean;
}

export type NivelComplexidade = 'baixa' | 'media' | 'alta';

export interface FatorComplexidade {
  id: string;
  nome: string;
  pontos: number;
  explicacao: string;
}

export interface ResultadoComplexidade {
  pontos: number;
  pontosMaximos: number;
  indice: number;
  nivel: NivelComplexidade;
  rotuloNivel: string;
  resumo: string;
  fatores: FatorComplexidade[];
  atencao: string[];
  plano: string[];
}

export const PONTOS_MAXIMOS_COMPLEXIDADE = 138;

export const ROTULOS_COMPLEXIDADE: Record<NivelComplexidade, string> = {
  baixa: 'Complexidade baixa',
  media: 'Complexidade média',
  alta: 'Complexidade alta',
};

function faixa(valor: number, limites: number[], pontos: number[]): number {
  for (let i = 0; i < limites.length; i += 1) {
    const limite = limites[i];
    const ponto = pontos[i];
    if (limite !== undefined && ponto !== undefined && valor <= limite) return ponto;
  }
  return pontos[pontos.length - 1] ?? 0;
}

export function validarComplexidade(entrada: EntradaComplexidade): string[] {
  const erros: string[] = [];
  const {
    estadosVenda,
    skus,
    percentualDevolucoes,
    canaisMarketplace,
    fornecedores,
    regimesEnvolvidos,
    operaInterestadual,
  } = entrada;

  if (!Number.isInteger(estadosVenda) || estadosVenda < 1 || estadosVenda > 27) {
    erros.push('Informe entre 1 e 27 estados de venda.');
  }
  if (!Number.isInteger(skus) || skus < 0 || skus > 5_000_000) {
    erros.push('A quantidade de SKUs deve ser um número inteiro entre 0 e 5.000.000.');
  }
  if (!Number.isFinite(percentualDevolucoes) || percentualDevolucoes < 0 || percentualDevolucoes > 100) {
    erros.push('O percentual de devoluções deve estar entre 0% e 100%.');
  }
  if (!Number.isInteger(canaisMarketplace) || canaisMarketplace < 0 || canaisMarketplace > 100) {
    erros.push('A quantidade de canais/marketplaces deve ser um inteiro entre 0 e 100.');
  }
  if (!Number.isInteger(fornecedores) || fornecedores < 0 || fornecedores > 1_000_000) {
    erros.push('A quantidade de fornecedores deve ser um inteiro entre 0 e 1.000.000.');
  }
  if (!Number.isInteger(regimesEnvolvidos) || regimesEnvolvidos < 1 || regimesEnvolvidos > 4) {
    erros.push('Informe entre 1 e 4 regimes tributários envolvidos.');
  }
  if (typeof operaInterestadual !== 'boolean') {
    erros.push('Informe se há operações interestaduais.');
  }

  return erros;
}

export function calcularComplexidade(entrada: EntradaComplexidade): ResultadoComplexidade {
  const erros = validarComplexidade(entrada);
  if (erros.length > 0) {
    throw new RangeError(erros.join(' '));
  }

  const fatores: FatorComplexidade[] = [];

  const pontosEstados = faixa(entrada.estadosVenda, [1, 4, 9, 19, 27], [0, 6, 14, 22, 30]);
  fatores.push({
    id: 'estados',
    nome: 'Estados de venda',
    pontos: pontosEstados,
    explicacao:
      entrada.estadosVenda === 1
        ? 'Vendas concentradas em uma UF reduzem a exposição a regras estaduais distintas.'
        : `Vendas em ${entrada.estadosVenda} UFs exigem atenção a regras estaduais, alíquotas, benefícios e obrigações acessórias diferentes.`,
  });

  const pontosSkus = faixa(entrada.skus, [50, 200, 1000, 5000, Number.MAX_SAFE_INTEGER], [0, 6, 13, 20, 26]);
  fatores.push({
    id: 'skus',
    nome: 'Quantidade de SKUs',
    pontos: pontosSkus,
    explicacao:
      entrada.skus > 200
        ? `Com ${entrada.skus.toLocaleString('pt-BR')} SKUs, a classificação fiscal (NCM, CST, cClassTrib) e a manutenção do cadastro passam a exigir processo e automação.`
        : 'Um portfólio menor facilita a revisão e a manutenção da classificação fiscal.',
  });

  const pontosDevolucoes = faixa(entrada.percentualDevolucoes, [0, 2, 5, 10, 100], [0, 4, 9, 14, 18]);
  fatores.push({
    id: 'devolucoes',
    nome: 'Devoluções',
    pontos: pontosDevolucoes,
    explicacao:
      entrada.percentualDevolucoes > 0
        ? `Devoluções de ${entrada.percentualDevolucoes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% exigem tratamento fiscal correto (nota de devolução, estorno de crédito, ajuste de estoque e de tributos).`
        : 'Sem devoluções relevantes, há menor risco de ajustes e estornos.',
  });

  const pontosMarketplace = faixa(entrada.canaisMarketplace, [0, 1, 3, 6, 100], [0, 4, 9, 14, 18]);
  fatores.push({
    id: 'marketplaces',
    nome: 'Marketplaces e canais',
    pontos: pontosMarketplace,
    explicacao:
      entrada.canaisMarketplace > 0
        ? `${entrada.canaisMarketplace} canal(is) adicional(is) de venda podem envolver regras de emissão, responsabilidade e repasse de tributos diferentes.`
        : 'Venda em canal próprio simplifica a definição de responsabilidades.',
  });

  const pontosFornecedores = faixa(entrada.fornecedores, [5, 20, 100, 500, 1_000_000], [0, 5, 11, 16, 20]);
  fatores.push({
    id: 'fornecedores',
    nome: 'Fornecedores',
    pontos: pontosFornecedores,
    explicacao:
      entrada.fornecedores > 5
        ? `Com ${entrada.fornecedores.toLocaleString('pt-BR')} fornecedores, o controle de documentos, créditos e regimes de cada parceiro fica mais complexo.`
        : 'Uma base pequena de fornecedores facilita o controle de documentos e créditos.',
  });

  const pontosRegimes = entrada.regimesEnvolvidos >= 4 ? 14 : (entrada.regimesEnvolvidos - 1) * 5;
  fatores.push({
    id: 'regimes',
    nome: 'Regimes tributários envolvidos',
    pontos: pontosRegimes,
    explicacao:
      entrada.regimesEnvolvidos > 1
        ? 'Operar com fornecedores ou clientes em regimes diferentes (Simples, Presumido, Real) altera créditos, preços e responsabilidades.'
        : 'Um único regime na cadeia reduz a necessidade de regras específicas por contraparte.',
  });

  const pontosInterestadual = entrada.operaInterestadual ? 12 : 0;
  fatores.push({
    id: 'interestadual',
    nome: 'Operações interestaduais',
    pontos: pontosInterestadual,
    explicacao: entrada.operaInterestadual
      ? 'Operações interestaduais trazem DIFAL, ICMS-ST, benefícios e, na transição, regras específicas do IBS.'
      : 'A ausência de operações interestaduais reduz a exposição a DIFAL e a regras de partilha.',
  });

  const pontos = fatores.reduce((soma, f) => soma + f.pontos, 0);
  const indice = Math.round((pontos / PONTOS_MAXIMOS_COMPLEXIDADE) * 100);

  let nivel: NivelComplexidade;
  if (indice < 35) nivel = 'baixa';
  else if (indice < 65) nivel = 'media';
  else nivel = 'alta';

  const fatoresRelevantes = [...fatores]
    .filter((f) => f.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos);

  const atencao: string[] = [];
  if (entrada.operaInterestadual) {
    atencao.push(
      'Revise DIFAL, ICMS-ST e benefícios fiscais por UF de destino — e acompanhe a transição para o IBS.',
    );
  }
  if (entrada.skus > 200) {
    atencao.push(
      'SKUs numerosos ampliam o esforço de classificação fiscal e de atualização do cClassTrib no cadastro e no ERP.',
    );
  }
  if (entrada.percentualDevolucoes > 2) {
    atencao.push(
      'Devoluções exigem rotina de nota de devolução, estorno de créditos e conferência de estoque.',
    );
  }
  if (entrada.canaisMarketplace > 0) {
    atencao.push(
      'Marketplaces podem assumir responsabilidades fiscais e alterar o fluxo de emissão e de repasse.',
    );
  }
  if (entrada.regimesEnvolvidos > 1) {
    atencao.push(
      'A convivência de regimes diferentes na cadeia afeta crédito, precificação e a leitura dos documentos fiscais.',
    );
  }

  const plano: string[] = [];
  for (const fator of fatoresRelevantes.slice(0, 4)) {
    plano.push(`Avaliar o impacto de ${fator.nome.toLowerCase()} na operação e no cadastro fiscal.`);
  }
  plano.push('Documentar as regras fiscais por combinação de UF, produto e canal de venda.');
  plano.push('Testar a emissão de documentos fiscais em homologação para os cenários mais críticos.');

  const resumo =
    nivel === 'alta'
      ? `Índice de complexidade ${indice}/100. A combinação de fatores da operação exige um diagnóstico estruturado antes de mudanças de cadastro, ERP ou precificação.`
      : nivel === 'media'
        ? `Índice de complexidade ${indice}/100. Há fatores relevantes que pedem revisão periódica e controles específicos.`
        : `Índice de complexidade ${indice}/100. A operação é comparativamente simples, mas os fundamentos de cadastro e documentação continuam necessários.`;

  return {
    pontos,
    pontosMaximos: PONTOS_MAXIMOS_COMPLEXIDADE,
    indice,
    nivel,
    rotuloNivel: ROTULOS_COMPLEXIDADE[nivel],
    resumo,
    fatores: fatoresRelevantes,
    atencao,
    plano,
  };
}
