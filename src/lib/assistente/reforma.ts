import { avaliarReforma, itensReforma, type ResultadoReforma } from '../ferramentas/checklist-reforma.ts';
import { eventosCalendario } from '../../data/calendario.ts';
import { compararMargens, PREMISSAS_CALCULO } from './calculos.ts';
import { dataHojeSaoPaulo } from '../calendario.ts';
import { statusDeCalendario } from './calendario-ponte.ts';
import { criarAchado, consolidarRiscos, resumoRiscos, type ResumoRiscos } from './riscos.ts';
import type { Achado, DadosColetados, MemoriaCalculo, NivelRisco } from './tipos.ts';

const IMPACTO_POR_AREA: Record<string, { impacto: string; dados: string }> = {
  'Cadastro de produtos': {
    impacto: 'Classificação, documentos fiscais, créditos e obrigações acessórias.',
    dados: 'Cadastro exportado com código, descrição, NCM, CST/CSOSN, unidade e preço.',
  },
  NCM: {
    impacto: 'Tributação por NCM, obrigações acessórias e benefícios/regras específicas.',
    dados: 'Lista dos itens de maior faturamento com NCM atual e justificativa de classificação.',
  },
  CST: {
    impacto: 'Destaque de ICMS, base, alíquota e compatibilidade entre regime e documento.',
    dados: 'CST/CSOSN por item e regime tributário da empresa.',
  },
  cClassTrib: {
    impacto: 'Classificação de IBS/CBS, créditos e preenchimento do grupo no documento.',
    dados: 'cClassTrib por item, CST de IBS/CBS e regras de transição aplicáveis.',
  },
  ERP: {
    impacto: 'Emissão de documentos, cálculo e integração entre cadastro, faturamento e apuração.',
    dados: 'Versão do ERP, módulos fiscais, cronograma de atualização e responsável de TI.',
  },
  'NF-e': {
    impacto: 'Layout, validação, campos de IBS/CBS e rejeições na emissão.',
    dados: 'Notas emitidas no período, layouts e notas técnicas implantadas.',
  },
  'Créditos tributários': {
    impacto: 'Aproveitamento de créditos, documentação de suporte e estorno.',
    dados: 'Relatório de créditos por tipo de operação e documentos vinculados.',
  },
  'Formação de preços': {
    impacto: 'Preço, margem, repasse e competitividade.',
    dados: 'Tabela de preços, estrutura de custos e participação de tributos.',
  },
  Margem: {
    impacto: 'Rentabilidade por produto/canal e sensibilidade a mudanças de alíquota.',
    dados: 'Margem atual por linha e premissas de custo.',
  },
  'Fluxo de caixa': {
    impacto: 'Capital de giro, prazo de recebimento e retenção no split payment.',
    dados: 'Receita mensal, mix B2B, prazo médio de recebimento e retenção estimada.',
  },
  Contabilidade: {
    impacto: 'Conciliação, conta de tributos e demonstrações financeiras.',
    dados: 'Plano de contas e rotina de conciliação fiscal/contábil.',
  },
  'Processos internos': {
    impacto: 'Retrabalho, prazos, controles e responsabilidades.',
    dados: 'Fluxo de emissão, conferência, escrituração e responsáveis.',
  },
};

const ROTULOS_SITUACAO: Record<string, string> = {
  pronto: 'Pronto',
  parcial: 'Em andamento',
  pendente: 'Pendente',
  'nao-sei': 'Não sei',
  'nao-avaliado': 'Não avaliado',
};

const ROTULOS_PRAZO: Record<'30' | '60' | '90', string> = {
  '30': 'Imediata · 30 dias',
  '60': 'Curta · 60 dias',
  '90': 'Estruturante · 90 dias',
};

export type ItemMaturidade = {
  id: string;
  area: string;
  item: string;
  situacao: string;
  risco: NivelRisco;
  impacto: string;
  providencia: string;
  prioridade: string;
  plano: '30' | '60' | '90';
  dadosNecessarios: string;
  critico: boolean;
};

export type DiagnosticoMaturidade = {
  resultado: ResultadoReforma;
  itens: ItemMaturidade[];
  achados: Achado[];
  resumo: string;
  resumoRiscos: ResumoRiscos;
};

function nivelDoItem(status: string, critico: boolean): NivelRisco {
  if (status === 'pronto') return 'baixo';
  if (status === 'parcial') return 'medio';
  if (status === 'pendente') return critico ? 'critico' : 'alto';
  return 'informacao-insuficiente';
}

/**
 * Diagnóstico de maturidade para a Reforma: reutiliza o checklist de 24 itens
 * e transforma cada pendência em risco com impacto, providência e dados necessários.
 */
