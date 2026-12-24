export interface EtapaMetodo {
  numero: string;
  nome: string;
  resumo: string;
  descricao: string;
  itens: string[];
  entrega: string;
}

export const etapasMetodo: EtapaMetodo[] = [
  {
    numero: '01',
    nome: 'Levantar',
    resumo: 'Olhamos suas notas, seu cadastro e seu sistema como eles são hoje.',
    descricao:
      'Antes de apontar qualquer risco, é preciso entender o que a empresa faz, como emite, como compra, como registra e quem decide. O levantamento olha para documentos, cadastros, sistemas e processos — não apenas para o que está declarado.',
    itens: [
      'Documentos fiscais do período analisado (NF-e, SPED, EFD quando aplicável).',
      'Cadastro de produtos, naturezas de operação e regras de tributação.',
      'Sistemas utilizados, integrações e limitações do ERP.',
      'Rotina da equipe fiscal, contábil e de TI.',
      'Regime tributário, benefícios e particularidades da operação.',
    ],
    entrega: 'A gente entende onde o problema pode estar.',
  },
  {
    numero: '02',
    nome: 'Priorizar',
    resumo: 'Separamos o problema grave do detalhe que pode esperar.',
    descricao:
      'Um diagnóstico útil não entrega uma lista infinita de erros. Ele classifica o que foi encontrado por gravidade, recorrência e impacto potencial, para que a empresa saiba onde agir primeiro.',
    itens: [
      'Identificação de inconsistências e sinais de risco.',
      'Classificação por gravidade e por esforço de correção.',
      'Avaliação de impacto em margem e caixa quando mensurável.',
      'Distinção entre erro pontual, falha de cadastro e falha de processo.',
      'Priorização do que afeta a Reforma Tributária e o curto prazo.',
    ],
    entrega: 'Você sabe o que atacar primeiro.',
  },
  {
    numero: '03',
    nome: 'Decidir',
    resumo: 'Você decide com o problema e o custo explicados.',
    descricao:
      'A decisão precisa caber em uma reunião e sobreviver ao dia seguinte. Por isso, o resultado é apresentado em linguagem de gestão: o que está em jogo, quais são as opções, o que depende de cada área e o que acontece se nada for feito.',
    itens: [
      'Relatório executivo com contexto, achados e recomendações.',
      'Resumo de uma página para diretoria e sócios.',
      'Premissas explícitas para qualquer estimativa financeira.',
      'Cenários e trade-offs, sem promessa de resultado.',
      'Alinhamento com contabilidade, fiscal, TI e comercial.',
    ],
    entrega: 'Você recebe o relatório e a gente explica numa reunião.',
  },
  {
    numero: '04',
    nome: 'Agir',
    resumo: 'Sua equipe corrige com a gente conferindo se ficou certo.',
    descricao:
      'O plano organiza o que fazer nos próximos 30, 60 e 90 dias, com responsáveis, dependências e critérios de validação. A WLF identifica, orienta, prioriza e valida; a execução nos sistemas é da empresa, do contador ou do fornecedor do ERP.',
    itens: [
      'Matriz de ação 30/60/90 dias.',
      'Definição de responsáveis por área.',
      'Regras de cadastro prontas para aplicação, quando contratadas.',
      'Rodadas de validação pós-correção, quando contratadas.',
      'Acompanhamento dentro da janela contratada.',
    ],
    entrega: 'Lista do que corrigir, com responsável e conferência final.',
  },
];

export const entregaveisMetodo = [
  {
    titulo: 'Mapa de riscos fiscais',
    descricao:
      'Visão organizada dos riscos identificados, com critério de gravidade e referência ao documento ou cadastro que originou o achado.',
    icone: 'shield',
  },
  {
    titulo: 'Classificação por gravidade',
    descricao:
      'Separação entre riscos críticos, relevantes e de acompanhamento — sem alarmismo e sem transformar toda divergência em urgência.',
    icone: 'scale',
  },
  {
    titulo: 'Análise de impacto em margem e caixa',
    descricao:
      'Estimativas quando há dados suficientes, sempre com premissas explícitas e sem promessa de economia tributária.',
    icone: 'wallet',
  },
  {
    titulo: 'Relatório executivo',
    descricao:
      'Documento com contexto, achados, recomendações e próximos passos, escrito para gestores e não apenas para especialistas.',
    icone: 'file-text',
  },
  {
    titulo: 'Resumo de uma página',
    descricao:
      'Síntese para diretoria e sócios, com as decisões mais importantes e o custo de não agir.',
    icone: 'chart',
  },
  {
    titulo: 'Matriz de ação 30/60/90 dias',
    descricao:
      'Plano com prioridades, responsáveis, dependências e critérios de validação para transformar o diagnóstico em execução.',
    icone: 'calendar',
  },
];

