/**
 * WLF — Central de Inteligência Fiscal.
 *
 * Seis materiais organizados por departamento. Conteúdo educativo, com fontes
 * oficiais, data de revisão e limites explícitos. Não substitui a legislação
 * vigente, apuração oficial ou análise individualizada.
 *
 * Revisão editorial: 16/12/2026.
 */

export type FonteCentral = {
  nome: string;
  url: string;
};

export type FundamentacaoCentral = FonteCentral & {
  texto: string;
};

export type ExemploCentral = {
  titulo: string;
  cenario: string;
  leitura: string;
};

export type DepartamentoCentral = {
  slug: string;
  nome: string;
  publico: string;
  titulo: string;
  resumo: string;
  explicacao: string[];
  fundamentacao: FundamentacaoCentral[];
  impactos: string[];
  pontosAtencao: string[];
  exemplos: ExemploCentral[];
  checklist: string[];
  fontes: FonteCentral[];
  ferramenta: { rotulo: string; href: string };
  caso: string;
  revisao: string;
};

const FONTES_BASE = {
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
} as const;

const REVISAO = '2026-12-16';

export const departamentosCentral: DepartamentoCentral[] = [
  {
    slug: 'empresarios-e-gestores',
    nome: 'Empresários e gestores',
    publico: 'Sócios, diretoria e lideranças responsáveis pela transição.',
    titulo: 'A Reforma Tributária é uma decisão de gestão, não só do setor fiscal.',
    resumo:
      'O que a liderança precisa decidir, patrocinar e cobrar enquanto a transição de ICMS, ISS, PIS e COFINS para IBS e CBS avança entre 2026 e 2033.',
    explicacao: [
      'A Reforma Tributária do consumo substitui gradualmente ICMS, ISS, PIS e COFINS por IBS e CBS e cria o Imposto Seletivo (IS). Em 21/12/2026, decisão individual do ministro Dias Toffoli homologou acordo com eficácia imediata, para deslocar a cobrança efetiva de CBS, novas alíquotas do IBS e IS para 01/03/2027. Até 28/02/2027, permanece o regime vigente em 31/12/2026, com continuidade dos testes e adaptação. A transição de ICMS e ISS continua gradual até 2033.',
      'Para a gestão, o efeito não fica restrito à apuração. Muda a formação de preço, a lógica de créditos na cadeia, o momento em que o tributo sai do caixa, a classificação dos itens e a dependência de dados e sistemas. Sem patrocínio da liderança, cada área resolve apenas o seu pedaço e a decisão chega tarde ao comercial, ao financeiro e ao ERP.',
      'A decisão útil começa por separar fato publicado, regulamentação em evolução e hipótese de trabalho. O gestor não precisa decorar artigo: precisa saber quais decisões são suas, quem responde por cada frente e quais evidências sustentam a escolha.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.ec132,
        texto: 'Base constitucional da reforma do consumo e do período de transição.',
      },
      {
        ...FONTES_BASE.lc214,
        texto: 'Institui IBS, CBS e Imposto Seletivo e disciplina a transição.',
      },
      {
        ...FONTES_BASE.lc227,
        texto: 'Institui o Comitê Gestor do IBS e normas gerais complementares.',
      },
      {
        ...FONTES_BASE.rfb,
        texto: 'Orientações oficiais e perguntas e respostas da Receita Federal.',
      },
    ],
    impactos: [
      'Margem, preço e competitividade passam a depender da classificação, dos créditos e do regime de cada operação.',
      'O capital de giro pode ser afetado pela retenção do split payment e pelo calendário de recolhimento.',
      'Contratos de longo prazo, comissões e condições comerciais podem precisar de revisão.',
      'A qualidade dos dados de cadastro e do ERP vira assunto de diretoria, não apenas de TI.',
      'Fornecedores e clientes também estão em transição; a cadeia inteira precisa ser lida em conjunto.',
    ],
    pontosAtencao: [
      'Não tratar a Reforma como assunto exclusivo de 2027 nem deixar a preparação para o último trimestre.',
      'Não prometer ao cliente repasse automático nem projetar economia tributária sem premissas e simulação.',
      'Não confundir Simples Nacional, Lucro Presumido e Lucro Real: o impacto e o aproveitamento de créditos variam por regime e operação.',
      'Definir donos por frente e datas de verificação; decisão sem responsável não sai do papel.',
      'Acompanhar a regulamentação oficial antes de fechar decisões estruturais sobre IS, split payment e documentos fiscais.',
    ],
    exemplos: [
      {
        titulo: 'Comitê de transição',
        cenario:
          'Empresa fictícia de médio porte descobre que fiscal, TI e comercial compraram softwares diferentes sem compartilhar requisitos.',
        leitura:
          'A liderança cria um comitê com patrocinador e uma matriz única de decisões: cadastro, preço, caixa, contratos e ERP. O objetivo não é fazer tudo ao mesmo tempo, mas priorizar pelo impacto e pela dependência entre as áreas.',
      },
      {
        titulo: 'Orçamento orientado a risco',
        cenario:
          'Diretoria fictícia precisa decidir entre ampliar o time fiscal ou investir na qualidade do cadastro de produtos.',
        leitura:
          'O critério deixa de ser preferência e passa a ser exposição: erros de cadastro contaminam emissão, créditos e preço. Uma amostra dos itens de maior faturamento ajuda a definir onde está o maior risco antes de gastar.',
      },
    ],
    checklist: [
      'Nomear um patrocinador na diretoria e responsáveis por cadastro, preço, caixa, contratos e ERP.',
      'Listar os produtos, serviços e clientes de maior faturamento para priorizar a análise.',
      'Separar o que já é regra publicada do que ainda depende de regulamentação.',
      'Solicitar às áreas um retrato único de dados, sistemas e contratos.',
      'Aprovar um plano 30/60/90 com entregas verificáveis e orçamento compatível.',
      'Revisar periodicamente as decisões com base em fontes oficiais e no Radar Tributário.',
    ],
    fontes: [
      FONTES_BASE.rfb,
      FONTES_BASE.lc214,
      FONTES_BASE.ec132,
      FONTES_BASE.cgibs,
    ],
    ferramenta: {
      rotulo: 'Diagnóstico Guiado de Exposição à Reforma Tributária',
      href: '/ferramentas/diagnostico-guiado',
    },
    caso: 'transicao-cbs-ibs',
    revisao: REVISAO,
  },
  {
    slug: 'financeiro-e-controladoria',
    nome: 'Financeiro e controladoria',
    publico: 'CFO, tesouraria, controladoria, contabilidade e orçamento.',
    titulo: 'Fluxo de caixa, apuração e conciliação sob a nova lógica de IBS e CBS.',
    resumo:
      'Como projetar o efeito da substituição de PIS e COFINS pela CBS, do split payment e dos créditos sobre caixa, provisões e rotina contábil.',
    explicacao: [
      'Em 2026 os documentos destacaram CBS e IBS em caráter informativo. A decisão individual de 21/12/2026, com eficácia imediata, estendeu os testes a janeiro e fevereiro de 2027 e manteve nesse bimestre o regime tributário vigente em 31/12/2026. A cobrança efetiva de CBS, novas alíquotas do IBS e IS foi deslocada para 01/03/2027. Em 21/12/2026, pedido de destaque do ministro Flávio Dino interrompeu a sessão virtual; o tema seguirá no Plenário presencial, ainda sem data definida, enquanto a decisão individual permanece eficaz. O financeiro deve projetar a transição considerando o bimestre adicional, a continuidade dos tributos atuais e os atos complementares que esclareçam obrigações e recolhimentos.',
      'O split payment previsto na legislação pode reter tributos no momento do pagamento, de forma gradual e conforme a regulamentação. A retenção não é, por si só, custo adicional definitivo: é dinheiro que deixa de estar disponível na conta no momento esperado até a apuração e a compensação. O efeito real depende do volume de vendas B2B, do prazo de recebimento e das regras aplicáveis.',
      'Controladoria e contabilidade precisam aproximar apuração fiscal, conciliação de contas e projeção de caixa. A pergunta deixa de ser apenas “quanto recolher” e passa a incluir “quando o dinheiro entra, quanto fica retido e qual evidência sustenta cada crédito”.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.lc214,
        texto: 'Institui a CBS, o IBS e o IS e trata do split payment e da transição.',
      },
      {
        ...FONTES_BASE.rfb,
        texto: 'Orientações oficiais sobre apuração e período de teste.',
      },
      {
        ...FONTES_BASE.cgibs,
        texto: 'Regulamentação e atos do Comitê Gestor do IBS.',
      },
    ],
    impactos: [
      'Planejamento de fluxo de caixa e capital de giro precisa incorporar cenários de retenção e de prazo de restituição.',
      'Contas contábeis, conciliações e fechamento mensal podem exigir ajustes para separar tributos antigos e novos.',
      'Créditos tributários passam a depender de documentação, classificação e comprovação mais rigorosas.',
      'Provisões, orçamento anual e previsão de recolhimentos precisam de premissas explícitas e revisão periódica.',
      'Tesouraria e fiscal precisam compartilhar a mesma leitura de recebíveis e obrigações.',
    ],
    pontosAtencao: [
      'Não tratar a retenção do split payment como perda definitiva nem como custo adicional automático.',
      'Não contabilizar crédito sem documento fiscal válido, classificação coerente e regra aplicável confirmada.',
      'Evitar projetar caixa com uma única alíquota ou cenário fixo; apresentar faixa de sensibilidade.',
      'Alinhar contabilidade, fiscal e tesouraria antes de mudar planos de contas e relatórios gerenciais.',
      'Acompanhar a regulamentação do split payment e dos prazos de restituição antes de decisões de dívida ou investimento.',
    ],
    exemplos: [
      {
        titulo: 'Recebível B2B de 60 dias',
        cenario:
          'Empresa fictícia vende para outra empresa com prazo médio de recebimento de 60 dias e quer estimar quanto capital pode ficar comprometido.',
        leitura:
          'A calculadora de split payment do site estima o estoque de tributos embutido em recebíveis em aberto a partir de premissas informadas. O resultado orienta conversa sobre prazo com clientes e linha de crédito, sem afirmar que o valor foi perdido.',
      },
      {
        titulo: 'Conciliação entre sistemas',
        cenario:
          'Contabilidade fictícia identifica diferença entre relatório do ERP e guia de apuração por causa de itens com classificação incompleta.',
        leitura:
          'O primeiro passo é rastrear a nota e o cadastro que originaram a diferença, registrar a evidência e corrigir a origem. Relatório gerencial sem conciliação com o documento fiscal não deve virar base de decisão.',
      },
    ],
    checklist: [
      'Mapear contas contábeis, centros de custo e relatórios afetados pela transição.',
      'Simular cenários de caixa para vendas à vista, B2B e prazos médios diferentes.',
      'Revisar o processo de conferência e escrituração de créditos de compras.',
      'Definir rotina de conciliação entre emissão, apuração e contabilidade.',
      'Prever no orçamento os custos de adequação de sistemas e treinamento.',
      'Estabelecer indicadores mensais de prazo de recebimento, retenção e saldo de créditos.',
    ],
    fontes: [FONTES_BASE.rfb, FONTES_BASE.lc214, FONTES_BASE.cgibs],
    ferramenta: {
      rotulo: 'Calculadora de Impacto do Split Payment no Caixa',
      href: '/ferramentas/calculadora-split-payment',
    },
    caso: 'creditos-tributarios',
    revisao: REVISAO,
  },
  {
    slug: 'compras-e-fornecedores',
    nome: 'Compras e fornecedores',
    publico: 'Suprimentos, compras, contratos, cadastro de fornecedores e negociação.',
    titulo: 'O custo de comprar muda quando o crédito passa a ser decisivo.',
    resumo:
      'Como avaliar fornecedores, documentos, regime tributário e contratos além do preço nominal, sem generalizar o tratamento de toda a cadeia.',
    explicacao: [
      'Com IBS e CBS em lógica de não cumulatividade ampla, a cadeia de fornecimento passa a influenciar diretamente o custo de aquisição e o crédito disponível. O preço nominal mais baixo pode não ser o menor custo quando o fornecedor não entrega documento e classificação adequados ou quando o regime tributário dele muda o aproveitamento do crédito.',
      'Não existe resposta única para todos os fornecedores. O tratamento depende do regime do fornecedor, da natureza da operação, da classificação do item, da documentação e das regras de transição. Por isso compras precisa trabalhar junto com o fiscal e o ERP, e não apenas com a planilha de cotações.',
      'O Simples Nacional e as opções relacionadas ao novo sistema também entram na conversa: a decisão do fornecedor sobre regime pode alterar a forma como a cadeia compra e negocia. Acompanhar essas escolhas é parte da gestão de fornecedores, sem presumir comportamento nem exigir que o parceiro mude de regime.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.lc214,
        texto: 'Regras de IBS, CBS, não cumulatividade e créditos.',
      },
      {
        ...FONTES_BASE.ec132,
        texto: 'Princípios constitucionais da reforma do consumo.',
      },
      {
        ...FONTES_BASE.rfb,
        texto: 'Orientações oficiais e regras de transição.',
      },
    ],
    impactos: [
      'Custo total de aquisição passa a considerar preço, crédito potencial, documentação e prazo.',
      'Contratos de fornecimento podem precisar de cláusulas sobre tributos, reajuste e responsabilidade documental.',
      'A base de fornecedores precisa ser segmentada por criticidade, regime e qualidade de cadastro.',
      'Compras e fiscal precisam de um critério comum para negociar preço e condições.',
      'Dependência de fornecedores únicos exige plano de contingência e acompanhamento.',
    ],
    pontosAtencao: [
      'Não generalizar o tratamento tributário de fornecedores do mesmo setor ou regime.',
      'Não comparar propostas apenas pelo preço unitário; incluir créditos e custo de conformidade.',
      'Confirmar a documentação e a classificação do item antes de assumir crédito.',
      'Revisar contratos vigentes com cláusulas genéricas de tributos e reajuste.',
      'Não prometer ao fornecedor tratamento diferenciado sem base na legislação e na operação real.',
    ],
    exemplos: [
      {
        titulo: 'Dois fornecedores, dois custos',
        cenario:
          'Indústria fictícia compara dois fornecedores do mesmo insumo: um com preço menor e cadastro incompleto, outro com preço maior e documentação organizada.',
        leitura:
          'A análise não termina no preço. A equipe lista documentação, classificação, regime e crédito esperado em cada cenário e só então negocia. Os números do exemplo são hipotéticos e servem para organizar a pergunta, não para concluir qual fornecedor é melhor.',
      },
      {
        titulo: 'Revisão de contrato de fornecimento',
        cenario:
          'Contrato fictício de longo prazo prevê reajuste apenas por inflação e não menciona mudança tributária.',
        leitura:
          'Compras, jurídico e fiscal avaliam se o contrato precisa de cláusula de revisão e de definição sobre quem fornece documentos e informações de classificação. A decisão depende do contrato real e de negociação entre as partes.',
      },
    ],
    checklist: [
      'Classificar fornecedores por criticidade, volume e participação no custo.',
      'Levantar regime tributário, documentação e qualidade de cadastro dos principais parceiros.',
      'Recalcular o custo de aquisição com premissas explícitas de preço e crédito.',
      'Revisar contratos de maior valor e prazo com apoio do jurídico.',
      'Definir exigência mínima de dados fiscais no cadastro de fornecedores.',
      'Acompanhar mudanças regulatórias que afetem a cadeia e revisar a lista periodicamente.',
    ],
    fontes: [FONTES_BASE.rfb, FONTES_BASE.lc214, FONTES_BASE.cgibs],
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027',
    },
    caso: 'creditos-tributarios',
    revisao: REVISAO,
  },
  {
    slug: 'comercial-e-precificacao',
    nome: 'Comercial e precificação',
    publico: 'Vendas, marketing, produto, pricing, contratos e comissões.',
    titulo: 'Preço, margem e propostas precisam de cenários, não de achismo.',
    resumo:
      'Como revisar tabelas, simular margem e preparar propostas e contratos diante de IBS, CBS, IS e mudanças no momento do recebimento.',
    explicacao: [
      'A Reforma altera a base de cálculo e a forma de destacar tributos nos documentos fiscais. Na prática, o preço que o cliente paga e o valor que sobra para a empresa deixam de ser um cálculo automático do sistema antigo e passam a exigir simulação de cenários, com premissas explícitas sobre carga atual, carga futura, créditos e condições de pagamento.',
      'O repasse ao cliente não é automático nem garantido: depende de mercado, concorrência, elasticidade e poder de negociação. O papel do comercial é entender o efeito na margem de cada linha, testar faixas de preço e levar à conversa uma leitura honesta dos riscos, em vez de prometer que o cliente absorverá qualquer aumento.',
      'Contratos de longa duração, propostas com validade longa, comissões e condições de pagamento também sentem o efeito. Uma cláusula de revisão tributária bem escrita e uma proposta que explica a premissa de forma clara reduzem ruído quando a regra mudar.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.lc214,
        texto: 'IBS, CBS, Imposto Seletivo e regras de transição que afetam preço e destaque.',
      },
      {
        ...FONTES_BASE.rfb,
        texto: 'Orientações oficiais sobre documentos fiscais e período de teste.',
      },
      {
        ...FONTES_BASE.cgibs,
        texto: 'Atos e regulamentação do IBS.',
      },
    ],
    impactos: [
      'Tabelas de preço, descontos e margens por produto, canal e cliente precisam ser revistos.',
      'Propostas comerciais e contratos podem exigir cláusula de revisão e clareza sobre tributos destacados.',
      'Comissões e metas calculadas sobre receita bruta podem distorcer a leitura de rentabilidade.',
      'Condições de pagamento e prazos influenciam o efeito do split payment no caixa.',
      'A comunicação ao cliente precisa ser técnica e prudente, sem alarmismo nem promessa de repasse.',
    ],
    pontosAtencao: [
      'Não repassar automaticamente a variação de tributos para todos os clientes.',
      'Não simular margem com uma única alíquota sem separar regime, produto e operação.',
      'Revisar contratos com preços fixos longos e cláusulas genéricas de reajuste.',
      'Conferir a classificação dos itens antes de calcular preço, pois ela afeta a carga.',
      'Separar preço à vista de preço a prazo: o recebimento pode não ser imediato.',
    ],
    exemplos: [
      {
        titulo: 'Linha de produto com margem apertada',
        cenario:
          'Comércio fictício tem uma linha com margem pequena e quer saber quanto precisaria cobrar para preservar o lucro em um cenário hipotético de carga.',
        leitura:
          'A equipe usa o simulador educativo de CBS/IBS e margem com valores informados por ela, compara dois cenários e discute até onde o mercado aceita repasse. O resultado é uma referência para negociação, não uma promessa de preço final.',
      },
      {
        titulo: 'Proposta com validade longa',
        cenario:
          'Prestador de serviços fictício envia proposta com preço garantido por doze meses sem cláusula de revisão tributária.',
        leitura:
          'Comercial e jurídico avaliam incluir premissa de revisão caso a legislação mude e reduzir o prazo de validade. A decisão comercial continua sendo da empresa; o que se evita é assinatura sem consciência do risco.',
      },
    ],
    checklist: [
      'Listar os dez produtos ou serviços de maior faturamento e margem.',
      'Simular cenários de carga e de preço para manter o lucro desejado.',
      'Revisar tabelas, descontos e política de comissões.',
      'Revisar propostas e contratos com apoio do jurídico.',
      'Treinar o time para explicar a mudança sem alarmismo e sem promessa.',
      'Acompanhar a margem realizada após a entrada em vigor de cada etapa.',
    ],
    fontes: [FONTES_BASE.rfb, FONTES_BASE.lc214, FONTES_BASE.cgibs],
    ferramenta: {
      rotulo: 'Simulador Educativo CBS/IBS e Margem',
      href: '/ferramentas/simulador-cbs-ibs-margem',
    },
    caso: 'precificacao-e-margem',
    revisao: REVISAO,
  },
  {
    slug: 'departamento-fiscal',
    nome: 'Departamento fiscal',
    publico: 'Fiscal, tributário, SPED, obrigações acessórias e auditoria interna.',
    titulo: 'Cadastro, documentos e evidências: a rotina fiscal fica mais rastreável.',
    resumo:
      'O que muda na operação diária: classificação tributária, novos campos e documentos, validação de XML, apuração e guarda de evidências.',
    explicacao: [
      'A rotina fiscal já precisa conviver com novos campos, classificações e documentos. A decisão individual de 21/12/2026 estendeu o período de testes até 28/02/2027 e deslocou a cobrança efetiva de CBS, novas alíquotas do IBS e IS para 01/03/2027, mantendo os tributos do regime anterior no primeiro bimestre. O time fiscal deve aproveitar esse prazo para validar cadastros, emissores, ERP, XML, parametrizações e conciliações, sem confundir testes/documentos com cobrança efetiva.',
      'NCM, CEST, CFOP, CST, cClassTrib e demais campos de classificação deixam de ser preenchimento burocrático: eles conectam o item à regra tributária, ao crédito e ao documento. Divergência entre o que o ERP aplica e o que a legislação prevê contamina a nota, a apuração e o relatório gerencial.',
      'A resposta prática é método: conferir fontes oficiais, testar a emissão em homologação, validar XML, conciliar apuração e manter trilha de quem alterou cadastro e por quê. O departamento fiscal também precisa registrar o que ainda depende de regulamentação para não transformar hipótese em obrigação.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.lc214,
        texto: 'Regras de IBS, CBS, IS, documentos e obrigações.',
      },
      {
        ...FONTES_BASE.lc227,
        texto: 'Normas gerais e atuação do CGIBS.',
      },
      {
        nome: 'Portal Nacional da NF-e',
        url: 'https://www.nfe.fazenda.gov.br/',
        texto: 'Leiautes, notas técnicas e regras dos documentos fiscais eletrônicos.',
      },
      {
        nome: 'Portal Nacional da NFS-e',
        url: 'https://www.gov.br/nfse/pt-br',
        texto: 'Padrão nacional, notícias e prazos da nota de serviço eletrônica.',
      },
    ],
    impactos: [
      'Emissão de NF-e, NFC-e e NFS-e pode exigir novos campos, regras e testes de leiaute.',
      'Conferência de cadastro de produtos e serviços passa a ser atividade crítica e recorrente.',
      'Apuração e obrigações acessórias convivem com tributos antigos e novos durante a transição.',
      'A validação de XML e a conciliação com o ERP ganham peso como controle preventivo.',
      'Treinamento da equipe e documentação de processos reduzem dependência de conhecimento tácito.',
    ],
    pontosAtencao: [
      'Não tratar cClassTrib, NCM ou CST como campos “preenchidos automaticamente” sem revisão.',
      'Conferir notas técnicas e prazos nos portais oficiais antes de alterar regras no ERP.',
      'Não assumir que a obrigatoriedade de NFS-e para IBS e CBS é igual para todo prestador: o escalonamento depende da natureza da operação ou do serviço.',
      'Validar XML e totais antes de transmitir ou escriturar; guardar evidência das correções.',
      'Separar claramente o que é regra publicada do que é proposta ou regulamentação em andamento.',
    ],
    exemplos: [
      {
        titulo: 'XML com classificação ausente',
        cenario:
          'Escritório fictício recebe um lote de XMLs de fornecedores e encontra itens sem cClassTrib e com NCM fora do padrão de oito dígitos.',
        leitura:
          'A equipe separa os arquivos por tipo de achado, confere o cadastro do fornecedor e do produto e devolve a pendência para correção. Nenhum arquivo original é alterado; o relatório de achados vira evidência da revisão.',
      },
      {
        titulo: 'Teste de emissão antes do prazo',
        cenario:
          'Indústria fictícia agenda testes em ambiente de homologação antes de mudar o emissor de NF-e.',
        leitura:
          'O teste compara o XML gerado com a nota técnica oficial, valida campos novos e registra os ajustes no ERP. O objetivo é chegar à data obrigatória com evidência de teste, não descobrir o problema na produção.',
      },
    ],
    checklist: [
      'Revisar o cadastro dos itens de maior faturamento e dos principais fornecedores.',
      'Mapear notas técnicas, leiautes e prazos oficiais que afetam a empresa.',
      'Criar rotina de validação de XML antes da escrituração.',
      'Agendar e documentar testes de emissão em homologação.',
      'Conciliar apuração, documentos e contabilidade mensalmente.',
      'Registrar responsáveis, versões e evidências das mudanças de regra.',
    ],
    fontes: [
      FONTES_BASE.rfb,
      FONTES_BASE.cgibs,
      {
        nome: 'Portal Nacional da NF-e',
        url: 'https://www.nfe.fazenda.gov.br/',
      },
      {
        nome: 'Portal Nacional da NFS-e',
        url: 'https://www.gov.br/nfse/pt-br',
      },
    ],
    ferramenta: {
      rotulo: 'Checklist de Adequação de ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    caso: 'classificacao-fiscal-ncm-cclasstrib',
    revisao: REVISAO,
  },
  {
    slug: 'ti-e-erp',
    nome: 'TI e ERP',
    publico: 'TI, produto, fornecedores de ERP, integrações, dados mestres e testes.',
    titulo: 'Sem dados limpos e testes, a atualização do ERP vira risco operacional.',
    resumo:
      'O que a área de tecnologia precisa garantir: campos e regras tributárias, qualidade de cadastro, integrações, homologação e monitoramento pós-implantação.',
    explicacao: [
      'O ERP precisa refletir novos campos, tabelas e regras de tributação, além de se integrar a emissores de NF-e, NFC-e e NFS-e e a relatórios de apuração. Atualizar a versão do software é parte do trabalho; a outra parte é garantir que os dados mestres, as regras por operação e as integrações funcionem com exceções reais da empresa.',
      'A qualidade dos dados de produtos, serviços, clientes e fornecedores determina o resultado. Um cadastro genérico ou copiado de outro item pode aplicar a regra errada em milhares de notas. Por isso o projeto de ERP precisa de saneamento de cadastro, matriz de regras e testes com casos representativos em ambiente de homologação.',
      'O split payment e as mudanças em contas a receber também podem tocar integrações financeiras e conciliação bancária. A TI deve mapear dependências, versões de fornecedores e janelas de mudança, com plano de reversão e monitoramento após a entrada em produção.',
    ],
    fundamentacao: [
      {
        ...FONTES_BASE.lc214,
        texto: 'Regras de IBS, CBS, IS e transição que precisam estar refletidas nos sistemas.',
      },
      {
        ...FONTES_BASE.cgibs,
        texto: 'Atos e regulamentação do IBS.',
      },
      {
        nome: 'Portal Nacional da NF-e',
        url: 'https://www.nfe.fazenda.gov.br/',
        texto: 'Notas técnicas e leiautes dos documentos fiscais eletrônicos.',
      },
      {
        nome: 'Portal Nacional da NFS-e',
        url: 'https://www.gov.br/nfse/pt-br',
        texto: 'Padrão nacional e cronograma da NFS-e.',
      },
    ],
    impactos: [
      'Versões de ERP, emissores e integrações podem exigir atualização coordenada.',
      'Qualidade de dados mestres (NCM, cClassTrib, CST, CFOP, regras por UF) vira pré-requisito.',
      'Testes em homologação com cenários reais reduzem risco de erro em produção.',
      'Relatórios de apuração e conciliação podem precisar de novos campos e filtros.',
      'Contas a receber e tesouraria podem demandar ajustes para retenção e conciliação.',
    ],
    pontosAtencao: [
      'Não aceitar a promessa do fornecedor de que “a atualização resolve tudo” sem plano de testes.',
      'Mapear regras específicas por UF, NCM, serviço, regime e cliente antes de parametrizar.',
      'Evitar cadastro por cópia sem validação do item e da classificação tributária.',
      'Definir dono dos dados mestres e controle de alterações com trilha de auditoria.',
      'Prever janela de rollback, monitoramento de erros de emissão e suporte pós-go-live.',
    ],
    exemplos: [
      {
        titulo: 'Regra padrão aplicada a itens excepcionais',
        cenario:
          'Indústria fictícia configura uma regra padrão por NCM e descobre que parte dos produtos tem tratamento específico não previsto na parametrização.',
        leitura:
          'A TI cruza a base de produtos com as regras cadastradas, lista exceções e prioriza os itens de maior faturamento. A correção entra em homologação com teste de emissão e registro da regra, validada pelo fiscal.',
      },
      {
        titulo: 'Teste de carga e conciliação',
        cenario:
          'Empresa fictícia faz atualização do emissor e nota divergência entre total do XML e relatório de apuração.',
        leitura:
          'O time compara os campos do XML com o leiaute oficial, identifica a regra de arredondamento ou campo ausente e corrige antes da produção. A evidência do teste fica versionada junto ao plano de mudança.',
      },
    ],
    checklist: [
      'Inventariar sistemas, versões, integrações e responsáveis.',
      'Montar matriz de campos e regras tributárias por operação.',
      'Sanear cadastro de produtos, serviços, clientes e fornecedores.',
      'Definir plano de testes em homologação com casos representativos.',
      'Registrar critérios de aceite, responsáveis e plano de rollback.',
      'Monitorar emissão, rejeições e conciliação após a entrada em produção.',
    ],
    fontes: [
      FONTES_BASE.rfb,
      FONTES_BASE.cgibs,
      {
        nome: 'Portal Nacional da NF-e',
        url: 'https://www.nfe.fazenda.gov.br/',
      },
      {
        nome: 'Portal Nacional da NFS-e',
        url: 'https://www.gov.br/nfse/pt-br',
      },
    ],
    ferramenta: {
      rotulo: 'Checklist de Adequação de ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
    caso: 'parametrizacao-erp',
    revisao: REVISAO,
  },
];

export const departamentosPorSlug = new Map(
  departamentosCentral.map((departamento) => [departamento.slug, departamento]),
);
