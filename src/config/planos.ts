import type { ContextoWhatsApp } from './whatsapp';

/**
 * Planos comerciais da WLF.
 * Para alterar preços, prazos ou escopo, edite apenas este arquivo.
 */

export type Plano = {
  id: 'essencial' | 'completo' | 'correcao-assistida';
  nome: string;
  preco: string;
  precoDetalhe: string;
  resumo: string;
  problema: string;
  voceSaiCom: string;
  paraQuemCurto: string;
  indicadoPara: string;
  paraQuemE: string[];
  paraQuemNaoE: string[];
  prazo: string;
  recomendado: boolean;
  motivoRecomendado?: string;
  criterioValorFinal?: string;
  inclui: string[];
  naoInclui: string[];
  cta: string;
  contextoWhatsApp: ContextoWhatsApp;
};

export const planos: Plano[] = [
  {
    id: 'essencial',
    nome: 'Diagnóstico Essencial',
    preco: 'R$ 990',
    precoDetalhe: 'valor único',
    resumo:
      'Um primeiro retrato da operação fiscal, para enxergar sinais de risco e entender o que a Reforma Tributária exige da sua empresa.',
    problema: 'Você não sabe o tamanho da exposição fiscal da operação.',
    voceSaiCom: 'Primeiro retrato da operação, sinais de risco e mapa inicial de prioridades.',
    paraQuemCurto: 'Quem quer entender a exposição antes de decidir o próximo passo.',
    indicadoPara:
      'Empresas que querem um ponto de partida objetivo antes de investir em uma revisão mais profunda.',
    paraQuemE: [
      'Quer entender o tamanho da exposição fiscal antes de decidir.',
      'Tem poucos cadastros para revisar ou está começando a se organizar.',
      'Precisa de um laudo rápido para apresentar a sócios ou ao contador.',
    ],
    paraQuemNaoE: [
      'Já sabe exatamente quais cadastros precisam ser corrigidos.',
      'Precisa de revisão integral da operação ou simulação financeira completa.',
      'Quer que a WLF execute as alterações nos sistemas.',
    ],
    prazo: '3 a 5 dias úteis após o recebimento dos arquivos completos.',
    recomendado: false,
    inclui: [
      'Amostra de até 50 itens.',
      'Leitura de um mês de NF-e e SPED para identificação de sinais de risco.',
      'Mapa inicial de riscos.',
      'Relatório resumido.',
      'Explicação geral da Reforma Tributária em reunião de 30 minutos.',
      'Apresentação das prioridades identificadas.',
    ],
    naoInclui: [
      'Correção de cadastros.',
      'Revisão integral da operação.',
      'Simulação financeira completa.',
    ],
    cta: 'Quero o Diagnóstico Essencial',
    contextoWhatsApp: 'planoEssencial',
  },
  {
    id: 'completo',
    nome: 'Diagnóstico Completo Reforma 2027',
    preco: 'R$ 2.200',
    precoDetalhe: 'valor único',
    resumo:
      'Análise aprofundada de cadastros, documentos fiscais e tributos, com mapa de riscos, estimativa de impactos e plano de ação para a transição.',
    problema: 'Cadastro, documentos e tributos sem mapa claro para a transição de 2027.',
    voceSaiCom: 'Mapa de riscos, estimativa de impactos e plano de ação para a Reforma.',
    paraQuemCurto: 'Operações interestaduais, ICMS-ST, DIFAL e créditos de PIS/COFINS.',
    indicadoPara:
      'Empresas do Lucro Real e Lucro Presumido, indústrias, distribuidoras, atacadistas, varejistas e e-commerces com operações interestaduais.',
    paraQuemE: [
      'Tem operações interestaduais e precisa avaliar ICMS-ST, DIFAL e créditos de PIS/COFINS.',
      'Precisa de mapa de riscos por gravidade e estimativa de impacto em margem e caixa.',
      'Quer um plano de ação com matriz 30/60/90 para a transição de 2027.',
    ],
    paraQuemNaoE: [
      'Opera apenas dentro de um único estado, sem interesse em créditos federais.',
      'Só precisa de um primeiro retrato superficial da operação.',
      'Já tem todo o cadastro fiscal organizado e validado.',
    ],
    prazo: '5 a 7 dias úteis após o recebimento dos arquivos completos.',
    recomendado: true,
    motivoRecomendado:
      'Recomendado para Lucro Real ou Presumido com operação interestadual, ICMS-ST, DIFAL ou créditos a avaliar.',
    inclui: [
      'Análise de até 150 itens críticos.',
      'Um mês de NF-e.',
      'SPED Fiscal.',
      'EFD Contribuições quando aplicável.',
      'Análise de ICMS-ST.',
      'Análise de DIFAL.',
      'Análise de créditos de PIS/COFINS no Lucro Real.',
      'Avaliação de NCM, CEST, CFOP e cClassTrib.',
      'Mapa de riscos por gravidade.',
      'Estimativa de impactos em margem e caixa, com premissas explícitas.',
      'Relatório executivo.',
      'Resumo de uma página.',
      'Matriz de ação 30/60/90 dias.',
      'Explicação aplicada da Reforma Tributária em reunião de até 90 minutos.',
    ],
    naoInclui: [],
    cta: 'Quero o Diagnóstico Completo',
    contextoWhatsApp: 'planoCompleto',
  },
  {
    id: 'correcao-assistida',
    nome: 'Completo + Correção Assistida',
    preco: 'A partir de R$ 3.900',
    precoDetalhe: 'escopo definido após o diagnóstico',
    resumo:
      'Tudo do Diagnóstico Completo, somado a um plano de correção priorizado, orientação à equipe e validação das alterações ao longo de 30 dias.',
    problema: 'Os problemas já foram identificados e falta corrigir com prioridade.',
    voceSaiCom: 'Plano de correção priorizado, orientação à equipe e validação das alterações por 30 dias.',
    paraQuemCurto: 'Quem já sabe onde está o erro e precisa de correção orientada e validada.',
    indicadoPara:
      'Empresas que, além de diagnosticar, precisam estruturar e validar a execução das correções com a própria equipe, contador ou fornecedor de ERP.',
    paraQuemE: [
      'Já identificou problemas nos cadastros e precisa de um plano de correção priorizado.',
      'Precisa que a equipe ou o contador seja orientado e treinado nas novas regras.',
      'Quer regras de cadastro prontas e validação das alterações em até duas rodadas.',
    ],
    paraQuemNaoE: [
      'Espera que a WLF execute as alterações nos sistemas (isso fica com a empresa, contador ou ERP).',
      'Precisa de correção ilimitada ou parametrização ilimitada de ERP.',
      'Quer correção retroativa integral de todos os períodos anteriores.',
    ],
    prazo: 'Definido junto com o plano de correção, após a entrega do diagnóstico.',
    recomendado: false,
    criterioValorFinal:
      'O valor final é definido após o diagnóstico, conforme o volume de itens, as frentes de correção e as rodadas de validação dentro dos 30 dias.',
    inclui: [
      'Tudo do Diagnóstico Completo.',
      'Plano de correção priorizado.',
      'Orientação técnica à equipe.',
      'Treinamento prático da equipe ou contador.',
      'Regras de cadastro prontas para aplicação.',
      'Até duas rodadas de validação pós-correção.',
      'Acompanhamento dentro de uma janela de 30 dias.',
    ],
    naoInclui: [
      'Execução das alterações nos sistemas — a cargo da empresa, contador ou fornecedor do ERP.',
      'Correção ilimitada.',
    ],
    cta: 'Quero a Correção Assistida',
    contextoWhatsApp: 'planoCorrecao',
  },
];

