import type { Achado, NivelRisco, SeveridadeAchado, TipoAchado } from './tipos.ts';

export type CriterioRisco = {
  nivel: NivelRisco;
  criterio: string;
  prazoTipico: string;
};

/**
 * Critérios documentados de classificação. O nível orienta prioridade; não é
 * probabilidade estatística nem conclusão automática de ilegalidade.
 */
export const CRITERIOS_RISCO: CriterioRisco[] = [
  {
    nivel: 'critico',
    criterio: 'Lacuna estrutural em item crítico, sem evidência de controle, com efeito potencial em documentos, apuração ou caixa e providência imediata.',
    prazoTipico: 'Até 7 dias',
  },
  {
    nivel: 'alto',
    criterio: 'Inconsistência relevante ou dado obrigatório ausente que impede confirmar o tratamento tributário e pode gerar retrabalho, divergência ou perda de crédito.',
    prazoTipico: 'Até 30 dias',
  },
  {
    nivel: 'medio',
    criterio: 'Controle parcial, informação não confirmada ou inconsistência pontual sem efeito sistêmico comprovado.',
    prazoTipico: 'Até 60 dias',
  },
  {
    nivel: 'baixo',
    criterio: 'Oportunidade de organização, padronização ou revisão preventiva sem exposição identificada.',
    prazoTipico: 'Até 90 dias',
  },
  {
    nivel: 'informacao-insuficiente',
    criterio: 'Não há dados mínimos para avaliar o risco. Requer coleta antes de classificar.',
    prazoTipico: 'Antes de decidir',
  },
];

const ORDEM: Record<NivelRisco, number> = {
  critico: 0,
  alto: 1,
  medio: 2,
  baixo: 3,
  'informacao-insuficiente': 4,
};

