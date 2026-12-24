/**
 * WLF — Diagnóstico guiado de exposição à Reforma Tributária.
 *
 * Lógica pura, executada no navegador. As sete dimensões são as mesmas do
 * módulo de impacto (/reforma-tributaria): margem, caixa, preço, contratos,
 * sistemas, dados e governança. O resultado é uma autoavaliação educativa,
 * não uma auditoria nem uma apuração fiscal.
 */

import type { ContextoWhatsApp } from '../../config/whatsapp';

export type IdDimensaoDiagnostico =
  | 'margem'
  | 'caixa'
  | 'preco'
  | 'contratos'
  | 'sistemas'
  | 'dados'
  | 'governanca';

export type NivelExposicao = 'baixa' | 'moderada' | 'alta' | 'critica';
export type PlanoDiagnosticoId = 'essencial' | 'completo' | 'correcao-assistida';

export type OpcaoDiagnostico = {
  valor: 0 | 1 | 2 | 3;
  texto: string;
};

export type PerguntaDiagnostico = {
  id: IdDimensaoDiagnostico;
  dimensao: string;
  subtitulo: string;
  pergunta: string;
  opcoes: OpcaoDiagnostico[];
};

export type RespostasDiagnostico = Partial<Record<IdDimensaoDiagnostico, number>>;
export type RespostasDiagnosticoCompletas = Record<IdDimensaoDiagnostico, number>;

export type DimensaoAvaliada = {
  id: IdDimensaoDiagnostico;
  titulo: string;
  subtitulo: string;
  valor: number;
  nivel: NivelExposicao;
  nivelRotulo: string;
  leitura: string;
  acaoSugerida: string;
  ferramenta: { rotulo: string; href: string };
  whatsappContexto: ContextoWhatsApp;
};

export type PlanoSugerido = {
  id: PlanoDiagnosticoId;
  nome: string;
  preco: string;
  justificativa: string;
  href: string;
  whatsappContexto: ContextoWhatsApp;
};

export type ResultadoDiagnostico = {
  versao: 1;
  geradoEm: string;
  respostas: RespostasDiagnosticoCompletas;
  pontuacao: number;
  pontuacaoMaxima: number;
  percentualExposicao: number;
  nivel: NivelExposicao;
  nivelRotulo: string;
  resumo: string;
  dimensoes: DimensaoAvaliada[];
  prioridades: DimensaoAvaliada[];
  plano: PlanoSugerido;
  mensagemWhatsApp: string;
};

export type DiagnosticoSalvo = {
  versao: 1;
  respostas: RespostasDiagnosticoCompletas;
  geradoEm: string;
};

export const CHAVE_DIAGNOSTICO = 'wlf-diagnostico-guiado-v1';
export const PONTUACAO_MAXIMA = 21;

export const ROTULOS_NIVEL: Record<NivelExposicao, string> = {
  baixa: 'Baixa',
  moderada: 'Moderada',
  alta: 'Alta',
  critica: 'Crítica',
};

type MetaDimensao = {
  id: IdDimensaoDiagnostico;
  dimensao: string;
  subtitulo: string;
  acaoSugerida: string;
  ferramenta: { rotulo: string; href: string };
  whatsappContexto: ContextoWhatsApp;
  pergunta: string;
  opcoes: OpcaoDiagnostico[];
};

