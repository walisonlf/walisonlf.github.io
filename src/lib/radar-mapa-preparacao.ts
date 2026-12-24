export type RegimeMapa = 'simples' | 'presumido' | 'real' | 'nao-sei';
export type AtividadeMapa =
  | 'industria'
  | 'comercio'
  | 'servicos'
  | 'transporte'
  | 'ecommerce'
  | 'mista';
export type PreocupacaoMapa =
  | 'preco-margem'
  | 'caixa'
  | 'cadastro-erp'
  | 'creditos'
  | 'icms-difal'
  | 'documentos'
  | 'obrigacoes'
  | 'nao-sei';
export type OperacaoInterestadualMapa = 'sim' | 'nao' | 'nao-sei';
export type SituacaoErpMapa = 'testado' | 'revisando' | 'nao-revisado' | 'nao-sei';

export interface RespostasMapa {
  regime: RegimeMapa;
  atividade: AtividadeMapa;
  preocupacao: PreocupacaoMapa;
  interestadual: OperacaoInterestadualMapa;
  erp: SituacaoErpMapa;
}

export interface FrenteMapa {
  codigo: string;
  rotulo: string;
  titulo: string;
  problema: string;
  primeiroPasso: string;
  reunir: string;
}

export interface ResultadoMapa {
  perfil: string;
  preocupacao: string;
  frentes: FrenteMapa[];
  observacao: string;
}

const REGIMES: Record<RegimeMapa, string> = {
  simples: 'Simples Nacional',
  presumido: 'Lucro Presumido',
  real: 'Lucro Real',
  'nao-sei': 'Não sei informar',
};

const ATIVIDADES: Record<AtividadeMapa, string> = {
  industria: 'Indústria e fabricação',
  comercio: 'Comércio e distribuição',
  servicos: 'Prestação de serviços',
  transporte: 'Transportes e logística',
  ecommerce: 'Comércio eletrônico',
  mista: 'Mais de uma atividade',
};

const PREOCUPACOES: Record<PreocupacaoMapa, string> = {
  'preco-margem': 'Preço, margem e transição IBS/CBS',
  caixa: 'Fluxo de caixa e recebimentos',
  'cadastro-erp': 'Cadastro fiscal e ERP',
  creditos: 'Créditos e aproveitamento tributário',
  'icms-difal': 'ICMS, ICMS-ST e DIFAL',
  documentos: 'Emissão de documentos fiscais',
  obrigacoes: 'SPED e obrigações acessórias',
  'nao-sei': 'Ainda não sei identificar o principal ponto',
};

const INTERESTADUAL: Record<OperacaoInterestadualMapa, string> = {
  sim: 'Sim',
  nao: 'Não',
  'nao-sei': 'Não sei informar',
};

const SITUACAO_ERP: Record<SituacaoErpMapa, string> = {
  testado: 'Já revisamos e testamos',
  revisando: 'Estamos revisando',
  'nao-revisado': 'Ainda não começamos',
  'nao-sei': 'Não sei informar',
};