function hashTexto(texto: string): string {
  let hash = 0;
  for (let i = 0; i < texto.length; i += 1) {
    hash = (hash * 31 + texto.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

export function idAchado(prefixo: string, motivo: string): string {
  return prefixo + '-' + hashTexto(motivo);
}

export function nivelPorSeveridade(severidade: SeveridadeAchado, critico = false): NivelRisco {
  if (severidade === 'limitacao') return 'informacao-insuficiente';
  if (severidade === 'inconsistencia') return critico ? 'critico' : 'alto';
  if (severidade === 'atencao') return critico ? 'alto' : 'medio';
  return 'baixo';
}

export type EntradaAchado = {
  prefixo: string;
  categoria: string;
  severidade: SeveridadeAchado;
  motivo: string;
  consequencia: string;
  providencia: string;
  campo?: string;
  valor?: string;
  evidencia?: string;
  baseNormativa?: string;
  critico?: boolean;
  nivel?: NivelRisco;
  tipoAchado?: TipoAchado;
};

/** Inferência conservadora quando o chamador não informa a natureza do achado. */
export function inferirTipoAchado(entrada: Pick<EntradaAchado, 'categoria' | 'severidade' | 'motivo'>): TipoAchado {
  if (entrada.severidade === 'informacao' || entrada.severidade === 'limitacao') return 'analise-complementar';
  const motivo = entrada.motivo.toLowerCase();
  if (motivo.includes('não consta da tabela')) return 'codigo-inexistente';
  if (motivo.includes('fora de contexto')) return 'codigo-fora-de-contexto';
  if (
    motivo.includes('vinculado ao cst') ||
    motivo.includes('simultaneamente') ||
    motivo.includes('difere do total') ||
    motivo.includes('sem base de cálculo') ||
    motivo.includes('sem cst') ||
    motivo.includes('repetido') ||
    motivo.includes('duplicad')
  ) return 'divergencia-relacionamento';
  if (
    motivo.includes('fora do formato') ||
    motivo.includes('não possui') ||
    motivo.includes('vazio') ||
    motivo.includes('não foi localizado') ||
    motivo.includes('não informa') ||
    motivo.includes('inválido')
  ) return 'erro-estrutural';
  return 'risco';
}

export function criarAchado(entrada: EntradaAchado): Achado {
  const campos: Achado = {
    id: idAchado(entrada.prefixo, entrada.motivo + (entrada.campo ?? '')),
    categoria: entrada.categoria,
    severidade: entrada.severidade,
    nivelRisco: entrada.nivel ?? nivelPorSeveridade(entrada.severidade, entrada.critico),
    tipoAchado: entrada.tipoAchado ?? inferirTipoAchado(entrada),
    motivo: entrada.motivo,
    consequencia: entrada.consequencia,
    providencia: entrada.providencia,
  };
  if (entrada.campo !== undefined) campos.campo = entrada.campo;
  if (entrada.valor !== undefined) campos.valor = entrada.valor;
  if (entrada.evidencia !== undefined) campos.evidencia = entrada.evidencia;
  if (entrada.baseNormativa !== undefined) campos.baseNormativa = entrada.baseNormativa;
  return campos;
}

export function consolidarRiscos(achados: Achado[]): Achado[] {
  const vistos = new Set<string>();
  const unicos: Achado[] = [];
  for (const achado of achados) {
    const chave = achado.categoria + '|' + achado.campo + '|' + achado.motivo;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    unicos.push(achado);
  }
  return unicos.sort((a, b) => {
    const ordem = ORDEM[a.nivelRisco] - ORDEM[b.nivelRisco];
    if (ordem !== 0) return ordem;
    return a.categoria.localeCompare(b.categoria, 'pt-BR');
  });
}

export function contarPorNivel(achados: Achado[]): Record<NivelRisco, number> {
  const contagem: Record<NivelRisco, number> = {
    critico: 0,
    alto: 0,
    medio: 0,
    baixo: 0,
    'informacao-insuficiente': 0,
  };
  for (const achado of achados) contagem[achado.nivelRisco] += 1;
  return contagem;
}

export type ResumoRiscos = {
  total: number;
  contagem: Record<NivelRisco, number>;
  nivelPredominante: NivelRisco;
  texto: string;
};

export function resumoRiscos(achados: Achado[]): ResumoRiscos {
  const contagem = contarPorNivel(achados);
  let predominante: NivelRisco = 'baixo';
  if (contagem.critico > 0) predominante = 'critico';
  else if (contagem.alto > 0) predominante = 'alto';
  else if (contagem.medio > 0) predominante = 'medio';
  else if (contagem['informacao-insuficiente'] > 0 && contagem.baixo === 0) predominante = 'informacao-insuficiente';
  const texto = achados.length === 0
    ? 'Nenhum risco foi identificado com os dados informados.'
    : 'Foram consolidados ' + achados.length + ' ponto(s) de atenção: ' +
      contagem.critico + ' crítico(s), ' + contagem.alto + ' alto(s), ' + contagem.medio +
      ' médio(s), ' + contagem.baixo + ' baixo(s) e ' + contagem['informacao-insuficiente'] +
      ' com informação insuficiente.';
  return { total: achados.length, contagem, nivelPredominante: predominante, texto };
}

/** Converte respostas de diagnóstico em achados com consequência e providência. */
export function achadosDeRespostas(
  respostas: Array<{ campo: string; rotulo: string; valor: string; tema: string }>,
): Achado[] {
  const achados: Achado[] = [];
  for (const item of respostas) {
    if (item.valor === 'sim' || item.valor === 'pronto') continue;
    const ehParcial = item.valor === 'parcial';
    const ehNaoSei = item.valor === 'nao-sei';
    achados.push(criarAchado({
      prefixo: 'risco-' + item.campo,
      categoria: item.tema,
      severidade: ehNaoSei ? 'limitacao' : ehParcial ? 'atencao' : 'inconsistencia',
      campo: item.campo,
      valor: item.valor,
      motivo: ehNaoSei
        ? 'Não foi confirmado: ' + item.rotulo
        : ehParcial
          ? 'Controle parcial: ' + item.rotulo
          : 'Lacuna declarada: ' + item.rotulo,
      consequencia: ehNaoSei
        ? 'Sem a confirmação, o risco não pode ser dimensionado.'
        : 'A lacuna pode gerar retrabalho, divergência documental ou dificuldade de comprovar a decisão fiscal.',
      providencia: ehNaoSei
        ? 'Levantar a informação com o responsável antes de decidir.'
        : 'Definir responsável, evidência e prazo para regularizar a frente.',
      critico: false,
      nivel: ehNaoSei ? 'informacao-insuficiente' : ehParcial ? 'medio' : 'alto',
    }));
  }
  return consolidarRiscos(achados);
}