const METAS_DIMENSOES: MetaDimensao[] = [
  {
    id: 'margem',
    dimensao: 'Margem',
    subtitulo: 'O que sobra após os tributos.',
    acaoSugerida:
      'Simular margem por produto e revisar créditos de IBS/CBS antes de reajustar preços.',
    ferramenta: { rotulo: 'Simulador CBS/IBS e Margem', href: '/ferramentas/simulador-cbs-ibs-margem' },
    whatsappContexto: 'impactoMargem',
    pergunta: 'Como a empresa acompanha a margem depois dos tributos e dos créditos?',
    opcoes: [
      { valor: 0, texto: 'Há rotina mensal de apuração e revisão de créditos por operação.' },
      { valor: 1, texto: 'A margem é acompanhada, mas os créditos de IBS/CBS ainda não foram simulados.' },
      { valor: 2, texto: 'Sabemos que a carga muda, mas não temos estimativa de efeito por produto.' },
      { valor: 3, texto: 'Não há leitura de margem nem de créditos; preço e custo são tratados sem essa separação.' },
    ],
  },
  {
    id: 'caixa',
    dimensao: 'Caixa',
    subtitulo: 'Quando o dinheiro entra e sai.',
    acaoSugerida:
      'Estimar o efeito do Split Payment no capital de giro e montar um cenário de contingência.',
    ferramenta: { rotulo: 'Calculadora Split Payment no Caixa', href: '/ferramentas/calculadora-split-payment' },
    whatsappContexto: 'impactoCaixa',
    pergunta: 'Como a empresa avaliaria o efeito do Split Payment no fluxo de caixa?',
    opcoes: [
      { valor: 0, texto: 'Já modelamos retenção, prazos e necessidade de capital de giro para as principais operações.' },
      { valor: 1, texto: 'Entendemos o conceito, mas ainda não estimamos o efeito no caixa.' },
      { valor: 2, texto: 'Sabemos que parte das vendas B2B pode sofrer retenção, sem números ou plano de contingência.' },
      { valor: 3, texto: 'Não avaliamos o Split Payment nem o impacto de valores retidos no curto prazo.' },
    ],
  },
  {
    id: 'preco',
    dimensao: 'Preço',
    subtitulo: 'O que o cliente paga e o que fica para você.',
    acaoSugerida:
      'Revisar tabelas de preço e cenários de transição considerando a tributação atual e a futura.',
    ferramenta: { rotulo: 'Simulador CBS/IBS e Margem', href: '/ferramentas/simulador-cbs-ibs-margem' },
    whatsappContexto: 'impactoPreco',
    pergunta: 'Como a formação de preços está preparada para a transição?',
    opcoes: [
      { valor: 0, texto: 'Tabelas e contratos são revisados com o efeito de IBS/CBS e da tributação antiga.' },
      { valor: 1, texto: 'Há revisão de preços, mas sem simulação de cenários de transição.' },
      { valor: 2, texto: 'Os preços atuais não consideram claramente créditos e repasses da Reforma.' },
      { valor: 3, texto: 'Não há revisão de preços prevista para a transição.' },
    ],
  },
  {
    id: 'contratos',
    dimensao: 'Contratos',
    subtitulo: 'O que está assinado e o que precisa mudar.',
    acaoSugerida:
      'Mapear contratos longos e incluir cláusula de revisão tributária e responsabilidade por retenção.',
    ferramenta: { rotulo: 'Checklist ERP e Cadastro', href: '/ferramentas/checklist-erp-cadastro' },
    whatsappContexto: 'impactoContratos',
    pergunta: 'Os contratos com clientes e fornecedores preveem mudanças tributárias?',
    opcoes: [
      { valor: 0, texto: 'Contratos relevantes têm cláusula de revisão e responsabilidades tributárias revisadas.' },
      { valor: 1, texto: 'Alguns contratos preveem reajuste, mas ainda não foram mapeados.' },
      { valor: 2, texto: 'Existem contratos longos sem cláusula específica para IBS/CBS, IS ou retenção.' },
      { valor: 3, texto: 'Não sabemos quais contratos exigem revisão nem quem assume a retenção.' },
    ],
  },
  {
    id: 'sistemas',
    dimensao: 'Sistemas',
    subtitulo: 'ERP, emissão de notas e cadastro de produtos.',
    acaoSugerida:
      'Confirmar com o fornecedor do ERP o plano de parametrização, cadastro de produtos e testes.',
    ferramenta: { rotulo: 'Checklist ERP e Cadastro', href: '/ferramentas/checklist-erp-cadastro' },
    whatsappContexto: 'impactoSistemas',
    pergunta: 'Qual é o estágio do ERP e do cadastro fiscal para IBS, CBS e IS?',
    opcoes: [
      { valor: 0, texto: 'ERP e cadastro foram avaliados com plano de parametrização para a transição.' },
      { valor: 1, texto: 'O fornecedor de ERP foi consultado, mas ainda não há plano de testes.' },
      { valor: 2, texto: 'Sabemos que faltam campos e regras no ERP, mas não há cronograma interno.' },
      { valor: 3, texto: 'Não avaliamos se o ERP e o cadastro de produtos comportam as novas regras.' },
    ],
  },
  {
    id: 'dados',
    dimensao: 'Dados',
    subtitulo: 'O que o sistema registra e o que a decisão usa.',
    acaoSugerida:
      'Conferir NF-e, SPED e cadastro de produtos antes de usar os dados em simulações ou decisões.',
    ferramenta: { rotulo: 'Organizador de Documentos', href: '/ferramentas/organizador-documentos' },
    whatsappContexto: 'impactoDados',
    pergunta: 'Como estão os dados fiscais que servirão de base para a apuração?',
    opcoes: [
      { valor: 0, texto: 'NF-e, SPED e cadastro de produtos passam por conferências periódicas.' },
      { valor: 1, texto: 'Os documentos existem, mas revisões dependem de demanda ou fechamento.' },
      { valor: 2, texto: 'Há divergências conhecidas entre sistema, cadastro e documentos fiscais.' },
      { valor: 3, texto: 'Não sabemos se os dados históricos estão completos ou consistentes.' },
    ],
  },
  {
    id: 'governanca',
    dimensao: 'Governança',
    subtitulo: 'Quem decide, quem valida e quem responde.',
    acaoSugerida:
      'Definir responsáveis por classificar, validar e registrar decisões fiscais na rotina.',
    ferramenta: { rotulo: 'Radar de Complexidade Operacional', href: '/ferramentas/radar-complexidade-operacional' },
    whatsappContexto: 'impactoGovernanca',
    pergunta: 'Quem valida classificação, cadastro e apuração na rotina da empresa?',
    opcoes: [
      { valor: 0, texto: 'Papéis definidos e rotina periódica de revisão com registro de decisões.' },
      { valor: 1, texto: 'Há responsáveis informais, sem rotina formal de validação.' },
      { valor: 2, texto: 'A responsabilidade fica concentrada em uma pessoa ou no contador, sem plano de continuidade.' },
      { valor: 3, texto: 'Não está claro quem decide e quem valida as informações fiscais.' },
    ],
  },
];