export const avisoMetodo =
  'O Método WLF é uma abordagem própria de organização do trabalho, baseada na experiência prática da consultoria. Não é certificação, norma ou metodologia oficialmente reconhecida por órgão regulador.';

export const faqMetodo = [
  {
    pergunta: 'O Método WLF substitui uma auditoria fiscal?',
    resposta:
      'Não. O método organiza o diagnóstico e o plano de ação a partir de documentos e processos. Ele não é auditoria independente, não emite opinião de auditoria e não substitui procedimentos formais de revisão previstos em normas específicas.',
  },
  {
    pergunta: 'Quanto tempo leva cada etapa?',
    resposta:
      'Depende do escopo contratado e da qualidade dos arquivos recebidos. O Diagnóstico Essencial é entregue em 3 a 5 dias úteis e o Completo em 5 a 7 dias úteis, contados após o recebimento dos arquivos completos. A etapa de correção assistida é definida após o diagnóstico.',
  },
  {
    pergunta: 'A WLF executa as correções no ERP?',
    resposta:
      'A WLF identifica, orienta, prioriza e valida. As alterações nos sistemas são executadas pela equipe da empresa, pelo contador ou pelo fornecedor do ERP. Não há oferta de correção ilimitada nem parametrização ilimitada de sistema.',
  },
  {
    pergunta: 'O diagnóstico garante redução de impostos?',
    resposta:
      'Não. O objetivo é dar visão de riscos, oportunidades e impactos, com premissas explícitas, para que a empresa decida com informação. Nenhum diagnóstico sério promete economia garantida.',
  },
];

export interface AchadoExemploMetodo {
  achado: string;
  gravidade: 'Crítico' | 'Relevante' | 'Acompanhar';
  risco: string;
  prova: string;
  proximoPasso: string;
}

/**
 * Exemplo ilustrativo de como um diagnóstico é apresentado.
 * Cenário fictício, sem cliente real, sem valores de empresa real e sem
 * promessa de resultado — serve só para mostrar o formato da entrega.
 */
export const exemploDiagnosticoMetodo = {
  aviso:
    'Exemplo ilustrativo com cenário fictício: não é cliente real, não usa dados de nenhuma empresa e não promete economia nem resultado. No diagnóstico contratado, cada achado vem dos seus documentos.',
  contexto:
    'Distribuidora fictícia no Lucro Presumido, vendendo para vários estados, com cadastro de produtos antigo e preço formado antes da Reforma.',
  achados: [
    {
      achado: 'Produtos com NCM genérico e sem cClassTrib definida no cadastro',
      gravidade: 'Crítico',
      risco: 'Na transição para IBS/CBS, item sem classificação confiável pode tributar errado, travar crédito do cliente e exigir retrabalho em massa no ERP.',
      prova: 'Amostra do cadastro de itens cruzada com as NF-e do período: quais códigos concentram o faturamento e quais estão incompletos.',
      proximoPasso: 'Priorizar os itens que concentram a receita, validar NCM e cClassTrib com a contabilidade e só depois replicar a regra no ERP.',
    },
    {
      achado: 'Preço de venda calculado com a carga atual, sem simulação de IBS/CBS',
      gravidade: 'Relevante',
      risco: 'Se a carga efetiva mudar e o preço não, a diferença sai da margem; se o crédito de entrada for maior que o previsto, a empresa pode estar cara sem saber.',
      prova: 'Simulação por família de produto com premissas explícitas: alíquota de referência, créditos esperados e efeito no preço e no caixa.',
      proximoPasso: 'Rodar a simulação nos itens principais, decidir a política de repasse e registrar a premissa para revisar quando a regra fechar.',
    },
    {
      achado: 'Contratos longos sem cláusula de ajuste para a troca de tributos',
      gravidade: 'Acompanhar',
      risco: 'Contrato que atravessa 2027 sem regra de reequilíbrio pode prender a empresa ao preço antigo com custo novo.',
      prova: 'Lista dos contratos vigentes por prazo e valor, marcando quais atravessam o início da cobrança de IBS/CBS.',
      proximoPasso: 'Levar a lista ao jurídico e ao comercial para negociar aditivo nos contratos relevantes antes da virada.',
    },
  ] satisfies AchadoExemploMetodo[],
};
