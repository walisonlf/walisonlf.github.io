/**
 * WLF — Casos práticos demonstrativos.
 *
 * Todos os cenários são FICTÍCIOS, criados apenas para ilustrar método de
 * análise. Não representam clientes, resultados, economia tributária ou
 * orientação para caso concreto. Valores e prioridades são ilustrativos.
 *
 * Revisão editorial: 16/12/2026.
 */

export type FonteCaso = { nome: string; url: string };

export type CasoPratico = {
  slug: string;
  titulo: string;
  /** Título curto para SEO (até 65 caracteres com o sufixo da página). */
  tituloSeo: string;
  tema: string;
  segmento: string;
  resumo: string;
  cenario: string;
  problema: string;
  evidenciaNecessaria: string[];
  analise: string[];
  impactoPotencial: string;
  prioridade: 'Alta' | 'Média' | 'Baixa';
  prioridadeNota: string;
  recomendacao: string[];
  proximaAcao: string;
  ferramenta: { rotulo: string; href: string };
  ferramentasExtra?: { rotulo: string; href: string }[];
  fontes: FonteCaso[];
  revisao: string;
};

export const avisoCasosPraticos =
  'Caso demonstrativo fictício. Cenário, empresa, números e prioridades foram criados para explicar um método de análise. Não há cliente real, dado confidencial, resultado financeiro ou economia tributária comprovada. Não constitui parecer nem orientação para caso concreto.';