export const perguntasDiagnostico: PerguntaDiagnostico[] = METAS_DIMENSOES.map((meta) => ({
  id: meta.id,
  dimensao: meta.dimensao,
  subtitulo: meta.subtitulo,
  pergunta: meta.pergunta,
  opcoes: meta.opcoes,
}));

const PLANOS_DIAGNOSTICO: Record<
  PlanoDiagnosticoId,
  { nome: string; preco: string; href: string; whatsappContexto: ContextoWhatsApp }
> = {
  essencial: {
    nome: 'Diagnóstico Essencial',
    preco: 'R$ 990',
    href: '/servicos-e-planos#plano-essencial',
    whatsappContexto: 'planoEssencial',
  },
  completo: {
    nome: 'Diagnóstico Completo Reforma 2027',
    preco: 'R$ 2.200',
    href: '/servicos-e-planos#plano-completo',
    whatsappContexto: 'planoCompleto',
  },
  'correcao-assistida': {
    nome: 'Completo + Correção Assistida',
    preco: 'A partir de R$ 3.900',
    href: '/servicos-e-planos#plano-correcao-assistida',
    whatsappContexto: 'planoCorrecao',
  },
};

export function nivelPorValor(valor: number): NivelExposicao {
  if (valor <= 0) return 'baixa';
  if (valor === 1) return 'moderada';
  if (valor === 2) return 'alta';
  return 'critica';
}