const FRENTES: Record<string, Omit<FrenteMapa, 'rotulo'>> = {
  'preco-margem': {
    codigo: 'preco-margem',
    titulo: 'Preço, margem e transição IBS/CBS',
    problema: 'Ainda falta visualizar como a transição pode repercutir na formação de preços, nos custos e nos créditos da operação.',
    primeiroPasso: 'Selecione os produtos ou serviços mais relevantes, reúna a lógica atual de formação do preço e mapeie compras e vendas. Faça simulações com premissas documentadas antes de alterar tabelas.',
    reunir: 'Mix principal de produtos ou serviços, composição do preço, notas de compra e venda e regime tributário.',
  },
  caixa: {
    codigo: 'caixa',
    titulo: 'Fluxo de caixa, recebimentos e conciliação',
    problema: 'A empresa pode precisar entender como prazos de recebimento, liquidação e conciliação se relacionam com a transição tributária.',
    primeiroPasso: 'Desenhe o caminho do pagamento até a conciliação, separando meios de pagamento, prazos, taxas e responsáveis. Depois, simule cenários com dados reais e premissas explícitas.',
    reunir: 'Prazos médios de recebimento, meios de pagamento, relatórios de conciliação e fluxo financeiro.',
  },
  'cadastro-erp': {
    codigo: 'cadastro-erp',
    titulo: 'Cadastro fiscal, documentos e ERP',
    problema: 'Cadastros, regras fiscais e integrações precisam ser conferidos antes de qualquer alteração em produção.',
    primeiroPasso: 'Faça inventário de sistemas, versões, integrações e cadastros críticos. Compare o cronograma técnico oficial com o fornecedor e valide os ajustes em homologação.',
    reunir: 'Nome e versão do ERP, lista de integrações, amostra de cadastros e plano de atualização do fornecedor.',
  },
  creditos: {
    codigo: 'creditos',
    titulo: 'Créditos e aproveitamento tributário',
    problema: 'É importante verificar se os créditos escriturados correspondem aos documentos, ao regime e às regras aplicáveis ao período.',
    primeiroPasso: 'Concilie documentos de entrada, escrituração e apuração por período. Separe divergências e confirme os critérios legais antes de retificar ou compensar qualquer valor.',
    reunir: 'Amostra de documentos de entrada, EFD Contribuições quando aplicável, apurações e memória dos créditos.',
  },
  'icms-difal': {
    codigo: 'icms-difal',
    titulo: 'Operações estaduais, ICMS-ST e DIFAL',
    problema: 'O tratamento pode variar conforme UF, operação, mercadoria, destinatário e responsabilidade pelo recolhimento.',
    primeiroPasso: 'Liste as principais rotas de compra e venda e confira NCM, CEST quando aplicável, CFOP, CST, origem, destino e vigência da regra antes de mudar cadastros ou cálculos.',
    reunir: 'UFs de origem e destino, operações recorrentes, cadastro dos itens e documentos fiscais de exemplo.',
  },
  documentos: {
    codigo: 'documentos',
    titulo: 'Emissão de documentos fiscais',
    problema: 'Leiautes, campos, códigos de serviço e integrações precisam estar alinhados à documentação técnica aplicável.',
    primeiroPasso: 'Identifique os documentos emitidos, os sistemas envolvidos e a versão utilizada. Confira notas técnicas e cronogramas oficiais e teste a emissão em homologação.',
    reunir: 'Modelos de NF-e, NFC-e, NFS-e ou CT-e utilizados, versão do emissor e mapa de integrações.',
  },
  obrigacoes: {
    codigo: 'obrigacoes',
    titulo: 'SPED, fechamento e obrigações acessórias',
    problema: 'O fechamento depende de consistência entre documentos, cadastros, apuração e arquivos transmitidos.',
    primeiroPasso: 'Monte uma matriz por obrigação, período, responsável e sistema de origem. Concilie documentos, apuração e arquivo antes da transmissão ou de uma retificação.',
    reunir: 'Calendário de obrigações, EFDs aplicáveis, relatórios de apuração e controles de fechamento.',
  },
  'nao-sei': {
    codigo: 'nao-sei',
    titulo: 'Mapeamento inicial da operação',
    problema: 'Antes de escolher uma correção, é necessário entender como a empresa vende, compra, emite documentos e apura tributos.',
    primeiroPasso: 'Comece por um mapa simples: atividade, regime, estabelecimentos, estados atendidos, documentos emitidos, sistemas e responsáveis pelo fechamento.',
    reunir: 'Descrição das atividades, regime informado pelo contador, lista de estabelecimentos e relação dos sistemas utilizados.',
  },
  interestadual: {
    codigo: 'interestadual',
    titulo: 'Operações em diferentes estados',
    problema: 'Operações entre UFs podem envolver regras, responsabilidades e obrigações diferentes conforme a natureza da transação.',
    primeiroPasso: 'Organize as principais UFs de origem e destino e classifique as operações por mercadoria, serviço e perfil do destinatário. Só depois avalie ICMS, ICMS-ST e DIFAL em cada cenário.',
    reunir: 'Relação das UFs atendidas, operações mais frequentes e amostra de documentos de saída e entrada.',
  },
  'erp-revisao': {
    codigo: 'erp-revisao',
    titulo: 'Prontidão do ERP e dos cadastros',
    problema: 'Ainda não há confirmação de que o sistema e os cadastros críticos foram revisados e testados para as mudanças previstas.',
    primeiroPasso: 'Peça ao fornecedor do ERP o cronograma de adequação, identifique um ambiente de homologação e registre os testes pendentes por documento e tipo de operação.',
    reunir: 'Versão do ERP, contato do fornecedor, plano de atualização e lista de testes já realizados ou pendentes.',
  },
  'reforma-transicao': {
    codigo: 'reforma-transicao',
    titulo: 'Preparação para a transição tributária',
    problema: 'É necessário organizar o impacto potencial da transição por atividade, produto ou serviço, regime e sistema.',
    primeiroPasso: 'Separe operações de maior relevância econômica, mapeie os documentos e cadastros envolvidos e acompanhe atos oficiais sobre cronograma, leiautes e regras aplicáveis.',
    reunir: 'Atividades, principais produtos ou serviços, regime, sistemas utilizados e operações de maior volume.',
  },
};

