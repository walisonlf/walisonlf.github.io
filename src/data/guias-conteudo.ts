/**
 * WLF — Conteúdo dos guias abertos.
 *
 * Material educativo, sem cadastro. Não substitui legislação, apuração oficial
 * ou análise individualizada. Datas e regras devem ser confirmadas nas fontes
 * oficiais indicadas em cada guia.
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
      'Este guia organiza as decisões de gestão que precisam ser tomadas antes e durante a transição para IBS e CBS. A proposta não é esgotar a legislação, mas ajudar o gestor a separar o que é fato publicado, o que ainda depende de regulamentação e o que precisa ser decidido na empresa.',
    secoes: [
      {
        titulo: '1. Entenda o que está mudando',
        paragrafos: [
          'A Reforma Tributária do consumo substitui gradualmente ICMS, ISS, PIS e COFINS por IBS e CBS, além de criar o Imposto Seletivo (IS). Em 21/12/2026, decisão individual do ministro Dias Toffoli homologou acordo com eficácia imediata, deslocando para 01/03/2027 a cobrança efetiva de CBS, novas alíquotas do IBS e IS. Janeiro e fevereiro de 2027 permanecem como período de testes, com manutenção do regime tributário vigente em 31/12/2026. A transição de ICMS e ISS segue gradual até 2033. Em 21/12/2026, pedido de destaque do ministro Flávio Dino interrompeu a sessão virtual no STF; o julgamento seguirá no Plenário presencial, sem data definida, e a decisão individual de Toffoli continua eficaz enquanto não houver nova deliberação.',
          'A sigla nova não é apenas troca de nome. Muda a lógica de crédito, o momento do recolhimento, a classificação do item e a forma de precificar. Por isso a decisão não pode ficar restrita ao setor fiscal: envolve compras, comercial, TI, financeiro e diretoria.',
        ],
        checklist: [
          'Confirmar nas fontes oficiais o cronograma e as regras aplicáveis ao seu regime.',
          'Separar o que já está publicado do que ainda depende de regulamentação.',
          'Listar os produtos e serviços de maior faturamento para priorizar a análise.',
        ],
      },
      {
        titulo: '2. Decisões sobre cadastro e dados',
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
        titulo: '3. Decisões sobre preço, caixa e contratos',
        paragrafos: [
          'A mudança na base de cálculo e o split payment podem alterar tanto a margem quanto o momento de entrada do dinheiro. Simular premissas ajuda a entender o esforço de repasse necessário, mas não substitui a análise de mercado, concorrência e contratos.',
          'Contratos de longa duração devem ser revisados para verificar cláusulas de reajuste por mudança tributária, responsabilidade por retenção e repasse de custos.',
        ],
        checklist: [
          'Simular a margem de uma linha representativa com premissas explícitas.',
          'Projetar o efeito do split payment no capital de giro.',
          'Revisar contratos com clientes e fornecedores de maior peso.',
        ],
      },
      {
        titulo: '4. Roteiro de 30, 60 e 90 dias',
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
      href: '/ferramentas/checklist-reforma-2027',
    },
    plano: {
      rotulo: 'Diagnóstico Completo Reforma 2027',
      href: '/servicos-e-planos',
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
      href: '/ferramentas/checklist-erp-cadastro',
    },
    plano: {
      rotulo: 'Completo + Correção Assistida',
      href: '/servicos-e-planos',
    },
  },
  'guia-split-payment': {
    intro:
      'O split payment altera o momento em que o tributo deixa o caixa da empresa. Este guia explica o mecanismo em linguagem de gestão e apresenta o que projetar para não ser surpreendido pela falta de fôlego financeiro.',
    secoes: [
      {
        titulo: '1. O que é o split payment',
        paragrafos: [
          'No desenho da Reforma, o split payment é o mecanismo pelo qual parte do valor do pagamento é retida e destinada ao recolhimento de IBS e CBS no momento da liquidação financeira. A operação acontece na camada de pagamento, conforme regras e cronograma definidos na regulamentação.',
          'A retenção não é perda definitiva: o valor retido é considerado na apuração. O efeito imediato está no prazo e na previsibilidade do dinheiro disponível para a operação.',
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
        titulo: '3. O que medir e planejar',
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
        titulo: '4. Erros comuns ao avaliar o split payment',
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
      href: '/ferramentas/calculadora-split-payment',
    },
    plano: {
      rotulo: 'Diagnóstico Completo Reforma 2027',
      href: '/servicos-e-planos',
    },
  },
};
