/**
 * Referências públicas para o roteiro WLF de Reforma Tributária no SAP.
 * Consulta editorial: 29/12/2026. Cada referência deve ser revalidada
 * para a edição, release, FPS/SPS e localização efetivamente instaladas.
 */
export const revisaoSap = '2026-12-29';

export const trilhasSap = [
  {
    numero: '01',
    titulo: 'Governança, escopo e arquitetura',
    objetivo: 'Definir quais empresas, processos, documentos, integrações e sistemas entram no projeto.',
    conferir: [
      'Edição e modelo de implantação: On-Premise, Private Cloud ou Public Cloud.',
      'Release, FPS/SPS, componentes de localização Brasil e nível de atualização.',
      'Módulos ativos (SD, MM, FI), DRC/eDocument, middleware e motor fiscal externo, quando houver.',
      'Procedimento de cálculo vigente (por exemplo, RVABRA ou TAXBRA), company codes e cenários fiscais.',
    ],
    evidencia: 'Inventário do landscape, matriz de escopo, responsáveis e decisões de arquitetura aprovadas.',
  },
  {
    numero: '02',
    titulo: 'Cadastros e classificação tributária',
    objetivo: 'Preparar os dados mestres e as regras que alimentam a determinação tributária.',
    conferir: [
      'NCM, origem, tipo de item, utilização e demais atributos fiscais relevantes.',
      'CST e cClassTrib conforme a operação e a tabela oficial vigente.',
      'Situação tributária CBS/IBS, código de situação, código de classificação e reduções aplicáveis.',
      'Textos legais, exceções, regimes específicos e governança de vigência dos cadastros.',
    ],
    evidencia: 'De-para versionado, critérios de classificação, amostras aprovadas e trilha de alteração.',
  },
  {
    numero: '03',
    titulo: 'Compras, recebimento e serviços tomados',
    objetivo: 'Validar como as informações fiscais chegam nas notas de entrada e seguem para o processo de compras.',
    conferir: [
      'Mapeamento da situação tributária CBS/IBS no código de imposto e na nota fiscal de entrada.',
      'Tratamento para materiais, consumo, ativo imobilizado, fretes e serviços tomados.',
      'Integração com captura de XML, fornecedores, pedidos, recebimento e verificação de faturas.',
      'Divergências entre XML, pedido, documento de entrada e contabilização.',
    ],
    evidencia: 'Casos de entrada testados, regras de mapeamento documentadas e conciliação fiscal-contábil.',
  },
  {
    numero: '04',
    titulo: 'Vendas, faturamento e documentos de saída',
    objetivo: 'Conferir determinação, preenchimento dos campos e valores nos documentos de venda.',
    conferir: [
      'Determinação da situação tributária por cenário, item, cliente, destino e categoria de item.',
      'Integração entre pedido, entrega, faturamento e geração da Nota Fiscal.',
      'Campos de CBS, IBS estadual/municipal, classificação e reduções quando aplicáveis.',
      'Devoluções, cancelamentos, notas de débito/crédito e demais eventos conforme o leiaute vigente.',
    ],
    evidencia: 'Matriz de cenários SD, XML autorizado em homologação e reconciliação entre pedido, faturamento e NF.',
  },
  {
    numero: '05',
    titulo: 'Determinação tributária, pricing e contabilização',
    objetivo: 'Garantir coerência entre condições, bases, alíquotas, contas e valores fiscais/contábeis.',
    conferir: [
      'Procedimento de cálculo e condições compatíveis com a localização e o release.',
      'Mapeamento entre condições fiscais e campos da Nota Fiscal.',
      'Contas contábeis, chaves de lançamento, arredondamentos, bases e registros de impostos.',
      'Diferença entre valores estatísticos e não estatísticos e seus efeitos na NF e no FI.',
    ],
    evidencia: 'Memória de cálculo por cenário, lançamento FI, contas revisadas e aprovação fiscal/contábil.',
  },
  {
    numero: '06',
    titulo: 'Serviços, NFS-e e integrações',
    objetivo: 'Tratar os leiautes e fluxos específicos de serviços e documentos eletrônicos.',
    conferir: [
      'Aderência ao leiaute nacional da NFS-e e às notas técnicas aplicáveis ao cenário.',
      'Campos de base, deduções, reduções, operações com exterior e grupos específicos quando incidentes.',
      'DRC, mensageria, provedor municipal/nacional, filas, retornos e tratamento de rejeições.',
      'Rastreabilidade do documento entre ERP, middleware, prefeitura/ambiente nacional e escrituração.',
    ],
    evidencia: 'XML de ida e volta, protocolo/retorno, evidência de contabilização e log de integração.',
  },
  {
    numero: '07',
    titulo: 'Testes integrados, cutover e estabilização',
    objetivo: 'Impedir que uma parametrização isolada seja considerada pronta sem validar a operação de ponta a ponta.',
    conferir: [
      'Testes unitários e integrados em QAS com massa representativa e comparação com o cenário atual.',
      'Regressão de ICMS, ICMS-ST, IPI, PIS/COFINS, ISS e demais tributos ainda aplicáveis na transição.',
      'Plano de transporte, janela de implantação, rollback, responsáveis e critérios de aceite.',
      'Monitoramento de rejeições, diferenças fiscais/contábeis e chamados após a entrada em produção.',
    ],
    evidencia: 'Roteiro executado, evidências anexadas, defeitos classificados e aceite formal por processo.',
  },
];