export function classificarPontuacao(pontuacao: number): NivelExposicao {
  if (pontuacao <= 4) return 'baixa';
  if (pontuacao <= 9) return 'moderada';
  if (pontuacao <= 14) return 'alta';
  return 'critica';
}

export function normalizarRespostas(
  respostas: RespostasDiagnostico | null | undefined,
): RespostasDiagnosticoCompletas | null {
  if (!respostas || typeof respostas !== 'object') return null;
  const normalizadas = {} as RespostasDiagnosticoCompletas;
  for (const pergunta of perguntasDiagnostico) {
    const valor = respostas[pergunta.id];
    if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < 0 || valor > 3) {
      return null;
    }
    normalizadas[pergunta.id] = valor;
  }
  return normalizadas;
}

function resumoPorNivel(nivel: NivelExposicao): string {
  switch (nivel) {
    case 'baixa':
      return 'As respostas indicam exposição baixa nas frentes avaliadas. Mantenha a revisão periódica e confirme os pontos ainda não documentados.';
    case 'moderada':
      return 'Há frentes com exposição moderada. Priorize as dimensões com maior pontuação antes de decisões de preço, caixa ou sistemas.';
    case 'alta':
      return 'As respostas indicam exposição alta em parte relevante da operação. Use as prioridades como ponto de partida para uma revisão mais profunda.';
    case 'critica':
      return 'As respostas indicam exposição crítica em várias frentes. Evite decisões isoladas e organize um plano de revisão e correção com prioridades claras.';
  }
}

function recomendarPlano(
  respostas: RespostasDiagnosticoCompletas,
  pontuacao: number,
): PlanoSugerido {
  const valores = Object.values(respostas);
  const criticas = valores.filter((valor) => valor === 3).length;

  let id: PlanoDiagnosticoId;
  let justificativa: string;

  if (pontuacao >= 13 || (criticas >= 2 && pontuacao >= 9)) {
    id = 'correcao-assistida';
    justificativa =
      'As respostas indicam exposição alta ou crítica em várias frentes. O Completo + Correção Assistida soma ao diagnóstico um plano de correção priorizado, orientação à equipe e validação das alterações.';
  } else if (pontuacao >= 5 || valores.some((valor) => valor >= 2)) {
    id = 'completo';
    justificativa =
      'As respostas indicam exposição moderada a alta em parte das dimensões. O Diagnóstico Completo Reforma 2027 aprofunda cadastros, documentos e impactos de margem e caixa.';
  } else {
    id = 'essencial';
    justificativa =
      'As respostas indicam exposição baixa e poucos pontos que exigem ação imediata. O Diagnóstico Essencial ajuda a confirmar prioridades iniciais com uma amostra da operação.';
  }

  return {
    id,
    ...PLANOS_DIAGNOSTICO[id],
    justificativa,
  };
}

/**
 * Resumo pronto para o WhatsApp: só o resultado declarado da autoavaliação
 * (pontuação, dimensões e plano sugerido). Nenhum dado pessoal ou da empresa
 * é coletado pela ferramenta; quem envia confere o texto antes no WhatsApp.
 */
export function montarMensagemDiagnostico(resultado: ResultadoDiagnostico): string {
  const prioridades =
    resultado.prioridades.length > 0
      ? resultado.prioridades.map((d) => `${d.titulo} (${d.nivelRotulo.toLowerCase()})`).join(', ')
      : 'nenhuma com exposição relevante';
  const principal = resultado.prioridades[0];
  const linhas = [
    'Olá! Fiz o Diagnóstico guiado de exposição da WLF.',
    `Resultado declarado: ${resultado.pontuacao}/${resultado.pontuacaoMaxima} pontos (exposição ${resultado.nivelRotulo.toLowerCase()}, ${resultado.percentualExposicao}%).`,
    `Principais dimensões: ${prioridades}.`,
  ];
  if (principal) {
    linhas.push(`Prioridade principal: ${principal.titulo}. Ação sugerida: ${principal.acaoSugerida}`);
  }
  linhas.push(
    `Plano sugerido pelo site: ${resultado.plano.nome}.`,
    'Gostaria de conversar sobre os próximos passos.',
  );
  return linhas.join('\n');
}