const FONTES = {
  rfb: {
    nome: 'Receita Federal — Reforma Tributária do Consumo',
    url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
  },
  lc214: {
    nome: 'Lei Complementar 214/2025 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  },
  cgibs: {
    nome: 'Comitê Gestor do IBS (CGIBS)',
    url: 'https://www.cgibs.gov.br/',
  },
  confaz: {
    nome: 'CONFAZ — Conselho Nacional de Política Fazendária',
    url: 'https://www.confaz.fazenda.gov.br/',
  },
  nfe: {
    nome: 'Portal Nacional da NF-e',
    url: 'https://www.nfe.fazenda.gov.br/',
  },
  nfse: {
    nome: 'Portal Nacional da NFS-e',
    url: 'https://www.gov.br/nfse/pt-br',
  },
  planalto132: {
    nome: 'Emenda Constitucional 132/2023 — Planalto',
    url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
  },
} as const;

const REVISAO = '2026-12-16';

export const casosPraticos: CasoPratico[] = [
  {
    slug: 'revisao-icms-st',
    titulo: 'Revisão de ICMS-ST em operações interestaduais',
    tituloSeo: 'Revisão de ICMS-ST: caso demonstrativo',
    tema: 'ICMS-ST',
    segmento: 'Comércio e distribuição',
    resumo:
      'Distribuidora fictícia identifica indícios de substituição tributária calculada com regra divergente da legislação aplicável à operação interestadual.',
    cenario:
      'Distribuidora fictícia do segmento de autopeças vende para revendedores em outro estado e também para consumidor final. O ERP aplica uma regra única de substituição tributária para todas as saídas, copiada de uma parametrização antiga. A equipe fiscal percebe diferença entre o valor destacado nas notas de uma amostra e o que esperava ao conferir a legislação estadual.',
    problema:
      'A regra de ICMS-ST depende da legislação do estado de destino, do tipo de operação, do produto e do destinatário. Uma parametrização única pode gerar retenção a maior ou a menor, afetar o preço ao cliente e criar divergência entre a nota, o SPED e a contabilidade. Sem revisar a origem, o erro se repete em lote.',
    evidenciaNecessaria: [
      'Amostra de XMLs de saída e de entradas com ST, com identificação de UF de origem e destino.',
      'Cadastro de produtos com NCM, CEST, origem e regras de ST por UF.',
      'Parametrização do ERP e histórico de alterações das regras.',
      'Conferência com a legislação estadual vigente e atos do CONFAZ aplicáveis.',
      'Relatórios de apuração e de estoque de mercadorias sujeitas a ST.',
    ],
    analise: [
      'O primeiro passo é separar os achados por causa: regra desatualizada, cadastro divergente, destinatário classificado de forma errada ou falha de cálculo. Misturar tudo em uma única planilha impede priorizar.',
      'A seguir, confronta-se uma amostra com a norma vigente e com o documento emitido. Quando houver dúvida sobre a interpretação estadual, o ponto deve ir para validação humana antes de qualquer ajuste em lote.',
      'Só depois se avalia o efeito financeiro: valores destacados, possível recuperação ou complemento e impacto no preço praticado. O resultado depende do caso real e não pode ser estimado por um exemplo.',
    ],
    impactoPotencial:
      'Dependendo do caso, a divergência pode representar valor recolhido a maior, diferença a recolher, retrabalho em notas e risco de questionamento. O exemplo não quantifica impacto nem afirma direito a restituição.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pela recorrência em lote e pelo efeito em preço e caixa.',
    recomendacao: [
      'Congelar alterações massivas de regra até concluir a amostragem.',
      'Revisar o cadastro dos itens com maior volume e das UFs de destino mais relevantes.',
      'Classificar os achados entre erro de cadastro, regra e interpretação que exige validação.',
      'Corrigir primeiro a origem do dado e registrar testes antes de reprocessar.',
      'Documentar a fundamentação e a decisão com data e responsável.',
    ],
    proximaAcao:
      'Selecionar uma amostra de 20 notas de saída interestadual com ST e confrontar regra do ERP, cadastro e legislação aplicável, registrando cada divergência com evidência.',
    ferramenta: {
      rotulo: 'Checklist de Saúde Fiscal',
      href: '/ferramentas/checklist-saude-fiscal',
    },
    ferramentasExtra: [
      { rotulo: 'Radar de Complexidade Operacional', href: '/ferramentas/radar-complexidade-operacional' },
    ],
    fontes: [FONTES.confaz, FONTES.nfe, FONTES.rfb],
    revisao: REVISAO,
  },
  {
    slug: 'difal-operacoes-interestaduais',
    titulo: 'DIFAL em vendas para consumidor final de outro estado',
    tituloSeo: 'DIFAL interestadual: caso demonstrativo',
    tema: 'DIFAL',
    segmento: 'Comércio eletrônico e varejo',
    resumo:
      'E-commerce fictício vende para consumidores de várias UFs e encontra diferença entre o DIFAL calculado pelo sistema e a regra estadual de destino.',
    cenario:
      'Loja virtual fictícia de vestuário comercializa para todo o Brasil. O sistema calcula DIFAL para algumas UF e não para outras, usa uma base de cálculo única e não registra a regra aplicada por venda. Durante a transição, a empresa também precisa acompanhar a convivência entre ICMS e IBS.',
    problema:
      'Operações interestaduais para consumidor final envolvem regras estaduais distintas, base de cálculo, alíquotas e obrigações acessórias. Quando o sistema não guarda a regra aplicada e não valida a UF de destino, a empresa descobre a divergência apenas na apuração ou em questionamento do cliente.',
    evidenciaNecessaria: [
      'XMLs de venda com UF de destino, NCM, base de cálculo e destaque de DIFAL.',
      'Tabela de regras por UF e vigência usada pelo ERP.',
      'Relatório de vendas por estado e por canal.',
      'Conferência da legislação estadual e das orientações oficiais aplicáveis.',
      'Registro das configurações e versões do sistema.',
    ],
    analise: [
      'Mapear por UF o volume de vendas e verificar se existe regra cadastrada, qual versão está ativa e como o cálculo foi testado.',
      'Confrontar uma amostra de notas de cada UF relevante com a regra oficial vigente, separando falha de sistema de dúvida interpretativa.',
      'Avaliar se a transição para IBS e CBS altera prioridades de correção e se os contratos ou promessas de preço ao consumidor precisam de revisão.',
    ],
    impactoPotencial:
      'Pode haver diferença de tributo, devolução ou ajuste em lote, além de retrabalho em atendimento ao cliente. O exemplo não afirma valores nem conclusão sobre obrigação específica.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pelo volume de vendas e pela exposição em várias UFs.',
    recomendacao: [
      'Criar matriz de regras por UF com vigência e responsável pela atualização.',
      'Testar o cálculo em homologação com notas representativas antes de alterar produção.',
      'Corrigir primeiro as UFs de maior volume e documentar cada decisão.',
      'Acompanhar mudanças da transição e revisar a matriz periodicamente.',
    ],
    proximaAcao:
      'Extrair as vendas para consumidor final por UF dos últimos 30 dias e confrontar uma amostra de cinco notas por estado com a regra oficial vigente.',
    ferramenta: {
      rotulo: 'Radar de Complexidade Operacional',
      href: '/ferramentas/radar-complexidade-operacional',
    },
    ferramentasExtra: [
      { rotulo: 'Checklist de Prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027' },
    ],
    fontes: [FONTES.confaz, FONTES.rfb, FONTES.lc214],
    revisao: REVISAO,
  },
  {
    slug: 'creditos-tributarios',
    titulo: 'Créditos tributários sem conciliação entre compras e apuração',
    tituloSeo: 'Créditos tributários: caso demonstrativo',
    tema: 'Créditos tributários',
    segmento: 'Indústria e comércio no Lucro Real',
    resumo:
      'Empresa fictícia no Lucro Real não concilia os créditos de compras com o que foi escriturado e não sabe quais notas sustentam o saldo.',
    cenario:
      'Indústria fictícia no Lucro Real recebe insumos de dezenas de fornecedores com regimes diferentes. A equipe fiscal controla créditos em uma planilha paralela, enquanto o ERP calcula a apuração com regras próprias. Em uma conferência trimestral, os totais não fecham.',
    problema:
      'Crédito tributário exige documento válido, classificação coerente, regra aplicável e registro contábil. Quando a compra não é conciliada com a apuração, a empresa pode deixar de aproveitar crédito legítimo ou registrar crédito sem lastro suficiente. Na transição para IBS e CBS, a lógica de crédito fica ainda mais dependente da cadeia de documentos.',
    evidenciaNecessaria: [
      'XMLs de compras e relatório de escrituração.',
      'Contas contábeis de tributos a recuperar e razão de fornecedores.',
      'Cadastro de fornecedores com regime tributário e situação cadastral.',
      'Classificação dos itens e regras de crédito configuradas no ERP.',
      'Memória de cálculo da apuração e conciliação contábil.',
    ],
    analise: [
      'Conciliar os três lados: documento fiscal, escrituração e contabilidade. A diferença precisa ser explicada por nota, não apenas por total.',
      'Separar hipóteses de crédito: compra com direito, sem direito, com dúvida documental e ainda não classificada. Cada grupo exige tratamento diferente.',
      'Validar a regra de crédito com o responsável técnico antes de qualquer ajuste, porque o aproveitamento depende do regime, do item e da operação.',
    ],
    impactoPotencial:
      'Diferença entre saldo contábil e fiscal pode gerar perda de crédito, glosa, retrabalho ou correção de apuração. O caso não estima valores nem promete recuperação.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pelo risco de saldo sem lastro e pela dependência de documentos.',
    recomendacao: [
      'Suspender lançamentos manuais de crédito até concluir a conciliação.',
      'Rastrear amostra de diferenças até a nota e o cadastro de origem.',
      'Criar rotina mensal de conciliação documento x escrituração x contabilidade.',
      'Definir quem valida a classificação e quem aprova ajustes.',
    ],
    proximaAcao:
      'Conciliar uma competência completa e listar as maiores diferenças por fornecedor e por nota, com a evidência que falta para decidir.',
    ferramenta: {
      rotulo: 'Checklist de Saúde Fiscal',
      href: '/ferramentas/checklist-saude-fiscal',
    },
    ferramentasExtra: [
      { rotulo: 'Calculadora de Impacto do Split Payment no Caixa', href: '/ferramentas/calculadora-split-payment' },
    ],
    fontes: [FONTES.rfb, FONTES.lc214, FONTES.cgibs],
    revisao: REVISAO,
  },
  {
    slug: 'classificacao-fiscal-ncm-cclasstrib',
    titulo: 'NCM genérico e cClassTrib divergente no cadastro de produtos',
    tituloSeo: 'NCM e cClassTrib: caso demonstrativo',
    tema: 'NCM e classificação tributária',
    segmento: 'Indústria',
    resumo:
      'Indústria fictícia usa NCM genérico e cClassTrib copiado de outro item, comprometendo emissão, crédito e leitura de carga tributária.',
    cenario:
      'Indústria fictícia de embalagens tem cerca de 800 itens ativos. Cerca de um quarto foi cadastrado por cópia de itens semelhantes. Em uma amostra, a equipe encontra NCM incompleto e cClassTrib preenchido com código de outro produto.',
    problema:
      'NCM e cClassTrib conectam o item à classificação tributária e podem alterar imposto, crédito e documento fiscal. A classificação errada pode se propagar para notas, apuração, preço e declarações. Um sistema não deve “adivinhar” classificação sem base oficial versionada e validação técnica.',
    evidenciaNecessaria: [
      'Lista de produtos ativos com descrição, NCM, CEST, cClassTrib, CST e regras.',
      'Ficha técnica ou catálogo do produto para conferência.',
      'Notas emitidas de uma amostra e relatório de apuração.',
      'Tabelas oficiais vigentes e orientações de classificação.',
      'Histórico de alterações de cadastro e responsável.',
    ],
    analise: [
      'Priorizar itens por faturamento e por volume de notas, não por ordem alfabética.',
      'Confrontar descrição, ficha técnica e classificação atual; separar itens com dúvida técnica daqueles apenas sem preenchimento.',
      'Corrigir o cadastro mestre e testar a emissão em homologação. A ferramenta de análise local pode apontar campos ausentes ou fora do formato, mas não substitui a classificação técnica.',
    ],
    impactoPotencial:
      'Pode haver rejeição de documentos, carga tributária diferente da esperada, crédito indevido e necessidade de retificação. O caso não define qual é a classificação correta de qualquer produto.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pela contaminação de documentos, créditos e preço.',
    recomendacao: [
      'Não corrigir classificação em massa por semelhança de descrição.',
      'Separar itens críticos e revisar um a um com fonte oficial e responsável técnico.',
      'Centralizar a alteração de cadastro e manter trilha de auditoria.',
      'Testar notas de itens corrigidos antes de colocar em produção.',
    ],
    proximaAcao:
      'Cruzar a base de produtos com as regras de formato e presença de NCM/cClassTrib, priorizar os 20 itens de maior faturamento e abrir revisão técnica documentada.',
    ferramenta: {
      rotulo: 'Checklist de Adequação de ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    ferramentasExtra: [
      { rotulo: 'Ferramenta de Prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027' },
    ],
    fontes: [FONTES.rfb, FONTES.cgibs, FONTES.nfe],
    revisao: REVISAO,
  },
  {
    slug: 'transicao-cbs-ibs',
    titulo: 'Ano de teste: destaque de CBS e IBS sem conciliação com PIS/Cofins',
    tituloSeo: 'Transição CBS e IBS: caso demonstrativo',
    tema: 'CBS e IBS',
    segmento: 'Serviços e comércio',
    resumo:
      'Empresa fictícia adapta o emissor para os destaques informativos de 2026, mas não concilia os valores de teste com a apuração de PIS/Cofins.',
    cenario:
      'Empresa fictícia de serviços e comércio atua nos regimes regulares e emite NF-e e NFS-e. Para cumprir o ano de teste, atualiza o emissor e passa a destacar CBS e IBS nos documentos. Meses depois, a controladoria percebe que os valores destacados não aparecem de forma consistente nos relatórios gerenciais e na apuração.',
    problema:
      'Em 2026, os destaques de CBS e IBS são informativos, mas a convivência com PIS e Cofins exige leitura correta dos documentos e conciliação. Se o destaque não é conferido e explicado, a empresa pode interpretar valor informativo como custo adicional, deixar de testar o fluxo ou chegar a 2027 sem processo validado.',
    evidenciaNecessaria: [
      'XMLs de NF-e e NFS-e com os campos de destaque informativo.',
      'Configuração do emissor e do ERP, com versão e data da alteração.',
      'Relatórios de apuração de PIS/Cofins e conciliação contábil.',
      'Notas técnicas e orientações oficiais aplicáveis ao período.',
      'Fluxo de treinamento e dúvidas registradas pela equipe.',
    ],
    analise: [
      'Verificar se os campos de destaque estão preenchidos conforme o leiaute e se os relatórios leem esses campos corretamente.',
      'Conciliar uma amostra de notas com a apuração, explicando por que o destaque é informativo no ano de teste e como isso muda em 2027.',
      'Usar o período de teste para validar cadastro, emissão, relatórios e rotina de conferência, sem antecipar cobrança nem criar obrigação inexistente.',
    ],
    impactoPotencial:
      'Falhas de configuração ou de leitura podem gerar relatórios gerenciais distorcidos, dificuldade na virada de 2027 e retrabalho em sistemas. Não há, no exemplo, cálculo de economia ou de carga efetiva.',
    prioridade: 'Média',
    prioridadeNota: 'Prioridade ilustrativa de preparação; o destaque de 2026 é informativo e serve de teste.',
    recomendacao: [
      'Documentar como os destaques informativos aparecem no emissor e no ERP.',
      'Conciliar amostra de notas com a apuração e registrar as dúvidas.',
      'Simular o fluxo de 2027 em ambiente controlado, com premissas claras.',
      'Treinar as áreas comercial, fiscal e financeira para interpretar o destaque corretamente.',
    ],
    proximaAcao:
      'Selecionar uma amostra de notas de 2026 com destaque de CBS e IBS e conferir se os campos e relatórios estão preenchidos e conciliados.',
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027',
    },
    ferramentasExtra: [
      { rotulo: 'Simulador Educativo CBS/IBS e Margem', href: '/ferramentas/simulador-cbs-ibs-margem' },
    ],
    fontes: [FONTES.rfb, FONTES.lc214, FONTES.nfe, FONTES.nfse],
    revisao: REVISAO,
  },
  {
    slug: 'precificacao-e-margem',
    titulo: 'Formação de preço com margem apertada em cenário de transição',
    tituloSeo: 'Precificação e margem: caso demonstrativo',
    tema: 'Precificação',
    segmento: 'Comércio e serviços',
    resumo:
      'Empresa fictícia precisa revisar a tabela de preços sem saber qual parcela da carga consegue repassar ao cliente.',
    cenario:
      'Comércio fictício de produtos de consumo tem margem líquida apertada e parte relevante das vendas para outras empresas. A diretoria pede ao comercial que “ajuste os preços para a Reforma”, sem definir premissas, público ou cenário.',
    problema:
      'Sem separar carga atual, cenário hipotético, créditos e condição de pagamento, o reajuste vira chute. Preço alto demais perde competitividade; baixo demais comprime margem. Além disso, o efeito do split payment no recebimento pode exigir capital de giro mesmo quando o preço está adequado.',
    evidenciaNecessaria: [
      'Tabela de preços atual, custos, descontos e margem por linha.',
      'Mix de clientes (B2B e B2C) e prazos médios de recebimento.',
      'Premissas tributárias atuais e cenários informados pelo responsável.',
      'Contratos e políticas comerciais com preço garantido.',
      'Simulações registradas com data e premissas.',
    ],
    analise: [
      'Escolher uma linha representativa e rodar cenários com o simulador educativo, variando carga e preço para observar a margem resultante.',
      'Separar o efeito da carga do efeito do prazo de recebimento; o split payment afeta o caixa e pode exigir negociação de prazo.',
      'Levar à diretoria uma faixa de cenários e pontos de decisão, sem tratar a simulação como preço definitivo nem prometer repasse.',
    ],
    impactoPotencial:
      'A decisão pode afetar margem, volume de vendas, caixa e competitividade. Os números do exemplo são hipotéticos; a ferramenta não calcula imposto devido nem garante que o cliente aceitará o repasse.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pelo efeito direto em margem e caixa.',
    recomendacao: [
      'Definir premissas por escrito antes de alterar a tabela.',
      'Simular cenários para os itens de maior faturamento e revisar contratos de preço fixo.',
      'Avaliar condições de pagamento junto com o preço.',
      'Revisar a política de comissões para refletir a margem, não apenas a receita bruta.',
    ],
    proximaAcao:
      'Rodar o simulador de margem para três itens de maior faturamento com premissas explícitas e levar os cenários para discussão com o responsável.',
    ferramenta: {
      rotulo: 'Simulador Educativo CBS/IBS e Margem',
      href: '/ferramentas/simulador-cbs-ibs-margem',
    },
    ferramentasExtra: [
      { rotulo: 'Calculadora de Impacto do Split Payment no Caixa', href: '/ferramentas/calculadora-split-payment' },
      { rotulo: 'Precificação 2027', href: '/precificacao-2027' },
    ],
    fontes: [FONTES.rfb, FONTES.lc214, FONTES.cgibs],
    revisao: REVISAO,
  },
  {
    slug: 'parametrizacao-erp',
    titulo: 'ERP com regra tributária padrão aplicada a exceções da operação',
    tituloSeo: 'Parametrização de ERP: caso demonstrativo',
    tema: 'Parametrização de ERP',
    segmento: 'Indústria e serviços',
    resumo:
      'Empresa fictícia descobre que o ERP aplica a mesma regra tributária a produtos e serviços com características diferentes.',
    cenario:
      'Indústria fictícia vende produtos próprios, revende itens de terceiros e presta serviço de instalação. O ERP foi configurado com uma regra padrão por NCM para todas as operações de saída. Durante os testes, a equipe percebe que serviços e revendas são tratados como se fossem produto fabricado.',
    problema:
      'Parametrização tributária não é apenas preencher campos: é traduzir regras em condições que considerem tipo de operação, item, cliente, UF, regime e exceções. Quando a regra padrão captura operações erradas, o erro escala para milhares de documentos e é difícil de detectar depois.',
    evidenciaNecessaria: [
      'Matriz de operações: produto próprio, revenda, serviço, exportação, vendas para órgãos públicos e consumidor final.',
      'Regras cadastradas no ERP, ordem de prioridade e versão.',
      'Amostra de notas de cada tipo de operação e XMLs correspondentes.',
      'Notas técnicas, leiautes e legislação aplicável.',
      'Registro de testes em homologação e critérios de aceite.',
    ],
    analise: [
      'Mapear as combinações de operação existentes e comparar com as regras efetivamente cadastradas. O que o sistema faz pode ser diferente do que o manual descreve.',
      'Definir critérios de desempate e prioridade das regras, testar em homologação e validar com o fiscal antes de publicar.',
      'Tratar alterações de regra como mudança controlada: versão, responsável, plano de reversão e monitoramento pós-go-live.',
    ],
    impactoPotencial:
      'Pode gerar emissão incorreta em lote, crédito indevido, retrabalho e custo de correção. O caso não indica qual regra tributária é correta para cada operação nem afirma valores.',
    prioridade: 'Alta',
    prioridadeNota: 'Prioridade ilustrativa pela abrangência em lote e dependência de sistemas.',
    recomendacao: [
      'Desenhar a matriz de operações antes de mexer nas regras.',
      'Testar cada combinação crítica em homologação com notas reais de teste.',
      'Definir governança de mudança de regra e trilha de auditoria.',
      'Monitorar rejeições e divergências nas primeiras semanas após a virada.',
    ],
    proximaAcao:
      'Listar as dez combinações de operação mais relevantes em faturamento e conferir, no XML de teste, se cada uma recebe a regra que o fiscal espera.',
    ferramenta: {
      rotulo: 'Checklist de Adequação de ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    ferramentasExtra: [
      { rotulo: 'Checklist de Prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027' },
    ],
    fontes: [FONTES.rfb, FONTES.cgibs, FONTES.nfe, FONTES.nfse],
    revisao: REVISAO,
  },
];

export const casosPorSlug = new Map(casosPraticos.map((caso) => [caso.slug, caso]));
