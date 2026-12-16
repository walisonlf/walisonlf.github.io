/**
 * WLF — Meu Plano de Preparação para a Reforma Tributária.
 *
 * Dez etapas de preparação, com orientação prática, evidências e ferramenta de
 * apoio. O progresso fica apenas no armazenamento local do navegador e guarda
 * somente o status das etapas — nenhum dado pessoal ou fiscal é salvo.
 *
 * Revisão editorial: 16/12/2026.
 */

export const STATUS_ETAPA_PLANO = ['nao_iniciado', 'em_andamento', 'concluido'] as const;
export type StatusEtapaPlano = (typeof STATUS_ETAPA_PLANO)[number];

export const ROTULOS_STATUS_ETAPA: Record<StatusEtapaPlano, string> = {
  nao_iniciado: 'Não iniciado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
};

export type FontePlano = { nome: string; url: string };

export type EtapaPlanoPreparacao = {
  id: string;
  numero: number;
  titulo: string;
  objetivo: string;
  porQue: string;
  acoes: string[];
  evidencias: string[];
  orientacao: string;
  ferramenta: { rotulo: string; href: string };
  fonte: FontePlano;
};

const FONTES = {
  ec132: {
    nome: 'Emenda Constitucional 132/2023 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
  },
  lc214: {
    nome: 'Lei Complementar 214/2025 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  },
  lc227: {
    nome: 'Lei Complementar 227/2026 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
  },
  rfb: {
    nome: 'Receita Federal — Reforma Tributária do Consumo',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
  },
  cgibs: {
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
  },
  nfe: {
    nome: 'Portal Nacional da NF-e',
    url: 'https://www.nfe.fazenda.gov.br/',
  },
  nfse: {
    nome: 'Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br',
  },
  confaz: {
    nome: 'CONFAZ — Conselho Nacional de Política Fazendária',
    url: 'https://www.confaz.fazenda.gov.br/',
  },
} as const;

export const REVISAO_PLANO_PREPARACAO = '2026-12-16';

export const etapasPlanoPreparacao: EtapaPlanoPreparacao[] = [
  {
    id: 'governanca',
    numero: 1,
    titulo: 'Nomear responsável e patrocinador da transição',
    objetivo:
      'Definir quem patrocina a preparação na liderança e quem responde por cada frente na rotina.',
    porQue:
      'A transição afeta preço, caixa, cadastro, contratos e sistemas ao mesmo tempo. Sem donos e sem patrocínio, cada área resolve apenas o seu pedaço e as decisões chegam tarde.',
    acoes: [
      'Nomear um patrocinador na diretoria e um coordenador da transição.',
      'Listar responsáveis por cadastro, preço, caixa, contratos, ERP e documentos fiscais.',
      'Registrar em ata ou documento simples as decisões já tomadas e as que ainda dependem de validação.',
      'Definir uma rotina de acompanhamento com datas e entregas verificáveis.',
    ],
    evidencias: [
      'Matriz de responsáveis por frente, com nome da área e não de pessoa física se preferir.',
      'Ata inicial ou plano 30/60/90 aprovado.',
      'Lista de decisões pendentes de validação humana.',
    ],
    orientacao:
      'Comece pelo que já está ao alcance da empresa: quem decide, quem executa e como as dúvidas serão registradas. Não é necessário contratar ferramenta nova para esta etapa.',
    ferramenta: { rotulo: 'Diagnóstico Guiado de Exposição', href: '/ferramentas/diagnostico-guiado' },
    fonte: FONTES.rfb,
  },
  {
    id: 'escopo',
    numero: 2,
    titulo: 'Mapear operação, regime e itens de maior faturamento',
    objetivo:
      'Ter um retrato simples da empresa: regime tributário, produtos, serviços, clientes, fornecedores, estados de venda e canais.',
    porQue:
      'O efeito da Reforma não é igual para todos. Regime, UF, item, cliente e operação mudam a leitura de tributos e créditos; sem esse recorte, qualquer simulação vira média sem significado.',
    acoes: [
      'Confirmar o regime tributário atual (Simples Nacional, Lucro Presumido ou Lucro Real) e obrigações acessórias.',
      'Listar produtos e serviços que representam a maior parte do faturamento.',
      'Mapear canais de venda, estados de destino, vendas B2B e B2C e operações interestaduais.',
      'Identificar os principais fornecedores e o regime tributário informado por eles.',
    ],
    evidencias: [
      'Relação dos itens de maior faturamento com NCM ou código de serviço quando aplicável.',
      'Resumo de vendas por UF e canal.',
      'Lista de fornecedores críticos.',
    ],
    orientacao:
      'Priorize os itens que concentram faturamento e risco. Não é preciso mapear cem por cento da base para iniciar uma conversa qualificada.',
    ferramenta: { rotulo: 'Radar de Complexidade Operacional', href: '/ferramentas/radar-complexidade-operacional' },
    fonte: FONTES.rfb,
  },
  {
    id: 'classificacao',
    numero: 3,
    titulo: 'Revisar classificação fiscal de produtos e serviços',
    objetivo:
      'Conferir se NCM, CEST, CFOP, CST, cClassTrib e demais campos fazem sentido para o item real e para a operação.',
    porQue:
      'A classificação conecta o item à regra tributária, ao crédito e ao documento fiscal. Erros em cadastro podem se repetir em milhares de notas e contaminar apuração, preço e relatórios.',
    acoes: [
      'Separar itens com cadastro incompleto daqueles que exigem dúvida técnica de classificação.',
      'Confrontar descrição, ficha técnica e classificação atual, priorizando maior faturamento.',
      'Não corrigir classificação em massa por semelhança de descrição; registrar quem validou cada alteração.',
      'Testar a emissão de notas dos itens corrigidos em ambiente de homologação.',
    ],
    evidencias: [
      'Relatório de achados de cadastro com campos ausentes ou em formato inesperado.',
      'Registro de revisão técnica por item ou grupo.',
      'XMLs de teste emitidos após a correção.',
    ],
    orientacao:
      'A WLF não classifica NCM ou cClassTrib automaticamente nem por IA. A classificação correta depende de análise técnica e da legislação vigente; trate achados de formato como pergunta para revisão.',
    ferramenta: { rotulo: 'Checklist de Adequação de ERP e Cadastro', href: '/ferramentas/checklist-erp-cadastro' },
    fonte: FONTES.nfe,
  },
  {
    id: 'documentos',
    numero: 4,
    titulo: 'Organizar documentos fiscais e cadastros',
    objetivo:
      'Reunir XMLs, notas, declarações e cadastros necessários para conferir a operação sem depender de memória ou planilhas soltas.',
    porQue:
      'Quem não consegue localizar documento, versão e relatório não consegue demonstrar o que foi feito. A trilha de evidências reduz retrabalho e dá base para validar créditos e obrigações.',
    acoes: [
      'Reunir XMLs de NF-e e NFS-e de uma amostra representativa recente.',
      'Organizar cadastro de produtos, serviços, clientes e fornecedores.',
      'Guardar relatórios de apuração e conciliação contábil do período.',
      'Definir uma pasta ou repositório controlado com versão e responsável.',
    ],
    evidencias: [
      'Amostra de XMLs organizada por tipo e período.',
      'Cadastro de produtos e serviços exportado.',
      'Relatórios de apuração e conciliação disponíveis.',
    ],
    orientacao:
      'Você pode usar o analisador local da WLF para levantar achados estruturais nos arquivos. Ele lê no navegador, não envia nem altera o arquivo original.',
    ferramenta: { rotulo: 'Analisador Fiscal Local de XML e CSV', href: '/ferramentas/analisador-fiscal' },
    fonte: FONTES.nfse,
  },
  {
    id: 'erp',
    numero: 5,
    titulo: 'Validar ERP, emissor e integrações em homologação',
    objetivo:
      'Confirmar com o fornecedor de tecnologia o plano de atualização, os campos necessários e os testes antes da entrada em produção.',
    porQue:
      'Atualizar a versão do sistema não basta. Regras por operação, dados mestres e integrações precisam ser testados com casos reais da empresa para evitar erro em lote.',
    acoes: [
      'Inventariar ERP, emissores de NF-e, NFC-e e NFS-e, integrações e responsáveis.',
      'Solicitar ao fornecedor o plano de versão, campos novos e matriz de regras.',
      'Definir casos de teste representativos e critérios de aceite.',
      'Prever janela de reversão e monitoramento após a entrada em produção.',
    ],
    evidencias: [
      'Plano de atualização e cronograma do fornecedor.',
      'Roteiro de testes com resultados e responsáveis.',
      'Registro de parametrizações e versões implantadas.',
    ],
    orientacao:
      'Se o fornecedor ainda não tem plano fechado, registre a dúvida e a data de cobrança. Não trate a promessa comercial de “atualização resolve tudo” como teste concluído.',
    ferramenta: { rotulo: 'Checklist de Adequação de ERP e Cadastro', href: '/ferramentas/checklist-erp-cadastro' },
    fonte: FONTES.cgibs,
  },
  {
    id: 'preco-margem',
    numero: 6,
    titulo: 'Simular preço, margem e créditos',
    objetivo:
      'Entender como a carga e os créditos afetam a margem por linha e testar faixas de preço antes de alterar tabelas.',
    porQue:
      'O repasse ao cliente não é automático. Sem cenários com premissas explícitas, o reajuste vira chute e pode comprometer competitividade ou margem.',
    acoes: [
      'Selecionar os itens de maior faturamento e margem.',
      'Simular cenários com premissas informadas e registrar a data e os valores usados.',
      'Separar o efeito da carga do efeito do prazo de recebimento.',
      'Levar à diretoria uma faixa de cenários, não uma promessa de repasse.',
    ],
    evidencias: [
      'Simulações registradas com premissas e data.',
      'Tabela de preços atual e margem por linha.',
      'Lista de contratos com preço fixo que precisam de revisão.',
    ],
    orientacao:
      'Os simuladores da WLF são educativos: ajudam a comparar cenários, mas não calculam imposto devido nem garantem que o cliente aceitará o repasse.',
    ferramenta: { rotulo: 'Simulador Educativo CBS/IBS e Margem', href: '/ferramentas/simulador-cbs-ibs-margem' },
    fonte: FONTES.lc214,
  },
  {
    id: 'caixa',
    numero: 7,
    titulo: 'Projetar fluxo de caixa e capital de giro',
    objetivo:
      'Estimar como recebimentos, retenções e prazos afetam o caixa e qual reserva ou negociação pode ser necessária.',
    porQue:
      'O split payment pode reter tributos no momento do pagamento e alterar a disponibilidade do dinheiro. A retenção não é perda definitiva, mas exige planejamento de liquidez.',
    acoes: [
      'Levantar receita mensal, participação de vendas B2B e prazos médios de recebimento.',
      'Simular cenários de retenção e prazo com premissas claras.',
      'Avaliar negociação de prazos com clientes e necessidade de linha de crédito.',
      'Acompanhar a regulamentação antes de decisões de dívida ou investimento.',
    ],
    evidencias: [
      'Simulação de capital comprometido em recebíveis.',
      'Premissas de prazo e retenção documentadas.',
      'Plano de contingência de caixa.',
    ],
    orientacao:
      'Use valores aproximados e cenários. O objetivo é entender a ordem de grandeza e conversar com o banco ou sócios com premissas explícitas, não prever o futuro com precisão.',
    ferramenta: { rotulo: 'Calculadora de Impacto do Split Payment no Caixa', href: '/ferramentas/calculadora-split-payment' },
    fonte: FONTES.lc214,
  },
  {
    id: 'contratos',
    numero: 8,
    titulo: 'Revisar contratos e condições comerciais',
    objetivo:
      'Identificar contratos de maior valor e prazo que precisam de cláusula de revisão tributária, responsabilidade documental ou ajuste de condições.',
    porQue:
      'Contratos longos com preço fixo e cláusulas genéricas podem transferir para a empresa um risco que não foi negociado. A revisão antecipada evita decisão sob pressão.',
    acoes: [
      'Listar contratos de clientes e fornecedores com maior valor, prazo ou recorrência.',
      'Verificar cláusulas de reajuste, tributos, retenções e responsabilidade por documentos.',
      'Avaliar com o jurídico e o comercial propostas de revisão e prazos de validade.',
      'Registrar as decisões e as premissas usadas nas propostas.',
    ],
    evidencias: [
      'Inventário de contratos críticos.',
      'Contratos ou propostas marcados para revisão jurídica.',
      'Registro de negociação e cláusulas aprovadas.',
    ],
    orientacao:
      'A decisão comercial continua sendo da empresa. O que se evita é assinar ou renovar sem consciência do risco e sem cláusula mínima de revisão.',
    ferramenta: { rotulo: 'Checklist de Saúde Fiscal', href: '/ferramentas/checklist-saude-fiscal' },
    fonte: FONTES.lc214,
  },
  {
    id: 'conciliacao',
    numero: 9,
    titulo: 'Conciliar apuração, contabilidade e documentos',
    objetivo:
      'Criar rotina para comparar documento fiscal, escrituração, apuração e contabilidade, explicando diferenças por nota e não apenas por total.',
    porQue:
      'Durante a transição, tributos antigos e novos convivem. Sem conciliação, divergências de cadastro ou classificação viram saldo sem lastro, retrabalho e decisão gerencial distorcida.',
    acoes: [
      'Definir uma rotina mensal de conciliação entre emissão, apuração e contabilidade.',
      'Rastrear diferenças até a nota e o cadastro de origem.',
      'Registrar ajustes com responsável, data e evidência.',
      'Acompanhar indicadores simples de rejeição, divergência e prazo de fechamento.',
    ],
    evidencias: [
      'Relatório de conciliação do período.',
      'Lista de divergências com causa e providência.',
      'Trilha de ajustes e responsáveis.',
    ],
    orientacao:
      'Na transição, o ano de teste serve para validar cadastro, emissão, relatórios e rotina de conferência. Use esse período para aprender e corrigir antes de 2027.',
    ferramenta: { rotulo: 'Checklist de Prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027' },
    fonte: FONTES.rfb,
  },
  {
    id: 'revisao-continua',
    numero: 10,
    titulo: 'Definir rotina de revisão regulatória e plano de resposta',
    objetivo:
      'Manter as decisões atualizadas, acompanhar regulamentação oficial e revisar o plano periodicamente com base em evidências.',
    porQue:
      'A regulamentação da Reforma está em evolução. Decisões tomadas hoje podem precisar de ajuste quando novos atos e orientações forem publicados; a rotina evita surpresa e retrabalho.',
    acoes: [
      'Definir quem acompanha fontes oficiais e o Radar Tributário da WLF.',
      'Separar fato publicado, regulamentação em evolução e hipótese de trabalho.',
      'Revisar o plano de preparação em periodicidade definida e registrar o que mudou.',
      'Levar dúvidas que exigem validação humana para conversa técnica documentada.',
    ],
    evidencias: [
      'Rotina de acompanhamento com responsável e frequência.',
      'Registro de revisões do plano com data.',
      'Lista de pontos validados e pendências em aberto.',
    ],
    orientacao:
      'A WLF mantém a Central de Inteligência Fiscal, o Radar Tributário e o plano de preparação. Conteúdo educativo não substitui apuração oficial nem análise individualizada; confirme sempre a redação vigente.',
    ferramenta: { rotulo: 'Central de Inteligência Fiscal', href: '/central-inteligencia-fiscal' },
    fonte: FONTES.cgibs,
  },
];

export const CHAVE_PLANO_PREPARACAO = 'wlf-plano-preparacao-v1';
export const VERSAO_PLANO_PREPARACAO = 1;

export type EstadoPlanoPreparacao = Record<string, StatusEtapaPlano>;

export type PlanoPreparacaoSalvo = {
  versao: 1;
  status: EstadoPlanoPreparacao;
  atualizadoEm: string;
};

export type ResumoPlanoPreparacao = {
  total: number;
  concluidas: number;
  emAndamento: number;
  naoIniciadas: number;
  percentual: number;
  statusGeral: StatusEtapaPlano;
  pendentes: EtapaPlanoPreparacao[];
  proximaEtapa: EtapaPlanoPreparacao | null;
};

function statusValido(valor: unknown): valor is StatusEtapaPlano {
  return typeof valor === 'string' && (STATUS_ETAPA_PLANO as readonly string[]).includes(valor);
}

export function estadoPadraoPlano(): EstadoPlanoPreparacao {
  return Object.fromEntries(
    etapasPlanoPreparacao.map((etapa) => [etapa.id, 'nao_iniciado' as const]),
  );
}

export function normalizarEstadoPlano(entrada: unknown): EstadoPlanoPreparacao {
  const padrao = estadoPadraoPlano();
  if (!entrada || typeof entrada !== 'object') return padrao;
  const bruto = entrada as Record<string, unknown>;
  for (const etapa of etapasPlanoPreparacao) {
    const valor = bruto[etapa.id];
    if (statusValido(valor)) padrao[etapa.id] = valor;
  }
  return padrao;
}

export function serializarPlanoPreparacao(
  status: unknown,
  atualizadoEm: string = new Date().toISOString(),
): string {
  if (Number.isNaN(Date.parse(atualizadoEm))) {
    throw new Error('Data de atualização inválida.');
  }
  const salvo: PlanoPreparacaoSalvo = {
    versao: VERSAO_PLANO_PREPARACAO,
    status: normalizarEstadoPlano(status),
    atualizadoEm,
  };
  return JSON.stringify(salvo);
}

export function parsearPlanoPreparacaoSalvo(
  texto: string | null | undefined,
): PlanoPreparacaoSalvo | null {
  if (!texto) return null;
  try {
    const dados = JSON.parse(texto) as Partial<PlanoPreparacaoSalvo> & { status?: unknown };
    if (!dados || typeof dados !== 'object') return null;
    if (dados.versao !== VERSAO_PLANO_PREPARACAO) return null;
    if (typeof dados.atualizadoEm !== 'string' || Number.isNaN(Date.parse(dados.atualizadoEm))) {
      return null;
    }
    if (!dados.status || typeof dados.status !== 'object') return null;
    return {
      versao: 1,
      status: normalizarEstadoPlano(dados.status),
      atualizadoEm: dados.atualizadoEm,
    };
  } catch {
    return null;
  }
}

export function resumirPlanoPreparacao(status?: unknown): ResumoPlanoPreparacao {
  const normalizado = normalizarEstadoPlano(status);
  const total = etapasPlanoPreparacao.length;
  const concluidas = etapasPlanoPreparacao.filter(
    (etapa) => normalizado[etapa.id] === 'concluido',
  ).length;
  const emAndamento = etapasPlanoPreparacao.filter(
    (etapa) => normalizado[etapa.id] === 'em_andamento',
  ).length;
  const naoIniciadas = total - concluidas - emAndamento;
  const pendentes = etapasPlanoPreparacao.filter(
    (etapa) => normalizado[etapa.id] !== 'concluido',
  );
  const statusGeral: StatusEtapaPlano =
    concluidas === total ? 'concluido' : concluidas > 0 || emAndamento > 0 ? 'em_andamento' : 'nao_iniciado';

  return {
    total,
    concluidas,
    emAndamento,
    naoIniciadas,
    percentual: total > 0 ? Math.round((concluidas / total) * 100) : 0,
    statusGeral,
    pendentes,
    proximaEtapa: pendentes[0] ?? null,
  };
}

export function montarMensagemPlano(resumo: ResumoPlanoPreparacao): string {
  const proxima = resumo.proximaEtapa
    ? ` Próxima etapa pendente: ${resumo.proximaEtapa.titulo}.`
    : ' Todas as etapas foram marcadas como concluídas.';
  return (
    `Olá! Usei o Meu Plano de Preparação para a Reforma Tributária da WLF. ` +
    `Concluí ${resumo.concluidas} de ${resumo.total} etapas (${resumo.percentual}%).` +
    proxima +
    ' Gostaria de conversar sobre os próximos passos.'
  );
}
