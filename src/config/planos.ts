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
  situacaoEscolha: string;
  entregasDono: [string, string, string];
  notaCard?: string;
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
    problema: 'Você não sabe se está pagando imposto a mais ou correndo risco de multa.',
    voceSaiCom: 'Um primeiro retrato: onde estão os sinais de problema e o que olhar primeiro.',
    paraQuemCurto: 'Para quem quer uma primeira checagem gastando menos.',
    situacaoEscolha: 'Quero uma primeira checagem gastando menos',
    entregasDono: [
      'Um primeiro retrato de onde estão os sinais de problema.',
      'Até 50 produtos que mais vendem conferidos no cadastro.',
      'O que olhar primeiro, explicado em reunião de 30 minutos.',
    ],
    notaCard: 'Se subir de plano em até 30 dias, os R$ 990 são abatidos.',
    indicadoPara:
      'Empresas que querem um ponto de partida objetivo antes de investir em uma revisão mais profunda.',
    paraQuemE: [
      'Quer entender o tamanho da exposição fiscal antes de decidir.',
      'Tem poucos cadastros para revisar ou está começando a se organizar.',
      'Precisa mostrar para sócio ou contador onde está o problema.',
    ],
    paraQuemNaoE: [
      'Já sabe exatamente quais cadastros precisam ser corrigidos.',
      'Precisa de revisão integral da operação ou simulação financeira completa.',
      'Quer que a WLF execute as alterações nos sistemas.',
    ],
    prazo: '3 a 5 dias úteis após o recebimento dos arquivos completos.',
    recomendado: false,
    inclui: [
      'Até 50 produtos do seu cadastro — começando pelos que mais vendem.',
      'Olhamos um mês das suas notas e dos arquivos que seu contador já gera.',
      'Lista inicial dos problemas encontrados.',
      'Resumo simples do que foi achado.',
      'Reunião de 30 minutos: o que a Reforma muda para uma empresa como a sua e o que olhar primeiro.',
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
      'O plano central da Reforma: efeito estimado em preço, margem e caixa, cadastro pronto ou não para IBS e CBS, e a lista do que corrigir em 30, 60 e 90 dias — com os outros problemas conferidos junto.',
    problema: 'Você vende para outros estados e não sabe como ficam preço, cadastro e caixa em 2027.',
    voceSaiCom: 'Problemas por ordem de importância, efeito estimado no preço e no caixa e o que corrigir primeiro.',
    paraQuemCurto: 'Para Lucro Real ou Presumido que vende para outros estados e quer saber o impacto da Reforma.',
    situacaoEscolha: 'Quero saber o impacto da Reforma na minha empresa',
    entregasDono: [
      'Quanto a Reforma pode mexer no preço e no caixa, com as contas mostradas.',
      'Quais cadastros e créditos estão errados ou em risco.',
      'O que corrigir primeiro, em lista de 30, 60 e 90 dias.',
    ],
    indicadoPara:
      'Empresas do Lucro Real e Lucro Presumido, indústrias, distribuidoras, atacadistas, varejistas e e-commerces com operações interestaduais.',
    paraQuemE: [
      'Tem operações interestaduais e precisa avaliar ICMS-ST, DIFAL e créditos de PIS/COFINS.',
      'Precisa de mapa de riscos por gravidade e estimativa de impacto em margem e caixa.',
      'Quer a lista do que corrigir em 30, 60 e 90 dias, com responsável.',
    ],
    paraQuemNaoE: [
      'Opera apenas dentro de um único estado, sem interesse em créditos federais.',
      'Só precisa de um primeiro retrato superficial da operação.',
      'Já tem todo o cadastro fiscal organizado e validado.',
    ],
    prazo: '5 a 7 dias úteis após o recebimento dos arquivos completos.',
    recomendado: true,
    motivoRecomendado:
      'Plano central para Lucro Real ou Presumido: impacto da Reforma em preço, crédito e caixa, com operação interestadual, ICMS-ST, DIFAL e créditos conferidos junto.',
    inclui: [
      'Efeito estimado da Reforma no preço, na margem e no caixa, com as contas mostradas e premissas explícitas.',
      'Cadastro pronto ou não para IBS e CBS, produto a produto nos itens que mais vendem e nos mais arriscados.',
      'Problemas separados do mais grave ao menor — Reforma primeiro, os de hoje conferidos junto.',
      'Lista do que corrigir em 30, 60 e 90 dias, com responsável.',
      'Relatório explicado em linguagem simples e resumo de uma página.',
      'Explicação aplicada da Reforma Tributária em reunião de até 90 minutos.',
      'Detalhe técnico conferido: até 150 produtos do cadastro, um mês de notas fiscais, arquivos que seu contador já gera (SPED Fiscal e, quando houver, EFD Contribuições), ICMS-ST, DIFAL, créditos de PIS/COFINS no Lucro Real e os códigos que definem o imposto de cada produto (NCM, CEST, CFOP e o código novo da Reforma, o cClassTrib).',
    ],
    naoInclui: [],
    cta: 'Quero o Diagnóstico Completo',
    contextoWhatsApp: 'planoCompleto',
  },
  {
    id: 'correcao-assistida',
    nome: 'Completo + Correção Assistida',
    preco: 'A partir de R$ 3.900',
    precoDetalhe: 'valor final após o diagnóstico',
    resumo:
      'Tudo do Diagnóstico Completo, somado a um plano de correção priorizado, orientação à equipe e validação das alterações ao longo de 30 dias — para chegar em 2027 com cadastro e regras corrigidos e conferidos, não só diagnosticados.',
    problema: 'Você já sabe onde está o problema e quer chegar na virada de 2027 com tudo corrigido e conferido.',
    voceSaiCom: 'Plano de correção priorizado, orientação à equipe e validação das alterações por 30 dias.',
    paraQuemCurto: 'Para quem já sabe o problema e quer corrigir com acompanhamento.',
    situacaoEscolha: 'Já sei o problema e quero corrigir',
    entregasDono: [
      'Tudo do Diagnóstico Completo, sem começar do zero.',
      'Plano de correção e regras de cadastro prontas para sua equipe aplicar.',
      'Orientação à equipe e até duas conferências das correções em 30 dias.',
    ],
    notaCard: 'Valor final fechado por escrito após o diagnóstico, conforme o que será corrigido.',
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
    prazo: 'Janela de acompanhamento de 30 dias; as datas de cada etapa são fechadas por escrito no plano de correção, após a entrega do diagnóstico.',
    recomendado: false,
    criterioValorFinal:
      'O valor final é fechado por escrito antes de começar, conforme quantos produtos e frentes serão corrigidos. Sem conta surpresa depois.',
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

export const pagamento = {
  titulo: 'Como você paga',
  texto:
    'Pix, metade no início e metade na entrega, com nota fiscal. A proposta é fechada por escrito antes de começar: preço, prazo e o que está incluído. Nada começa no escuro.',
};

export const condicoesComerciais = [
  {
    titulo: 'Pagamento por Pix, com nota fiscal',
    texto:
      'Metade no início e metade na entrega, por Pix, com nota fiscal. A proposta é fechada por escrito antes de começar, com preço, prazo, escopo e contrato. Seus arquivos ficam em sigilo: nunca pedimos sua senha nem seu certificado digital.',
  },
  {
    titulo: 'Abatimento do Diagnóstico Essencial',
    texto:
      'Os R$ 990 do Diagnóstico Essencial serão integralmente abatidos se houver contratação do Completo ou da Correção Assistida em até 30 dias.',
  },
  {
    titulo: 'Compromisso WLF de Entrega',
    texto:
      'Se o relatório não contemplar o escopo contratado, a complementação será feita sem custo, com o novo prazo combinado por escrito com você.',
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
  'Ajuste ilimitado no sistema (ERP).',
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
  { criterio: 'Prazo após o recebimento dos arquivos', essencial: '3 a 5 dias úteis', completo: '5 a 7 dias úteis', correcao: 'Janela de 30 dias, datas fechadas por escrito no plano' },
  { criterio: 'Produtos do cadastro conferidos', essencial: 'Até 50 produtos', completo: 'Até 150 produtos', correcao: 'Até 150 produtos' },
  { criterio: 'Leitura de NF-e', essencial: 'Um mês', completo: 'Um mês', correcao: 'Um mês' },
  { criterio: 'SPED Fiscal', essencial: 'Leitura para sinais de risco', completo: true, correcao: true },
  { criterio: 'EFD Contribuições', essencial: false, completo: 'Quando aplicável', correcao: 'Quando aplicável' },
  { criterio: 'ICMS-ST e DIFAL', essencial: false, completo: true, correcao: true },
  { criterio: 'Créditos de PIS/COFINS no Lucro Real', essencial: false, completo: true, correcao: true },
  { criterio: 'NCM, CEST, CFOP e cClassTrib', essencial: 'Sinais iniciais', completo: 'Avaliação', correcao: 'Avaliação + regras prontas para aplicação' },
  { criterio: 'O que você descobre', essencial: 'Sinais de problema e por onde começar', completo: 'Problemas, custo estimado e ordem de correção', correcao: 'O mesmo, com acompanhamento da correção' },
  { criterio: 'Estimativa de impacto em margem e caixa', essencial: false, completo: 'Com premissas explícitas', correcao: 'Com premissas explícitas' },
  { criterio: 'Relatório executivo', essencial: 'Relatório resumido', completo: true, correcao: true },
  { criterio: 'Resumo de uma página', essencial: false, completo: true, correcao: true },
  { criterio: 'Matriz de ação 30/60/90 dias', essencial: false, completo: true, correcao: true },
  { criterio: 'Reunião de explicação', essencial: '30 minutos: o que a Reforma muda para uma empresa como a sua', completo: 'Até 90 minutos, aplicada à operação', correcao: 'Diagnóstico + orientação e treinamento da equipe' },
  { criterio: 'Plano de correção priorizado', essencial: false, completo: false, correcao: true },
  { criterio: 'Regras de cadastro prontas para aplicação', essencial: false, completo: false, correcao: true },
  { criterio: 'Rodadas de validação pós-correção', essencial: false, completo: false, correcao: 'Até duas' },
  { criterio: 'Janela de acompanhamento', essencial: false, completo: false, correcao: '30 dias' },
];

export const perguntasPlanos = [
  {
    pergunta: 'Qual plano faz mais sentido para a minha empresa?',
    resposta:
      'Se a dúvida é a Reforma — preço, crédito, caixa e cadastro em 2027 —, o plano central é o Diagnóstico Completo Reforma 2027 (R$ 2.200). O Essencial (R$ 990) é o primeiro olhar, com investimento menor, e o valor é abatido se você subir de plano em até 30 dias. A Correção Assistida (a partir de R$ 3.900) é para chegar em 2027 com as correções feitas e validadas. Na dúvida, converse com a WLF antes de contratar.',
  },
  {
    pergunta: 'Preciso me preparar agora ou posso esperar 2027?',
    resposta:
      'A data honesta hoje: janeiro e fevereiro de 2027 são o período de teste, a cobrança nova está prevista para 01/03/2027 e ainda pode mudar por decisão do STF; ICMS e ISS reduzem gradualmente até 2033. Preço, cadastro e sistema se preparam antes da virada — deixar para corrigir com a cobrança já valendo é mais apertado e pode gerar documento errado e crédito perdido.',
  },
  {
    pergunta: 'O valor do Diagnóstico Essencial é abatido se eu contratar outro plano?',
    resposta:
      'Sim. Os R$ 990 do Diagnóstico Essencial serão integralmente abatidos se houver contratação do Diagnóstico Completo ou da Correção Assistida em até 30 dias.',
  },
  {
    pergunta: 'Como é o pagamento? Emite nota fiscal?',
    resposta:
      'Sim, com nota fiscal. O pagamento é por Pix: metade no início e metade na entrega. Antes de começar, você recebe a proposta fechada por escrito, com preço, prazo, o que está incluído e contrato — e só começa depois que você aprovar.',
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