export function avaliarDiagnostico(
  respostas: RespostasDiagnostico,
  geradoEm: string = new Date().toISOString(),
): ResultadoDiagnostico {
  const completas = normalizarRespostas(respostas);
  if (!completas) {
    throw new Error('Responda todas as sete dimensões com uma opção válida de 0 a 3.');
  }
  if (Number.isNaN(Date.parse(geradoEm))) {
    throw new Error('Data de geração inválida.');
  }

  const dimensoes: DimensaoAvaliada[] = METAS_DIMENSOES.map((meta) => {
    const valor = completas[meta.id];
    const nivel = nivelPorValor(valor);
    const opcao = meta.opcoes.find((item) => item.valor === valor);
    return {
      id: meta.id,
      titulo: meta.dimensao,
      subtitulo: meta.subtitulo,
      valor,
      nivel,
      nivelRotulo: ROTULOS_NIVEL[nivel],
      leitura: opcao?.texto ?? '',
      acaoSugerida: meta.acaoSugerida,
      ferramenta: meta.ferramenta,
      whatsappContexto: meta.whatsappContexto,
    };
  });

  const pontuacao = dimensoes.reduce((total, dimensao) => total + dimensao.valor, 0);
  const nivel = classificarPontuacao(pontuacao);
  const prioridades = dimensoes
    .filter((dimensao) => dimensao.valor > 0)
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 3);

  const resultado: ResultadoDiagnostico = {
    versao: 1,
    geradoEm,
    respostas: completas,
    pontuacao,
    pontuacaoMaxima: PONTUACAO_MAXIMA,
    percentualExposicao: Math.round((pontuacao / PONTUACAO_MAXIMA) * 100),
    nivel,
    nivelRotulo: ROTULOS_NIVEL[nivel],
    resumo: resumoPorNivel(nivel),
    dimensoes,
    prioridades,
    plano: recomendarPlano(completas, pontuacao),
    mensagemWhatsApp: '',
  };

  resultado.mensagemWhatsApp = montarMensagemDiagnostico(resultado);
  return resultado;
}

export function serializarDiagnosticoSalvo(
  respostas: RespostasDiagnostico,
  geradoEm: string,
): string {
  const completas = normalizarRespostas(respostas);
  if (!completas) throw new Error('Respostas inválidas para salvar o diagnóstico.');
  if (Number.isNaN(Date.parse(geradoEm))) throw new Error('Data de geração inválida.');
  const salvo: DiagnosticoSalvo = { versao: 1, respostas: completas, geradoEm };
  return JSON.stringify(salvo);
}

export function parsearDiagnosticoSalvo(
  texto: string | null | undefined,
): DiagnosticoSalvo | null {
  if (!texto) return null;
  try {
    const dados = JSON.parse(texto) as Partial<DiagnosticoSalvo> & { respostas?: unknown };
    if (!dados || typeof dados !== 'object') return null;
    if (dados.versao !== 1 || typeof dados.geradoEm !== 'string') return null;
    if (Number.isNaN(Date.parse(dados.geradoEm))) return null;
    if (!dados.respostas || typeof dados.respostas !== 'object') return null;
    const respostas = normalizarRespostas(dados.respostas as RespostasDiagnostico);
    if (!respostas) return null;
    return { versao: 1, respostas, geradoEm: dados.geradoEm };
  } catch {
    return null;
  }
}

export function resultadoDoDiagnosticoSalvo(
  texto: string | null | undefined,
): ResultadoDiagnostico | null {
  const salvo = parsearDiagnosticoSalvo(texto);
  if (!salvo) return null;
  return avaliarDiagnostico(salvo.respostas, salvo.geradoEm);
}