export const condicoesComerciais = [
  {
    titulo: 'Abatimento do Diagnóstico Essencial',
    texto:
      'Os R$ 990 do Diagnóstico Essencial serão integralmente abatidos se houver contratação do Completo ou da Correção Assistida em até 30 dias.',
  },
  {
    titulo: 'Compromisso WLF de Entrega',
    texto:
      'Se o relatório não contemplar o escopo contratado, a complementação será feita sem custo.',
  },
  {
    titulo: 'Sem promessa de economia',
    texto:
      'A WLF não promete economia tributária garantida. Os diagnósticos identificam riscos, oportunidades e impactos estimados, com premissas explícitas.',
  },
  {
    titulo: 'Acompanhamento contínuo',
    texto:
      'Revisão fiscal mensal e Radar da Reforma trimestral são oferecidos sob proposta personalizada, conforme a necessidade da empresa.',
  },
];

export const responsabilidadesCorrecao = {
  wlf: ['Identifica', 'Orienta', 'Prioriza', 'Valida'],
  empresa: [
    'A equipe da empresa, o contador ou o fornecedor do ERP executa as alterações nos sistemas.',
  ],
  aviso: 'Não há oferta de correção ilimitada.',
};

export const foraDoEscopo = [
  'Contabilidade completa.',
  'Folha de pagamento.',
  'Jurídico e contencioso.',
  'Parametrização ilimitada de ERP.',
  'Correção retroativa integral.',
];

export type LinhaComparativa = {
  criterio: string;
  essencial: string | boolean;
  completo: string | boolean;
  correcao: string | boolean;
};

