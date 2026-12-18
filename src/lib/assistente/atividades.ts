import type { AtividadeId, FluxoAtividade, TrilhaId } from './tipos.ts';

export type Atividade = {
  id: AtividadeId;
  trilha: TrilhaId;
  titulo: string;
  descricao: string;
  problema: string;
  fluxo: FluxoAtividade;
  icone: string;
  exemplo: string;
  complexa: boolean;
};

/**
 * As 14 atividades são a porta de entrada da plataforma. Cada uma tem um fluxo
 * próprio; nenhuma delas promete resultado sem dados mínimos ou fonte aplicável.
 */
export const atividades: Atividade[] = [
  {
    id: 'operacao',
    trilha: 'operacao',
    titulo: 'Analisar uma operação',
    descricao: 'Origem, destino, produto, finalidade, documento e tratamento tributário.',
    problema: 'Evita decidir sobre uma venda, compra ou prestação sem conferir fatos, documentos e tributos envolvidos.',
    fluxo: 'diagnostico-operacao',
    icone: 'search',
    exemplo: 'Venda interestadual de mercadoria para revenda, com ICMS-ST e destino SP.',
    complexa: true,
  },
  {
    id: 'xml',
    trilha: 'operacao',
    titulo: 'Conferir XML de NF-e',
    descricao: 'Leitura local de NF-e modelo 55, itens, tributos e inconsistências estruturais.',
    problema: 'Encontra campos ausentes, bases sem valor e grupos tributários incompletos antes de escriturar ou contestar.',
    fluxo: 'xml',
    icone: 'database',
    exemplo: 'XML de NF-e modelo 55 emitida por MG para SP.',
    complexa: true,
  },
  {
    id: 'erros',
    trilha: 'operacao',
    titulo: 'Investigar erro tributário',
    descricao: 'Rejeição, divergência ou retrabalho na emissão, apuração ou escrituração.',
    problema: 'Organiza a investigação do erro sem presumir culpa ou regra que não esteja documentada.',
    fluxo: 'diagnostico-operacao',
    icone: 'alert',
    exemplo: 'Nota rejeitada por CST incompatível com o regime informado.',
    complexa: true,
  },
  {
    id: 'icms',
    trilha: 'operacao',
    titulo: 'ICMS, ST e DIFAL',
    descricao: 'Operação interna ou interestadual, substituição tributária e diferencial de alíquota.',
    problema: 'Separa o que está documentado do que precisa ser confirmado em UF, produto e finalidade.',
    fluxo: 'diagnostico-operacao',
    icone: 'landmark',
    exemplo: 'Compra interestadual de mercadoria para uso e consumo, com DIFAL a avaliar.',
    complexa: true,
  },
  {
    id: 'pis-cofins',
    trilha: 'operacao',
    titulo: 'PIS, COFINS e créditos',
    descricao: 'Regime não cumulativo, receitas, custos, créditos e retenções.',
    problema: 'Ajuda a localizar onde o crédito ou a retenção pode existir sem afirmar direito sem documentos.',
    fluxo: 'diagnostico-operacao',
    icone: 'wallet',
    exemplo: 'Compra de insumo para revenda no regime não cumulativo.',
    complexa: true,
  },
  {
    id: 'ibs-cbs',
    trilha: 'reforma',
    titulo: 'IBS, CBS e Imposto Seletivo',
    descricao: 'Conceitos, incidência, não cumulatividade, créditos, regimes e transição.',
    problema: 'Explica a lógica da Reforma e mostra o que ainda depende de regulamentação.',
    fluxo: 'consulta',
    icone: 'sparkles',
    exemplo: 'Como funcionam IBS e CBS e o que muda em 2027?',
    complexa: false,
  },
  {
    id: 'reforma',
    trilha: 'reforma',
    titulo: 'Impactos da Reforma',
    descricao: 'Diagnóstico de maturidade em cadastro, ERP, preço, margem, caixa e processos.',
    problema: 'Transforma a transição em prioridades verificáveis, sem inventar alíquotas ou prazos.',
    fluxo: 'reforma-maturidade',
    icone: 'chart',
    exemplo: 'Minha empresa está pronta para a transição de 2026–2033?',
    complexa: true,
  },
  {
    id: 'codigos',
    trilha: 'operacao',
    titulo: 'NCM, CFOP, CST e cClassTrib',
    descricao: 'Conferência de códigos e campos fiscais do cadastro e do documento.',
    problema: 'Detecta formato, campo vazio e combinação incompatível antes de gerar nota ou arquivo.',
    fluxo: 'diagnostico-operacao',
    icone: 'layers',
    exemplo: 'NCM com 7 dígitos, CST e CSOSN preenchidos ao mesmo tempo.',
    complexa: true,
  },
  {
    id: 'cenarios',
    trilha: 'reforma',
    titulo: 'Simular cenários',
    descricao: 'Margem, preço de equilíbrio, repasse e capital retido no split payment.',
    problema: 'Mostra fórmula, premissa e sensibilidade para apoiar a decisão, sem prometer economia.',
    fluxo: 'cenarios',
    icone: 'calculator',
    exemplo: 'Comparar margem com alíquota atual de 12% e hipotética de 18%.',
    complexa: true,
  },
  {
    id: 'obrigacoes',
    trilha: 'pesquisa',
    titulo: 'Obrigações e prazos',
    descricao: 'Calendário, documentos, declarações e marcos da transição.',
    problema: 'Reúne prazos publicados e distingue obrigação vigente de etapa futura.',
    fluxo: 'obrigacoes',
    icone: 'calendar',
    exemplo: 'Quando começa a cobrança da CBS e quais documentos acompanhar?',
    complexa: false,
  },
  {
    id: 'riscos',
    trilha: 'operacao',
    titulo: 'Diagnóstico de riscos',
    descricao: 'Critérios, evidência, consequência e prioridade em cinco níveis.',
    problema: 'Consolida achados em um mapa executivo e evita tratar hipótese como certeza.',
    fluxo: 'riscos',
    icone: 'shield',
    exemplo: 'Quais riscos existem no cadastro fiscal e na emissão de notas?',
    complexa: true,
  },
  {
    id: 'diagnostico',
    trilha: 'operacao',
    titulo: 'Diagnóstico tributário',
    descricao: 'Sete dimensões de exposição com pontuação orientativa e plano inicial.',
    problema: 'Dá uma visão priorizada da operação antes de contratar uma revisão detalhada.',
    fluxo: 'diagnostico-tributario',
    icone: 'diagnostico',
    exemplo: 'Avaliar cadastro, SPED, NF-e, ICMS-ST, DIFAL, créditos e controles.',
    complexa: true,
  },
  {
    id: 'legislacao',
    trilha: 'pesquisa',
    titulo: 'Pesquisar legislação e fontes',
    descricao: 'Busca na base WLF com órgão, documento, data, vigência e trecho.',
    problema: 'Leva à fonte rastreável em vez de responder com uma regra sem fundamento.',
    fluxo: 'legislacao',
    icone: 'book',
    exemplo: 'O que a LC 214/2025 diz sobre cClassTrib?',
    complexa: false,
  },
  {
    id: 'relatorio',
    trilha: 'pesquisa',
    titulo: 'Montar relatório técnico',
    descricao: 'Consolida objetivo, dados, premissas, cálculos, riscos, plano e fontes.',
    problema: 'Gera um documento imprimível com identidade WLF e limites explícitos.',
    fluxo: 'relatorio',
    icone: 'printer',
    exemplo: 'Transformar a análise da operação em relatório para discussão interna.',
    complexa: true,
  },
];

export const atividadesPorId = new Map(atividades.map((atividade) => [atividade.id, atividade]));

export const trilhas: Array<{ id: TrilhaId; nome: string; descricao: string }> = [
  { id: 'pesquisa', nome: 'Pesquisa e fontes', descricao: 'Regra, vigência, obrigação e fundamento.' },
  { id: 'operacao', nome: 'Operação e documentos', descricao: 'Fatos, XML, cadastro, tributos e riscos.' },
  { id: 'reforma', nome: 'Reforma Tributária', descricao: 'IBS, CBS, transição, maturidade e cenários.' },
];

export function atividadePorId(id: string | null | undefined): Atividade | null {
  if (!id) return null;
  return atividadesPorId.get(id as AtividadeId) ?? null;
}
