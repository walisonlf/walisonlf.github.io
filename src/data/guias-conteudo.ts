/**
 * WLF — Conteúdo dos guias abertos.
 *
 * Material educativo, sem cadastro. Não substitui legislação, apuração oficial
 * ou análise individualizada. Datas e regras devem ser confirmadas nas fontes
 * oficiais indicadas em cada guia.
 *
 * Convenção editorial: separar sempre o que está vigente, o que é futuro
 * já publicado, o que ainda depende de regulamentação ou decisão e o que é
 * apenas proposta. Nunca afirmar resultado de julgamento pendente.
 */

export type BlocoGuia = {
  titulo: string;
  paragrafos?: string[];
  itens?: string[];
  checklist?: string[];
};

export type ConteudoGuia = {
  intro: string;
  secoes: BlocoGuia[];
  ferramenta: { rotulo: string; href: string };
  plano: { rotulo: string; href: string };
};

export const conteudoGuias: Record<string, ConteudoGuia> = {
  'guia-decisoes-2027': {
    intro:
      'IBS e CBS são os dois tributos novos sobre o consumo criados pela Reforma Tributária. Este guia explica, em linguagem simples, o que já está vigente, o que começa em 2027, o que ainda depende de regulamentação e quais decisões de gestão não podem esperar: cadastro, preço, caixa, contratos e sistemas.',
    secoes: [
      {
        titulo: '1. O que são IBS e CBS, sem juridiquês',
        paragrafos: [
          'A CBS (Contribuição Social sobre Bens e Serviços) é federal e substitui PIS e Cofins. O IBS (Imposto sobre Bens e Serviços) é compartilhado entre estados, Distrito Federal e municípios e substitui, gradualmente, ICMS e ISS. Há ainda o Imposto Seletivo (IS), voltado a bens e serviços considerados prejudiciais à saúde ou ao meio ambiente, conforme a lei.',
          'A base legal já publicada é a Emenda Constitucional 132/2023, regulamentada principalmente pela Lei Complementar 214/2025 (regras do IBS, da CBS e do IS) e pela Lei Complementar 227/2026 (Comitê Gestor do IBS, processo administrativo e distribuição da arrecadação). Isso é norma vigente, não proposta.',
          'A lógica muda em três pontos que afetam a gestão: o crédito passa a ser amplo (o imposto pago nas compras vira crédito, com as exceções da lei), o tributo é calculado “por fora” do preço e o recolhimento pode acontecer na liquidação do pagamento, pelo split payment.',
        ],
        itens: [
          'CBS: federal, no lugar de PIS e Cofins.',
          'IBS: estados e municípios, no lugar de ICMS e ISS, em transição gradual até 2033.',
          'IS: Imposto Seletivo, apenas para os itens previstos em lei.',
          'Crédito amplo: compra tributada gera crédito, salvo exceções legais.',
        ],
      },
      {
        titulo: '2. O que acontece em 2027 — e o que ainda está pendente',
        paragrafos: [
          'Pelo cronograma publicado, 2026 é o ano de teste, com alíquotas simbólicas e caráter educativo, e a cobrança efetiva começaria em 2027, com a extinção de PIS e Cofins. A transição de ICMS e ISS para o IBS segue gradual de 2029 a 2033.',
          'Em 21/12/2026, decisão individual do ministro Dias Toffoli, no STF, homologou acordo que desloca para 01/03/2027 o início da cobrança da CBS, das novas alíquotas do IBS e do IS, mantendo em janeiro e fevereiro de 2027 o regime vigente em 31/12/2026 e usando o bimestre para testes e ajustes. A decisão tem eficácia imediata, mas foi submetida ao referendo do Plenário; o julgamento colegiado ainda está pendente e a homologação segue produzindo efeitos enquanto não houver nova deliberação. Este guia não antecipa o resultado: acompanhe o STF, a Receita Federal e o Comitê Gestor do IBS.',
          'Também continuam pendentes atos complementares de regulamentação, como detalhes operacionais de documentos, apuração e split payment. Regra pendente não é regra revogada: planeje com o que está publicado e revise quando o ato sair.',
        ],
        checklist: [
          'Tratar janeiro e fevereiro de 2027 como ensaio: concluir testes de emissão, cadastro e ERP.',
          'Confirmar nas fontes oficiais o cronograma aplicável ao seu regime antes de mudar preço ou contrato.',
          'Separar, em cada decisão, o que é norma vigente, o que é futuro publicado e o que ainda depende de ato complementar.',
        ],
      },
      {
        titulo: '3. Decisões sobre cadastro e dados',
        paragrafos: [
          'A apuração de IBS e CBS depende de dados limpos. NCM, CEST, CFOP e cClassTrib precisam estar coerentes com a operação real. Divergência de cadastro contamina a emissão de documentos, o aproveitamento de créditos e a leitura de margem.',
          'Antes de simular qualquer cenário, verifique se NF-e, SPED Fiscal e EFD Contribuições estão em dia e se o ERP registra a classificação tributária de cada item.',
        ],
        checklist: [
          'Revisar a classificação dos itens de maior faturamento.',
          'Conferir se o ERP tem campos para IBS, CBS, IS e cClassTrib.',
          'Definir quem valida e quem aprova alterações de cadastro.',
        ],
      },
      {
        titulo: '4. Decisões sobre preço, caixa e contratos',
        paragrafos: [
          'Com o tributo “por fora” e o crédito amplo, o preço de venda e o custo de compra mudam de composição. Quem compara só a alíquota nova com a antiga erra a conta: é preciso simular margem com crédito, base de cálculo e prazo de recebimento juntos.',
          'O split payment pode antecipar a saída do dinheiro do tributo para o momento da liquidação do pagamento. Contratos de longa duração devem ser revisados para verificar cláusulas de reajuste por mudança tributária, responsabilidade por retenção e repasse de custos.',
        ],
        checklist: [
          'Simular a margem de uma linha representativa com premissas explícitas.',
          'Projetar o efeito do split payment no capital de giro.',
          'Revisar contratos com clientes e fornecedores de maior peso.',
        ],
      },
      {
        titulo: '5. Roteiro de 30, 60 e 90 dias',
        paragrafos: [
          'Um plano de ação simples ajuda a sair do discurso e entrar na execução. Prazos e escopo devem ser ajustados ao porte da operação e ao calendário oficial.',
        ],
        itens: [
          '30 dias: mapear cadastros críticos, documentos disponíveis e responsáveis internos.',
          '60 dias: revisar contratos, testar simulações de preço e caixa e alinhar o ERP com o fornecedor.',
          '90 dias: validar a apuração em cenário controlado, treinar a equipe e definir rotina de acompanhamento.',
        ],
      },
    ],
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027/',
    },
    plano: {
      rotulo: 'Diagnóstico Completo Reforma 2027',
      href: '/servicos-e-planos/',
    },
  },
  'guia-lucro-presumido': {
    intro:
      'A Reforma Tributária do consumo não acaba com o lucro presumido — mas muda quase tudo ao redor dele. Este guia separa o que continua igual, o que muda já em 2027 e o que só muda na transição do IBS, para a empresa decidir com número, não com boato.',
    secoes: [
      {
        titulo: '1. O que continua igual no lucro presumido',
        paragrafos: [
          'O lucro presumido é regime de apuração do IRPJ e da CSLL: a base é um percentual presumido da receita, conforme a atividade. A Reforma do consumo (EC 132/2023 e LC 214/2025) trata de IBS, CBS e Imposto Seletivo; ela não altera, por si só, a presunção de lucro nem as alíquotas de IRPJ e CSLL.',
          'Portanto, a pergunta certa não é “o presumido acaba?”, e sim: “com CBS, crédito amplo e split payment, o presumido continua melhor que o lucro real para a minha operação?”.',
        ],
      },
      {
        titulo: '2. O que muda já em 2027: PIS/Cofins sai, CBS entra',
        paragrafos: [
          'Hoje, no lucro presumido, PIS e Cofins são em regra cumulativos: incidem sobre a receita sem gerar crédito das compras. Com a Reforma, PIS e Cofins são extintos e entra a CBS, não cumulativa, com crédito amplo sobre aquisições tributadas, nas condições da LC 214/2025.',
          'Na prática, a empresa do presumido passa a ter crédito de CBS nas compras — algo que hoje não tem em PIS/Cofins. Isso muda custo, margem e preço: quem compra muito de fornecedores tributados tende a recuperar parte relevante do tributo; quem tem custo concentrado em mão de obra própria, com pouca compra tributada, tende a sentir mais a alíquota cheia sobre a receita. O efeito líquido depende da estrutura de cada empresa e precisa ser simulado, não chutado.',
          'Pelo acordo homologado no STF em 21/12/2026, com eficácia imediata e referendo do Plenário ainda pendente, a cobrança efetiva da CBS começa em 01/03/2027, com janeiro e fevereiro de 2027 como período de teste e manutenção do regime vigente em 31/12/2026. Acompanhe as fontes oficiais antes de fechar preço e contrato.',
        ],
        checklist: [
          'Levantar quanto a empresa compra de fornecedores que destacarão CBS e gerarão crédito.',
          'Separar custos com crédito (mercadorias, insumos, serviços tributados) dos sem crédito direto (folha própria, por exemplo).',
          'Simular a margem com CBS “por fora” do preço, e não apenas trocar a alíquota antiga pela nova.',
        ],
      },
      {
        titulo: '3. O que muda depois: ICMS e ISS viram IBS na transição',
        paragrafos: [
          'ICMS e ISS não somem em 2027. A substituição pelo IBS é gradual, de 2029 a 2033, conforme o cronograma constitucional. Nesse período, a empresa convive com os dois sistemas: apura ICMS/ISS em redução e IBS em crescimento, com cadastro, documento e ERP preparados para ambos.',
          'Benefícios fiscais de ICMS e regimes especiais precisam ser lidos com a regra de transição e de compensação prevista na legislação. Não presuma que benefício atual vira crédito de IBS automaticamente: confira a norma aplicável ao seu caso.',
        ],
        itens: [
          '2027: CBS no lugar de PIS/Cofins; IBS ainda em fase inicial.',
          '2029 a 2033: ICMS e ISS reduzindo, IBS crescendo até substituir os dois.',
          'Durante a transição: dois sistemas ao mesmo tempo exigem cadastro e ERP consistentes.',
        ],
      },
      {
        titulo: '4. Caixa, preço e contratos: onde o presumido sente primeiro',
        paragrafos: [
          'O split payment pode reter IBS e CBS na liquidação do pagamento, antecipando a saída do tributo em relação ao prazo que a empresa tem hoje para recolher. Para quem vende a prazo e compra à vista, o descasamento de caixa aparece antes de qualquer efeito de alíquota.',
          'Contratos com preço fechado e prazo longo precisam de cláusula de revisão por mudança tributária. Sem isso, a empresa absorve sozinha a diferença entre a carga embutida no preço antigo e a nova composição com CBS e IBS.',
        ],
        checklist: [
          'Projetar o fluxo de caixa com retenção na liquidação e prazo real de recebimento.',
          'Revisar contratos de maior peso: reajuste, repasse e responsabilidade pela retenção.',
          'Treinar comercial para explicar preço “por fora” sem prometer desconto que o crédito não sustenta.',
        ],
      },
      {
        titulo: '5. Presumido ou lucro real depois da Reforma?',
        paragrafos: [
          'A comparação muda porque o crédito de CBS (e, na transição, do IBS) passa a existir nos dois regimes, enquanto IRPJ e CSLL continuam seguindo a lógica de cada um. Empresa com margem real baixa, muita compra tributada ou prejuízo em alguns períodos pode encontrar no lucro real uma resposta diferente da de hoje; empresa com margem alta e pouca despesa dedutível pode seguir melhor no presumido.',
          'Não há resposta única nem percentual mágico. A decisão pede simulação com os números da operação: receita por atividade, compras com crédito, folha, margem real e prazo de caixa. É exatamente esse tipo de conta que o diagnóstico organiza antes da virada.',
        ],
        checklist: [
          'Simular presumido e lucro real com a mesma base de receita e compras.',
          'Incluir crédito de CBS/IBS, split payment e prazo de caixa na comparação.',
          'Revisar a decisão quando saírem os atos complementares e as alíquotas de referência.',
        ],
      },
    ],
    ferramenta: {
      rotulo: 'Simulador Educativo CBS/IBS e Margem',
      href: '/ferramentas/simulador-cbs-ibs-margem/',
    },
    plano: {
      rotulo: 'Diagnóstico Completo Reforma 2027',
      href: '/servicos-e-planos/',
    },
  },
  'guia-cadastro-fiscal': {
    intro:
      'NCM, CEST, CFOP e cClassTrib são a base do cadastro fiscal. Este guia apresenta uma sequência prática para revisar produtos e serviços antes da transição, sem prometer classificação automática nem substituir parecer técnico.',
    secoes: [
      {
        titulo: '1. Por que o cadastro fiscal importa agora',
        paragrafos: [
          'A emissão de documentos fiscais e o cálculo de créditos dependem da classificação correta de cada item. Na transição, itens com classificação divergente ou incompleta podem gerar rejeição, perda de crédito e estimativa equivocada de margem.',
          'O objetivo da revisão não é decorar siglas, mas garantir que o item descrito no sistema corresponde ao produto ou serviço efetivamente vendido, com a regra tributária aplicável.',
        ],
        itens: [
          'NCM: classificação da mercadoria na Nomenclatura Comum do Mercosul.',
          'CEST: código de substituição tributária para mercadorias sujeitas a ST.',
          'CFOP: código fiscal de operação e prestação.',
          'cClassTrib: classificação tributária do item no novo desenho de IBS e CBS, conforme regulamentação.',
        ],
      },
      {
        titulo: '2. Sequência de revisão em cinco passos',
        paragrafos: [
          'Comece pelo que tem maior impacto financeiro. Uma amostra bem escolhida revela mais do que uma varredura genérica sem contexto.',
        ],
        checklist: [
          'Extrair do ERP a lista de itens ativos com maior faturamento e suas classificações atuais.',
          'Confrontar descrição do produto, NCM, CEST e regra de ST com a operação real.',
          'Verificar CFOPs adotados por tipo de operação (interna, interestadual, importação, exportação).',
          'Confirmar com o fornecedor do ERP quais campos de IBS, CBS e cClassTrib já existem.',
          'Registrar em ata quem aprovou cada alteração e qual evidência foi usada.',
        ],
      },
      {
        titulo: '3. ERP, emissão de documentos e obrigações',
        paragrafos: [
          'Alterar a classificação é metade do trabalho. O sistema precisa refletir a mudança na emissão dos documentos, na apuração e nos relatórios gerenciais. Verifique versão do sistema, parametrização e responsáveis internos.',
          'Nem todo ERP estará pronto para IBS e CBS no mesmo momento. O contrato e o plano de atualização do fornecedor devem ser acompanhados como parte do projeto de transição.',
        ],
        checklist: [
          'Solicitar ao fornecedor do ERP o cronograma de adequação a IBS e CBS.',
          'Testar a emissão de documentos com os novos campos em ambiente controlado.',
          'Conferir se SPED Fiscal e EFD Contribuições refletem o cadastro revisado.',
        ],
      },
      {
        titulo: '4. Governança do cadastro',
        paragrafos: [
          'Cadastro fiscal não é tarefa de uma única pessoa. Sem dono e rotina de revisão, erros corrigidos hoje voltam amanhã. Defina papéis e uma rotina periódica de conferência.',
        ],
        itens: [
          'Responsável pela classificação inicial do item.',
          'Responsável pela validação da regra tributária.',
          'Responsável pela aprovação de exceções e documentação da justificativa.',
          'Rotina trimestral de revisão dos itens críticos e de mudanças normativas.',
        ],
      },
    ],
    ferramenta: {
      rotulo: 'Checklist ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro/',
    },
    plano: {
      rotulo: 'Completo + Correção Assistida',
      href: '/servicos-e-planos/',
    },
  },
  'guia-split-payment': {
    intro:
      'O split payment altera o momento em que o tributo deixa o caixa da empresa. Este guia explica o mecanismo em linguagem simples, separa o que já está na lei do que ainda depende de regulamentação e apresenta o que projetar para não ser surpreendido pela falta de fôlego financeiro.',
    secoes: [
      {
        titulo: '1. O que é o split payment, em uma frase',
        paragrafos: [
          'No split payment, quando o cliente paga, o valor é dividido na liquidação financeira: uma parte vai para a empresa e a parte correspondente ao IBS e à CBS é destinada ao recolhimento do tributo, conforme as regras da LC 214/2025 e a regulamentação complementar.',
          'A retenção não é perda definitiva nem tributo a mais: o valor retido é considerado na apuração de IBS e CBS. O efeito imediato está no prazo e na previsibilidade do dinheiro disponível para a operação.',
          'O mecanismo está previsto em lei complementar vigente. Pelo comunicado conjunto RFB/CGIBS de 30/12/2026, a primeira etapa será gradual a partir de 2027, opcional e restrita às operações entre empresas (B2B), sem aplicação às vendas para consumidores finais pessoas físicas, com conclusão prevista para 2028. A cobrança de CBS e IBS em 01/03/2027 não depende do split payment. Detalhes operacionais das etapas seguintes dependem de atos complementares.',
        ],
      },
      {
        titulo: '2. Quando o caixa sente primeiro',
        paragrafos: [
          'O impacto varia conforme o perfil de recebimento, o prazo de fornecedores e a margem do negócio. Empresas com margem apertada, vendas a prazo ou cadeia longa de pagamentos tendem a sentir mais.',
        ],
        itens: [
          'Vendas à vista ou com recebimento rápido podem ter retenção já no fluxo de pagamento.',
          'Vendas a prazo e parceladas exigem leitura cuidadosa de quando a liquidação ocorre.',
          'Fornecedores com prazo curto reduzem a folga de caixa entre receber e pagar.',
          'Créditos acumulados podem demorar a virar dinheiro; o prazo de restituição importa.',
        ],
      },
      {
        titulo: '3. Um exemplo simples de descasamento',
        paragrafos: [
          'Imagine uma venda em que, hoje, a empresa recebe o valor cheio e recolhe o tributo semanas depois, usando esse intervalo como fôlego. Com a retenção na liquidação, ela recebe já sem a parte do IBS e da CBS. A carga total pode ser a mesma, mas o dinheiro disponível no mês cai — e é esse descasamento, multiplicado por todas as vendas, que precisa entrar no fluxo de caixa projetado.',
          'O exemplo é ilustrativo e não usa alíquota oficial: o tamanho real do efeito depende das alíquotas de referência, dos créditos da empresa e dos prazos de recebimento e pagamento.',
        ],
      },
      {
        titulo: '4. O que medir e planejar',
        paragrafos: [
          'Antes de decidir preço ou crédito, monte um cenário simples com os seus próprios números. O objetivo é entender a ordem de grandeza do descasamento, não prever o futuro.',
        ],
        checklist: [
          'Mapear quais recebimentos estarão sujeitos à retenção conforme a regulamentação.',
          'Estimar o percentual de vendas afetado e o valor médio retido por período.',
          'Projetar o fluxo de caixa em cenários conservador e base.',
          'Avaliar linha de crédito ou reserva de capital de giro para cobrir o descasamento.',
          'Revisar prazos de pagamento com fornecedores e condições comerciais com clientes.',
        ],
      },
      {
        titulo: '5. Erros comuns ao avaliar o split payment',
        paragrafos: [
          'O erro mais frequente é tratar a retenção como aumento definitivo de carga. O segundo é ignorar o efeito do prazo de restituição e dos créditos no fluxo de caixa. O terceiro é decidir preço sem simular conjuntamente margem e caixa.',
        ],
        checklist: [
          'Não confundir retenção com custo definitivo.',
          'Não assumir que todo crédito será recuperado imediatamente.',
          'Não repassar ao preço sem simular demanda, concorrência e contratos.',
          'Usar janeiro e fevereiro de 2027 para concluir testes, revisar cadastros e ERP e acompanhar o referendo do STF e os atos complementares antes do início previsto da cobrança efetiva em 01/03/2027.',
        ],
      },
    ],
    ferramenta: {
      rotulo: 'Calculadora Split Payment no Caixa',
      href: '/ferramentas/calculadora-split-payment/',
    },
    plano: {
      rotulo: 'Diagnóstico Completo Reforma 2027',
      href: '/servicos-e-planos/',
    },
  },
};