function adicionarFrente(lista: FrenteMapa[], codigo: string): void {
  if (lista.some((frente) => frente.codigo === codigo) || lista.length >= 3) return;
  const frente = FRENTES[codigo];
  if (!frente) return;
  lista.push({
    ...frente,
    rotulo: lista.length === 0 ? 'Comece por aqui' : 'Também vale mapear',
  });
}

/**
 * Gera um roteiro educativo a partir das escolhas do visitante.
 * Não calcula tributos, não estima risco jurídico e não determina aplicabilidade.
 */
export function gerarMapaPreparacao(respostas: RespostasMapa): ResultadoMapa {
  const regime = REGIMES[respostas.regime] ? respostas.regime : 'nao-sei';
  const atividade = ATIVIDADES[respostas.atividade] ? respostas.atividade : 'mista';
  const preocupacao = PREOCUPACOES[respostas.preocupacao]
    ? respostas.preocupacao
    : 'nao-sei';
  const interestadual = INTERESTADUAL[respostas.interestadual]
    ? respostas.interestadual
    : 'nao-sei';
  const erp = SITUACAO_ERP[respostas.erp] ? respostas.erp : 'nao-sei';

  const frentes: FrenteMapa[] = [];
  adicionarFrente(frentes, preocupacao);

  if (interestadual === 'sim' && preocupacao !== 'icms-difal') {
    adicionarFrente(frentes, 'interestadual');
  }
  if (
    (erp === 'revisando' || erp === 'nao-revisado' || erp === 'nao-sei') &&
    preocupacao !== 'cadastro-erp'
  ) {
    adicionarFrente(frentes, 'erp-revisao');
  }
  if (preocupacao !== 'preco-margem') adicionarFrente(frentes, 'reforma-transicao');
  if (frentes.length < 2) adicionarFrente(frentes, 'obrigacoes');

  const perfil = [
    'Regime: ' + REGIMES[regime],
    'Atividade: ' + ATIVIDADES[atividade],
    'Operações interestaduais: ' + INTERESTADUAL[interestadual],
    'ERP e cadastros: ' + SITUACAO_ERP[erp],
  ].join(' · ');

  const observacaoRegime =
    regime === 'simples'
      ? 'No Simples Nacional, a leitura depende da atividade, do enquadramento e do período. Este roteiro não presume mudança automática de regime ou de tratamento tributário.'
      : regime === 'nao-sei'
        ? 'Confirme o regime com a contabilidade responsável antes de avaliar qualquer impacto ou tomar decisão.'
        : 'O tratamento depende da atividade, da operação, dos documentos, do enquadramento e do período de aplicação; o regime informado, sozinho, não fecha a análise.';

  const orientacaoAtividade: Record<AtividadeMapa, string> = {
    industria: 'Na indústria, comece separando compras de insumos, industrialização, saídas de produtos e cadastros por estabelecimento.',
    comercio: 'No comércio, organize compras, revendas, devoluções, estoques e canais de venda para conferir documentos e cadastros.',
    servicos: 'Em serviços, identifique o tipo de serviço, município envolvido, emissor de NFS-e, retenções e contratos, quando aplicáveis.',
    transporte: 'Em transporte e logística, organize as operações de frete, origem e destino, documentos CT-e/MDF-e e integrações, conforme aplicável.',
    ecommerce: 'No comércio eletrônico, separe canais e marketplaces, local de expedição, entrega, devoluções e emissão dos documentos fiscais.',
    mista: 'Quando há várias atividades, segregue receitas, compras e documentos por atividade e estabelecimento antes de comparar regras.',
  };

  const observacao = observacaoRegime + ' ' + orientacaoAtividade[atividade];

  return {
    perfil,
    preocupacao: PREOCUPACOES[preocupacao],
    frentes,
    observacao,
  };
}