export function diagnosticarMaturidade(dados: DadosColetados): DiagnosticoMaturidade {
  const respostas: Record<string, string | undefined> = {};
  for (const item of itensReforma) {
    const bruto = dados[item.id];
    if (typeof bruto === 'string' && ['pronto', 'parcial', 'pendente', 'nao-sei'].includes(bruto)) {
      respostas[item.id] = bruto;
    }
  }
  const resultado = avaliarReforma(respostas);
  const achados: Achado[] = [];
  const itens: ItemMaturidade[] = itensReforma.map((item) => {
    const status = respostas[item.id] ?? 'nao-avaliado';
    const risco = nivelDoItem(status, item.critico);
    const area = IMPACTO_POR_AREA[item.area] ?? {
      impacto: 'Impacto a avaliar no contexto da operação.',
      dados: 'Documentos e responsáveis da frente.',
    };
    const situacao = ROTULOS_SITUACAO[status] ?? 'Não avaliado';
    if (status !== 'pronto') {
      const motivo = status === 'nao-avaliado'
        ? 'Item não avaliado: ' + item.texto
        : status === 'nao-sei'
          ? 'Situação não confirmada: ' + item.texto
          : status === 'parcial'
            ? 'Item parcialmente atendido: ' + item.texto
            : 'Item pendente: ' + item.texto;
      achados.push(criarAchado({
        prefixo: 'mat-' + item.id,
        categoria: 'Reforma · ' + item.area,
        severidade: status === 'parcial' ? 'atencao' : 'inconsistencia',
        nivel: risco,
        campo: item.texto,
        valor: situacao,
        motivo,
        consequencia: area.impacto,
        providencia: item.detalhe,
        evidencia: 'Checklist de prontidão: peso ' + item.peso + (item.critico ? ' · item crítico' : ''),
        baseNormativa: 'EC 132/2023 e LC 214/2025 (conferir cronograma e regulamentação vigente).',
      }));
    }
    return {
      id: item.id,
      area: item.area,
      item: item.texto,
      situacao,
      risco,
      impacto: area.impacto,
      providencia: item.detalhe,
      prioridade: ROTULOS_PRAZO[item.plano],
      plano: item.plano,
      dadosNecessarios: area.dados,
      critico: item.critico,
    };
  });

  const consolidados = consolidarRiscos(achados);
  const resumoFinal = resumoRiscos(consolidados);
  const resumo = resultado.respondidos === 0
    ? 'Nenhum item foi respondido. Marque a situação das frentes para gerar o diagnóstico de maturidade.'
    : resultado.resumo + ' ' + resumoFinal.texto;

  return { resultado, itens, achados: consolidados, resumo, resumoRiscos: resumoFinal };
}

export type CenarioReforma = {
  nome: string;
  valorVenda: number;
  custo: number;
  percentualAtual: number;
  percentualHipotetico: number;
  margemAtualInformada?: number;
};

export type LinhaCenarioReforma = {
  nome: string;
  precoVenda: number;
  margemAtual: number;
  margemHipotetica: number;
  variacaoPP: number;
  precoManterLucro: number;
  tributosHipoteticos: number;
};

export type ComparacaoReforma = {
  linhas: LinhaCenarioReforma[];
  calculos: MemoriaCalculo[];
  achados: Achado[];
  premissas: string[];
};

/** Compara cenários informados pelo usuário reutilizando a calculadora de margem. */
export function compararCenariosReforma(cenarios: CenarioReforma[]): ComparacaoReforma {
  const validos = cenarios.filter((cenario) =>
    cenario.nome.trim() && Number.isFinite(cenario.valorVenda) && cenario.valorVenda > 0 &&
    Number.isFinite(cenario.custo) && cenario.custo >= 0).slice(0, 6);
  if (validos.length === 0) throw new RangeError('Informe ao menos um cenário com nome, preço de venda e custo válidos.');

  const linhas: LinhaCenarioReforma[] = [];
  const calculos: MemoriaCalculo[] = [];
  const achados: Achado[] = [];

  for (const cenario of validos) {
    const calculo = compararMargens({
      valorVenda: cenario.valorVenda,
      custo: cenario.custo,
      margemAtualInformada: cenario.margemAtualInformada ?? 0,
      percentualAtual: cenario.percentualAtual,
      percentualHipotetico: cenario.percentualHipotetico,
    });
    linhas.push({
      nome: cenario.nome,
      precoVenda: cenario.valorVenda,
      margemAtual: calculo.margem.atual.margemValor,
      margemHipotetica: calculo.margem.hipotetico.margemValor,
      variacaoPP: calculo.margem.variacaoMargemPP,
      precoManterLucro: calculo.margem.precoParaManterLucro,
      tributosHipoteticos: calculo.margem.hipotetico.tributos,
    });
    for (const memoria of calculo.calculos) {
      calculos.push({ ...memoria, titulo: cenario.nome + ' · ' + memoria.titulo });
    }
    for (const achado of calculo.achados) {
      achados.push({ ...achado, categoria: cenario.nome + ' · ' + achado.categoria });
    }
  }

  return {
    linhas,
    calculos,
    achados: consolidarRiscos(achados),
    premissas: [
      ...PREMISSAS_CALCULO,
      'Cada cenário usa os percentuais informados pelo usuário; não há alíquota oficial embutida no comparador.',
    ],
  };
}

export type MarcoTransicao = {
  id: string;
  data: string;
  titulo: string;
  descricao: string;
  categoria: string;
  statusFonte: string;
  fonteNome: string;
  fonteUrl: string;
  notaData?: string;
};

export function marcosTransicao(hoje = dataHojeSaoPaulo()): MarcoTransicao[] {
  return [...eventosCalendario]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((evento) => ({
      id: evento.id,
      data: evento.data,
      titulo: evento.titulo,
      descricao: evento.descricao,
      categoria: evento.categoria,
      statusFonte: statusDeCalendario(evento, hoje),
      fonteNome: evento.fonteNome,
      fonteUrl: evento.fonteUrl,
      ...(evento.notaData ? { notaData: evento.notaData } : {}),
    }));
}

export const TOTAL_ITENS_REFORMA = itensReforma.length;
