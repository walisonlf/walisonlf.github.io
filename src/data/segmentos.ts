/**
 * WLF — Páginas de segmento.
 *
 * Dores, impactos, ferramenta indicada e plano recomendado para cada tipo
 * de empresa. Conteúdo educativo, sem números de clientes nem promessas de
 * resultado.
 */

export type PontoAtencaoSegmento = {
  tema: string;
  texto: string;
};

export type Segmento = {
  id: string;
  nome: string;
  descricao: string;
  dores: string[];
  impactos: string[];
  /** Dez frentes de conferência, sempre com ressalva de que a tributação varia por contribuinte. */
  pontosAtencao: PontoAtencaoSegmento[];
  ferramenta: { rotulo: string; href: string };
  plano: { rotulo: string; href: string };
  faq: { pergunta: string; resposta: string }[];
};

export const segmentos: Segmento[] = [
  {
    id: 'industria',
    nome: 'Indústria',
    descricao:
      'Empresas de transformação com cadeia de insumos, produtos próprios e operações interestaduais.',
    dores: [
      'ICMS-ST e DIFAL sobre insumos e produtos acabados.',
      'Classificação de milhares de itens (NCM, CEST, CFOP, cClassTrib).',
      'Apuração de créditos de PIS/COFINS no Lucro Real.',
      'Integração entre ERP, chão de fábrica e obrigações acessórias.',
    ],
    impactos: [
      'IBS e CBS mudam a forma de apurar créditos na cadeia produtiva.',
      'O Split Payment pode reter parte do pagamento até a restituição.',
      'Contratos de fornecimento podem precisar de cláusula de revisão tributária.',
    ],
    pontosAtencao: [
      {
        tema: 'CBS e IBS',
        texto:
          'A não cumulatividade de IBS e CBS muda a leitura de créditos sobre insumos, energia e serviços tomados. Confira a cadeia e a documentação antes de projetar custo.',
      },
      {
        tema: 'ICMS e ICMS-ST',
        texto:
          'ICMS-ST e benefícios estaduais continuam relevantes durante a transição. Regras por UF, NCM e tipo de operação precisam estar refletidas no cadastro e no ERP.',
      },
      {
        tema: 'DIFAL',
        texto:
          'Vendas para consumidor final de outro estado podem envolver DIFAL conforme a regra vigente. O cálculo depende da operação, do destino e da classificação do item.',
      },
      {
        tema: 'Créditos tributários',
        texto:
          'Créditos de PIS/Cofins e de IBS/CBS exigem documento, classificação e regra aplicável. Não trate saldo contábil como crédito automaticamente aproveitável.',
      },
      {
        tema: 'NCM e classificação tributária',
        texto:
          'NCM genérico ou cClassTrib copiado de outro item contamina nota, crédito e preço. Priorize os itens de maior faturamento para revisão técnica.',
      },
      {
        tema: 'Documentos fiscais',
        texto:
          'NF-e, SPED e EFD precisam refletir os novos campos e destaques. Valide XML e concilie a apuração antes de fechar o período.',
      },
      {
        tema: 'Precificação',
        texto:
          'Margem industrial depende de custo de insumo, crédito e preço de venda. Simule cenários por linha e canal, sem repasse automático.',
      },
      {
        tema: 'Contratos',
        texto:
          'Contratos de fornecimento longo podem precisar de cláusula de revisão tributária e definição sobre documentos e classificação.',
      },
      {
        tema: 'Fluxo de caixa',
        texto:
          'Compras de insumos, folha e tributos afetam o capital de giro. O split payment pode mudar o momento de disponibilidade do caixa.',
      },
      {
        tema: 'Parametrização de ERP',
        texto:
          'A parametrização do ERP precisa cobrir exceções por produto, UF, cliente e tipo de operação. Teste em homologação antes de publicar regras.',
      },
    ],
    ferramenta: { rotulo: 'Simulador CBS/IBS e Margem', href: '/ferramentas/simulador-cbs-ibs-margem' },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
    faq: [
      {
        pergunta: 'A WLF atende indústrias de qualquer porte?',
        resposta:
          'O diagnóstico é mais relevante para empresas com operação interestadual e volume de cadastros que justifique a análise detalhada. Na dúvida, converse com a WLF antes de contratar.',
      },
      {
        pergunta: 'O plano inclui correção no ERP da fábrica?',
        resposta:
          'Não. A WLF identifica, orienta, prioriza e valida. A execução nos sistemas fica com a empresa, o contador ou o fornecedor do ERP. Na Correção Assistida, há orientação e até duas rodadas de validação.',
      },
    ],
  },
  {
    id: 'comercio',
    nome: 'Comércio e Varejo',
    descricao:
      'Lojas, atacadistas, distribuidoras e e-commerces com grande volume de produtos e alta rotatividade de notas fiscais.',
    dores: [
      'Alto volume de NF-e e SPED para conferir.',
      'Cadastro de produtos com centenas ou milhares de itens.',
      'Margem apertada e sensibilidade ao preço final.',
      'Créditos de ICMS e PIS/COFINS espalhados por muitos fornecedores.',
    ],
    impactos: [
      'A transição de 2026 a 2033 convive com tributos antigos e novos ao mesmo tempo.',
      'O preço ao consumidor precisa refletir a nova apuração de IBS e CBS.',
      'O cadastro de produtos precisa de classificação tributária atualizada.',
    ],
    pontosAtencao: [
      {
        tema: 'CBS e IBS',
        texto:
          'A substituição de PIS/Cofins pela CBS e de ICMS/ISS pelo IBS altera a carga e os créditos ao longo da cadeia. O efeito varia por produto, regime e cliente.',
      },
      {
        tema: 'ICMS e ICMS-ST',
        texto:
          'ICMS-ST ainda exige controle de MVA, pauta e regras estaduais na transição. Divergência de cadastro pode se repetir em milhares de notas.',
      },
      {
        tema: 'DIFAL',
        texto:
          'Vendas a consumidor final de outro estado podem envolver DIFAL. Confira a regra por UF e o tratamento dado pelo sistema.',
      },
      {
        tema: 'Créditos tributários',
        texto:
          'Créditos de compras e de despesas precisam de documento e classificação. O volume de fornecedores exige conciliação por amostra e rotina.',
      },
      {
        tema: 'NCM e classificação tributária',
        texto:
          'NCM, CEST, CFOP e cClassTrib devem refletir o produto real. Cadastro em massa por cópia é uma das principais fontes de erro.',
      },
      {
        tema: 'Documentos fiscais',
        texto:
          'NF-e, NFC-e e SPED precisam de validação e conciliação. Rejeições e campos ausentes afetam apuração e atendimento.',
      },
      {
        tema: 'Precificação',
        texto:
          'Margem apertada e preço ao consumidor tornam a simulação de cenários essencial. Não confunda aumento de tributo com repasse garantido.',
      },
      {
        tema: 'Contratos',
        texto:
          'Contratos com fornecedores e clientes podem ter cláusulas genéricas de preço e reajuste que precisam ser revistas.',
      },
      {
        tema: 'Fluxo de caixa',
        texto:
          'Alto volume de recebíveis e prazos de cartão influenciam o efeito do split payment no capital de giro.',
      },
      {
        tema: 'Parametrização de ERP',
        texto:
          'O ERP precisa aplicar regras diferentes por produto, canal e UF. Teste emissão e relatórios antes da virada.',
      },
    ],
    ferramenta: { rotulo: 'Calculadora Split Payment no Caixa', href: '/ferramentas/calculadora-split-payment' },
    plano: { rotulo: 'Diagnóstico Essencial', href: '/servicos-e-planos' },
    faq: [
      {
        pergunta: 'Preciso ter todos os documentos em mãos para começar?',
        resposta:
          'Não para o Diagnóstico Essencial, que trabalha com uma amostra. Para o Completo, é necessária a leitura de um mês de NF-e e SPED Fiscal.',
      },
    ],
  },
  {
    id: 'servicos',
    nome: 'Serviços',
    descricao:
      'Prestadores de serviços, escritórios e empresas de tecnologia com foco em obrigações acessórias e retenções.',
    dores: [
      'Tomadores reterem tributos na fonte (IRRF, CSLL, COFINS, PIS).',
      'Obrigações acessórias (DCTF, EFD Contribuições) com prazos apertados.',
      'Pouca margem para erros de classificação de serviço.',
      'Contratos de prestação de serviço de longa duração.',
    ],
    impactos: [
      'O Imposto Seletivo (IS) pode incidir sobre serviços específicos.',
      'A não cumulatividade de CBS e IBS muda a apuração de créditos em serviços.',
      'A governança fiscal define quem responde por cada retenção e apuração.',
    ],
    pontosAtencao: [
      {
        tema: 'CBS e IBS',
        texto:
          'A CBS substitui PIS/Cofins e o IBS passa a conviver com o ISS na transição. Serviços podem ter tratamento específico e créditos diferentes.',
      },
      {
        tema: 'ICMS e ICMS-ST',
        texto:
          'ICMS e ICMS-ST geralmente não são o centro da operação de serviços, mas podem aparecer em insumos, materiais e serviços vinculados.',
      },
      {
        tema: 'DIFAL',
        texto:
          'DIFAL é mais associado a mercadorias; ainda assim, operações mistas exigem conferir a natureza e a regra aplicável.',
      },
      {
        tema: 'Créditos tributários',
        texto:
          'Créditos sobre insumos e serviços tomados dependem de documentação e regra. Não presuma que toda despesa gera crédito.',
      },
      {
        tema: 'NCM e classificação tributária',
        texto:
          'Serviços não têm NCM, mas podem ter classificação própria e campos de IBS/CBS. Revise o cadastro de serviços e a emissão da NFS-e.',
      },
      {
        tema: 'Documentos fiscais',
        texto:
          'NFS-e, NF-e e obrigações acessórias podem exigir novos campos e prazos. Confira o escalonamento aplicável ao seu serviço.',
      },
      {
        tema: 'Precificação',
        texto:
          'Preço de serviço costuma ser negociado por projeto ou contrato. Simule margem e revise a política de descontos.',
      },
      {
        tema: 'Contratos',
        texto:
          'Contratos de prestação continuada e de longa duração devem prever revisão tributária e responsabilidade por retenções.',
      },
      {
        tema: 'Fluxo de caixa',
        texto:
          'Retenções na fonte e prazos de recebimento afetam o caixa. O split payment pode adicionar uma camada de conferência.',
      },
      {
        tema: 'Parametrização de ERP',
        texto:
          'O ERP e o emissor de NFS-e precisam refletir os campos e regras do serviço. Teste antes da obrigatoriedade.',
      },
    ],
    ferramenta: { rotulo: 'Radar de Complexidade Operacional', href: '/ferramentas/radar-complexidade-operacional' },
    plano: { rotulo: 'Diagnóstico Essencial', href: '/servicos-e-planos' },
    faq: [
      {
        pergunta: 'O Imposto Seletivo afeta todos os serviços?',
        resposta:
          'Não. O IS tem alvo restrito e a lista de produtos/serviços sujeitos ainda está em regulamentação. O Radar Tributário acompanha essas mudanças.',
      },
    ],
  },
];