export const objetosSap = [
  {
    processo: 'Situações CBS/IBS',
    objetos: 'J_1BTAX_SITNV',
    uso: 'Customizing para manter situações, códigos de situação/classificação, reduções e textos legais.',
    referencia: 'Defining Tax Situations for CBS and IBS',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/c5e66d2df826499d9b8c76b8355601c3/614ee25d58124d00b29a6dd299483b4a.html?locale=en-US&state=PRODUCTION&version=2025.002',
    ressalva: 'A documentação consultada identifica a atividade no contexto SAP S/4HANA On-Premise 2025 FPS02. Confirmar disponibilidade na versão instalada.',
  },
  {
    processo: 'Compras e notas de entrada',
    objetos: 'J_1BTAXCODEV',
    uso: 'Visão de códigos de imposto com situação tributária CBS/IBS e mapeamentos para notas de entrada.',
    referencia: 'CBS and IBS Tax Situation for Purchasing',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/44a1340f4e644e2ea796475cacc02476.html?locale=pt-BR&version=LATEST',
    ressalva: 'Validar o fluxo de compras, o código de imposto e o nível de localização Brasil do sistema.',
  },
  {
    processo: 'Vendas e faturamento',
    objetos: 'VBAP · LIPS · VBRP · J_1BSDICA · VF01',
    uso: 'A documentação SAP descreve campos de situação CBS/IBS em itens de vendas/entrega/faturamento e determinação via categoria de item; VF01 participa da criação do faturamento.',
    referencia: 'CBS and IBS Tax Situation for Sales',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/be49e84fe7ea4ff6956386a7b6e77f40.html',
    ressalva: 'Os objetos e a determinação dependem do fluxo SD, do customizing e da versão. Não alterar tabelas diretamente.',
  },
  {
    processo: 'Pricing e condições',
    objetos: 'RVABRA · J_1BNFTXCONDV',
    uso: 'Referência SAP para condições do procedimento RVABRA e mapeamento de condições tributárias para campos da Nota Fiscal.',
    referencia: 'Inclusion of Taxes in RVABRA Pricing Procedure',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/faa6590511054ff4a6a054879957a7c3.html?locale=en-US',
    ressalva: 'A página SAP relaciona a Note 3556404 e releases específicos. Não aplicar a nota sem conferir pré-requisitos e versão.',
  },
  {
    processo: 'Valores não estatísticos',
    objetos: 'J_1B_NF_VALUE_DETERMINATION',
    uso: 'Função documentada pela SAP para determinação do valor da Nota Fiscal sem os tributos da Reforma; CBS/IBS podem compor total e lançamentos conforme a entrega.',
    referencia: 'CBS and IBS Taxes as Nonstatistical Values in Nota Fiscal',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/ba014e247804481aaab61ae5206e0c9b.html?ai=true',
    ressalva: 'A documentação menciona as Notes 3792741 e 3804101 e disponibilidade por release. Conferir o nível de suporte instalado.',
  },
  {
    processo: 'Split payment',
    objetos: 'TAXBRA · integração financeira',
    uso: 'A documentação SAP descreve o fluxo de informações de IBS/CBS associado ao pagamento e ao documento fiscal.',
    referencia: 'Split Payments',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/2a3ad0c4708647268281954606494a68.html?locale=pt-BR&state=PRODUCTION&version=100',
    ressalva: 'Tratar como frente de arquitetura e testes; não presumir que a integração bancária esteja habilitada no landscape.',
  },
  {
    processo: 'NFS-e nacional',
    objetos: 'NFS-e · DRC/mensageria',
    uso: 'A SAP documenta atualizações do leiaute nacional, incluindo estruturas de base, imóveis, bens móveis e operações com o exterior.',
    referencia: 'National NFS-e Layout Enhancements',
    url: 'https://help.sap.com/docs/SAP_S4HANA_ON-PREMISE/83fb257602634259bf40b22d80c1f563/538afcbe2607467d80d849c6885920e2.html',
    ressalva: 'A página orienta conferir a Note 3676569 para cenários específicos de ajuste de base; confirmar aplicabilidade antes de qualquer implementação.',
  },
];

export const testesSap = [
  {
    cenario: 'Compra de mercadoria para revenda',
    verificar: 'XML de entrada, pedido/recebimento, situação tributária, base, reduções, crédito quando permitido e contabilização.',
  },
  {
    cenario: 'Compra de uso, consumo ou ativo',
    verificar: 'Diferença de tratamento por finalidade, cadastro, código de imposto, documento e conta contábil.',
  },
  {
    cenario: 'Serviço tomado e NFS-e',
    verificar: 'Leiaute recebido, município/local da operação, classificação, retenções ainda aplicáveis e integração.',
  },
  {
    cenario: 'Venda dentro e fora do estado',
    verificar: 'Destino, cadastro do cliente, item, situação tributária, valores no faturamento e XML de saída.',
  },
  {
    cenario: 'Devoluções e ajustes',
    verificar: 'Vínculo com documento original, eventos/notas aplicáveis, valores e reflexos no contas a pagar/receber.',
  },
  {
    cenario: 'Regimes e tratamentos específicos',
    verificar: 'Simples Nacional, Zona Franca, reduções, imunidade, exportação e demais cenários que realmente existirem na operação.',
  },
  {
    cenario: 'Liquidação financeira',
    verificar: 'Conciliação entre documento, instrução de pagamento, retenção informada, valor líquido e razão contábil, quando o split payment fizer parte do escopo.',
  },
];

export const dadosLandscape = [
  'Edição do SAP (On-Premise, Private Cloud ou Public Cloud).',
  'Release e FPS/SPS instalados.',
  'Componentes de localização Brasil e nível de Support Packages.',
  'Módulos em uso: SD, MM, FI, DRC/eDocument e integrações.',
  'Procedimento de cálculo e motor fiscal utilizado.',
  'Cenários fiscais mais relevantes e tipos de documentos emitidos/recebidos.',
];