export const tabelaComparativa: LinhaComparativa[] = [
  { criterio: 'Para quem é', essencial: 'Primeiro retrato, com menor investimento', completo: 'Lucro Real ou Presumido com operação interestadual', correcao: 'Quem precisa executar e validar as correções' },
  { criterio: 'Investimento', essencial: 'R$ 990', completo: 'R$ 2.200', correcao: 'A partir de R$ 3.900' },
  { criterio: 'Prazo após o recebimento dos arquivos', essencial: '3 a 5 dias úteis', completo: '5 a 7 dias úteis', correcao: 'Definido com o plano de correção' },
  { criterio: 'Itens analisados', essencial: 'Amostra de até 50 itens', completo: 'Até 150 itens críticos', correcao: 'Até 150 itens críticos' },
  { criterio: 'Leitura de NF-e', essencial: 'Um mês', completo: 'Um mês', correcao: 'Um mês' },
  { criterio: 'SPED Fiscal', essencial: 'Leitura para sinais de risco', completo: true, correcao: true },
  { criterio: 'EFD Contribuições', essencial: false, completo: 'Quando aplicável', correcao: 'Quando aplicável' },
  { criterio: 'ICMS-ST e DIFAL', essencial: false, completo: true, correcao: true },
  { criterio: 'Créditos de PIS/COFINS no Lucro Real', essencial: false, completo: true, correcao: true },
  { criterio: 'NCM, CEST, CFOP e cClassTrib', essencial: 'Sinais iniciais', completo: 'Avaliação', correcao: 'Avaliação + regras prontas para aplicação' },
  { criterio: 'Mapa de riscos por gravidade', essencial: 'Mapa inicial', completo: true, correcao: true },
  { criterio: 'Estimativa de impacto em margem e caixa', essencial: false, completo: 'Com premissas explícitas', correcao: 'Com premissas explícitas' },
  { criterio: 'Relatório executivo', essencial: 'Relatório resumido', completo: true, correcao: true },
  { criterio: 'Resumo de uma página', essencial: false, completo: true, correcao: true },
  { criterio: 'Matriz de ação 30/60/90 dias', essencial: false, completo: true, correcao: true },
  { criterio: 'Reunião de explicação', essencial: '30 minutos, visão geral da Reforma', completo: 'Até 90 minutos, aplicada à operação', correcao: 'Diagnóstico + orientação e treinamento da equipe' },
  { criterio: 'Plano de correção priorizado', essencial: false, completo: false, correcao: true },
  { criterio: 'Regras de cadastro prontas para aplicação', essencial: false, completo: false, correcao: true },
  { criterio: 'Rodadas de validação pós-correção', essencial: false, completo: false, correcao: 'Até duas' },
  { criterio: 'Janela de acompanhamento', essencial: false, completo: false, correcao: '30 dias' },
];

export const perguntasPlanos = [
  {
    pergunta: 'Qual plano faz mais sentido para a minha empresa?',
    resposta:
      'Depende do objetivo. O Diagnóstico Essencial dá um primeiro retrato com investimento menor. O Diagnóstico Completo Reforma 2027 aprofunda cadastros, tributos e impactos financeiros. A Correção Assistida é indicada quando a empresa já sabe que precisará de apoio para organizar e validar as correções. Na dúvida, converse com a WLF antes de contratar.',
  },
  {
    pergunta: 'O valor do Diagnóstico Essencial é abatido se eu contratar outro plano?',
    resposta:
      'Sim. Os R$ 990 do Diagnóstico Essencial serão integralmente abatidos se houver contratação do Diagnóstico Completo ou da Correção Assistida em até 30 dias.',
  },
  {
    pergunta: 'O prazo começa a contar quando?',
    resposta:
      'Após o recebimento dos arquivos completos definidos no escopo. Arquivos incompletos ou divergentes podem exigir complementação e impactar o prazo.',
  },
  {
    pergunta: 'A WLF executa as correções nos meus sistemas?',
    resposta:
      'Não. A WLF identifica, orienta, prioriza e valida. As alterações nos sistemas são executadas pela equipe da empresa, pelo contador ou pelo fornecedor do ERP. Na Correção Assistida, a WLF orienta e valida até duas rodadas de correção dentro de uma janela de 30 dias.',
  },
  {
    pergunta: 'A WLF garante economia tributária?',
    resposta:
      'Não. Nenhum diagnóstico sério promete economia garantida. Os relatórios apontam riscos, oportunidades e impactos estimados com premissas explícitas, para que a empresa decida com informação.',
  },
  {
    pergunta: 'O que está fora do escopo dos planos?',
    resposta:
      'Contabilidade completa, folha de pagamento, jurídico e contencioso, parametrização ilimitada de ERP e correção retroativa integral. Se a empresa precisar de revisão fiscal mensal ou Radar da Reforma trimestral, isso é oferecido sob proposta personalizada.',
  },
];
