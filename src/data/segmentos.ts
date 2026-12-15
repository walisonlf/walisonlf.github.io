/**
 * WLF — Páginas de segmento.
 *
 * Dores, impactos, ferramenta indicada e plano recomendado para cada tipo
 * de empresa. Conteúdo educativo, sem números de clientes nem promessas de
 * resultado.
 */

export type Segmento = {
  id: string;
  nome: string;
  descricao: string;
  dores: string[];
  impactos: string[];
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