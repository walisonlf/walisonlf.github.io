/**
 * Páginas da região — Contagem, Belo Horizonte e Betim.
 *
 * Atendimento 100% online: nenhuma página promete visita presencial nem
 * divulga endereço residencial. Cada cidade tem conteúdo próprio, voltado
 * ao tipo de operação mais comum no atendimento da WLF naquela cidade —
 * não é o mesmo texto com o nome trocado.
 */

export type CidadeRegiao = {
  slug: 'contagem' | 'belo-horizonte' | 'betim';
  nome: string;
  tituloSeo: string;
  descricaoSeo: string;
  eyebrow: string;
  titulo: string;
  lead: string;
  /** Parágrafos de abertura, específicos da cidade. */
  abertura: string[];
  /** Frentes fiscais mais relevantes para operações típicas da cidade. */
  frentes: { icone: string; titulo: string; texto: string }[];
  /** Sinais práticos de que vale diagnosticar agora. */
  sinais: string[];
  /** Ferramentas gratuitas recomendadas para esta cidade. */
  ferramentas: { href: string; rotulo: string; texto: string }[];
  /** Guia aberto relacionado. */
  guia: { href: string; rotulo: string; texto: string };
  perguntas: { pergunta: string; resposta: string }[];
  mensagemWhatsApp: string;
};

export const cidadesRegiao: CidadeRegiao[] = [
  {
    slug: 'contagem',
    nome: 'Contagem',
    tituloSeo: 'Consultoria fiscal em Contagem, online',
    descricaoSeo:
      'Consultoria fiscal 100% online em Contagem/MG: ICMS-ST, DIFAL, créditos, cadastro de produtos e Diagnóstico Reforma 2027 com escopo claro.',
    eyebrow: 'Contagem · atendimento 100% online',
    titulo: 'Consultoria fiscal para empresas de Contagem, sem sair da sua operação.',
    lead: 'Indústrias, distribuidoras e atacadistas de Contagem costumam vender para vários estados com o mesmo cadastro. A WLF lê NF-e, SPED e cadastro de produtos pela internet e devolve um mapa de riscos priorizado — reunião e entrega online, sem visita presencial.',
    abertura: [
      'Em Contagem, o problema fiscal mais comum não é falta de regra: é a regra certa aplicada no cadastro errado. Produto cadastrado uma vez, copiado para dezenas de SKUs e vendido para UFs diferentes carrega o mesmo NCM, CEST e tratamento de ICMS-ST para operações que não são iguais.',
      'O diagnóstico olha exatamente essa distância entre a operação real e o que o sistema emite: amostra de itens críticos, um mês de NF-e, SPED Fiscal e, quando aplicável, EFD Contribuições. O resultado separa fato, hipótese e recomendação, com gravidade e ordem de correção — sem promessa de economia.',
    ],
    frentes: [
      {
        icone: 'layers',
        titulo: 'ICMS-ST em vendas interestaduais',
        texto: 'Conferência de MVA, pauta e tratamento por UF nos itens da amostra, para identificar onde a ST aplicada diverge da operação real.',
      },
      {
        icone: 'database',
        titulo: 'Cadastro de produtos e cClassTrib',
        texto: 'Revisão de NCM, CEST, CFOP e do campo cClassTrib da Reforma nos itens críticos, antes que o erro se multiplique a cada nota.',
      },
      {
        icone: 'wallet',
        titulo: 'Créditos de PIS/COFINS no Lucro Real',
        texto: 'Leitura dos créditos aproveitados e dos que ficam na mesa por documento, classificação ou regra desatualizada.',
      },
      {
        icone: 'scale',
        titulo: 'DIFAL e operações com consumidor final',
        texto: 'Avaliação da partilha nas vendas interestaduais a não contribuinte e do impacto da transição para o IBS no preço.',
      },
    ],
    sinais: [
      'O mesmo produto sai com tratamentos diferentes dependendo de quem emite a nota.',
      'Divergência recorrente entre NF-e, SPED Fiscal e contabilidade no fechamento do mês.',
      'Cadastro de produtos sem revisão desde a implantação do ERP.',
      'Preço de venda interestadual formado sem considerar ST, DIFAL e o IBS da transição.',
    ],
    ferramentas: [
      {
        href: '/ferramentas/checklist-erp-cadastro/',
        rotulo: 'Checklist de ERP e cadastro',
        texto: 'Confira se cadastro e sistema estão prontos para os novos campos da Reforma.',
      },
      {
        href: '/ferramentas/organizador-documentos/',
        rotulo: 'Organizador de documentos',
        texto: 'Monte a lista de XML, SPED e cadastro que o diagnóstico vai pedir.',
      },
      {
        href: '/ferramentas/calculadora-retrabalho-fiscal/',
        rotulo: 'Calculadora de retrabalho fiscal',
        texto: 'Estime quanto as correções de nota e cadastro consomem da equipe.',
      },
    ],
    guia: {
      href: '/guias/cadastro-fiscal/',
      rotulo: 'Guia: cadastro fiscal para IBS e CBS',
      texto: 'NCM, CEST, CFOP e cClassTrib — o que revisar no cadastro antes da transição.',
    },
    perguntas: [
      {
        pergunta: 'A WLF atende presencialmente em Contagem?',
        resposta:
          'Não. O atendimento é 100% online para Contagem e para todo o Brasil: conversa inicial, envio de arquivos, reunião de devolutiva e entregas acontecem pela internet. Isso mantém o custo do diagnóstico no trabalho técnico, não no deslocamento.',
      },
      {
        pergunta: 'Minha empresa vende para outros estados. O diagnóstico cobre isso?',
        resposta:
          'Sim. O Diagnóstico Completo Reforma 2027 foi desenhado para operações interestaduais: analisa ICMS-ST, DIFAL, créditos de PIS/COFINS no Lucro Real e até 150 itens críticos do cadastro.',
      },
      {
        pergunta: 'Preciso parar a operação para enviar os arquivos?',
        resposta:
          'Não. Os arquivos são exportações que o seu ERP ou o contador já geram: um mês de NF-e, SPED Fiscal, EFD Contribuições quando aplicável e a relação de itens. A lista exata é fechada na conversa inicial, conforme o plano.',
      },
    ],
    mensagemWhatsApp:
      'Olá! Minha empresa fica em Contagem e vi a página da região no site da WLF. Gostaria de entender o diagnóstico fiscal online para a minha operação.',
  },
  {
    slug: 'belo-horizonte',
    nome: 'Belo Horizonte',
    tituloSeo: 'Consultoria fiscal em Belo Horizonte',
    descricaoSeo:
      'Consultoria fiscal 100% online em Belo Horizonte/MG: serviços, comércio e e-commerce na transição do ISS e do ICMS para IBS/CBS.',
    eyebrow: 'Belo Horizonte · atendimento 100% online',
    titulo: 'Consultoria fiscal para empresas de Belo Horizonte na virada do ISS e do ICMS.',
    lead: 'Prestadoras de serviço, comércios e e-commerces da capital vão conviver com ISS, ICMS, IBS e CBS ao mesmo tempo durante a transição. A WLF ajuda a mapear onde cada tributo incide hoje e o que muda no preço, no contrato e no caixa — tudo online.',
    abertura: [
      'Em Belo Horizonte, muita empresa mistura receita de serviço e de mercadoria no mesmo CNPJ: vende o produto, instala, presta suporte. Na transição, essa mistura deixa de ser detalhe contábil e vira decisão de preço, porque ISS e ICMS serão substituídos gradualmente pelo IBS, e PIS/COFINS pela CBS.',
      'O diagnóstico separa essas frentes na prática: quais receitas são serviço, quais são mercadoria, como o cadastro e os contratos tratam cada uma e onde o crédito da nova sistemática pode ser aproveitado. A entrega é um relatório executivo com matriz de ação 30/60/90 dias, discutido em reunião online de até 90 minutos no plano Completo.',
    ],
    frentes: [
      {
        icone: 'scale',
        titulo: 'Serviço e mercadoria no mesmo CNPJ',
        texto: 'Separação das receitas e dos documentos de cada frente, para a transição ISS/ICMS → IBS não distorcer preço nem crédito.',
      },
      {
        icone: 'chart',
        titulo: 'Preço e margem com IBS/CBS',
        texto: 'Estimativa de impacto em margem e caixa com premissas explícitas, incluindo o efeito do split payment no recebimento.',
      },
      {
        icone: 'file-text',
        titulo: 'Contratos de prestação continuada',
        texto: 'Leitura dos contratos vigentes à luz da nova tributação: cláusula de preço, reajuste e repasse durante a transição.',
      },
      {
        icone: 'search',
        titulo: 'Vendas online e DIFAL',
        texto: 'Conferência do DIFAL nas vendas interestaduais a consumidor final e da preparação do checkout para o IBS.',
      },
    ],
    sinais: [
      'Contratos longos sem cláusula de revisão tributária para a transição.',
      'Preço formado com a carga atual, sem simular IBS/CBS e split payment.',
      'Receita de serviço e de mercadoria misturadas no mesmo cadastro e na mesma nota.',
      'Marketplace e loja própria com tratamentos fiscais diferentes para o mesmo produto.',
    ],
    ferramentas: [
      {
        href: '/ferramentas/simulador-cbs-ibs-margem/',
        rotulo: 'Simulador CBS/IBS e margem',
        texto: 'Teste o efeito da nova carga sobre preço e margem da sua operação.',
      },
      {
        href: '/ferramentas/calculadora-split-payment/',
        rotulo: 'Calculadora de split payment',
        texto: 'Estime o impacto da retenção na fonte sobre o capital de giro.',
      },
      {
        href: '/ferramentas/checklist-reforma-2027/',
        rotulo: 'Checklist Reforma 2027',
        texto: 'Organize os pontos de preparação antes da conversa com a WLF.',
      },
    ],
    guia: {
      href: '/guias/split-payment/',
      rotulo: 'Guia: split payment no caixa',
      texto: 'Como a retenção na fonte afeta o capital de giro e o que planejar desde já.',
    },
    perguntas: [
      {
        pergunta: 'O atendimento para Belo Horizonte é presencial?',
        resposta:
          'Não. A WLF atende 100% online: conversa inicial por WhatsApp ou vídeo, arquivos enviados pela internet e devolutiva em reunião online. Empresas da capital e de qualquer estado seguem o mesmo processo, com o mesmo escopo e prazo.',
      },
      {
        pergunta: 'Sou prestador de serviço. A Reforma me afeta mesmo sem vender mercadoria?',
        resposta:
          'Sim. O ISS será substituído gradualmente pelo IBS e PIS/COFINS pela CBS, com crédito amplo na nova sistemática. Contratos, preço e cadastro de serviços precisam ser revistos antes da virada, não depois.',
      },
      {
        pergunta: 'Vocês fazem a contabilidade mensal da empresa?',
        resposta:
          'Não. A WLF é consultoria fiscal e tributária: diagnóstico, mapa de riscos, plano de ação e orientação à equipe ou ao contador. Contabilidade completa e folha de pagamento ficam fora do escopo.',
      },
    ],
    mensagemWhatsApp:
      'Olá! Minha empresa fica em Belo Horizonte e vi a página da região no site da WLF. Gostaria de entender como a Reforma afeta preço, contratos e caixa da minha operação.',
  },
  {
    slug: 'betim',
    nome: 'Betim',
    tituloSeo: 'Consultoria fiscal em Betim, online',
    descricaoSeo:
      'Consultoria fiscal 100% online para indústrias e fornecedores de Betim/MG: créditos, benefícios, ICMS-ST, cadastro e preparação do ERP para IBS/CBS.',
    eyebrow: 'Betim · atendimento 100% online',
    titulo: 'Consultoria fiscal para a indústria e a cadeia de fornecedores de Betim.',
    lead: 'Quem produz ou fornece para grandes cadeias em Betim vive de crédito bem aproveitado, benefício bem documentado e cadastro que o cliente aceita sem retrabalho. A WLF revisa esses pontos nos documentos e no ERP, com entrega e reunião online.',
    abertura: [
      'Na cadeia industrial de Betim, o fiscal aparece em dois lugares: no crédito da compra de insumos e na nota que o cliente grande confere item a item. Cadastro divergente, benefício aplicado sem lastro documental ou ST tratada no improviso viram glosa, devolução de nota e atraso de pagamento.',
      'O diagnóstico lê um mês de NF-e, SPED Fiscal e EFD Contribuições (quando aplicável) e avalia até 150 itens críticos: NCM, CEST, CFOP, cClassTrib, ICMS-ST, DIFAL e créditos de PIS/COFINS no Lucro Real. Se a empresa quiser, a Correção Assistida orienta a equipe e valida até duas rodadas de correção em uma janela de 30 dias — a execução nos sistemas continua com a empresa, o contador ou o fornecedor do ERP.',
    ],
    frentes: [
      {
        icone: 'wallet',
        titulo: 'Créditos de insumos no Lucro Real',
        texto: 'Conferência dos créditos de PIS/COFINS e ICMS sobre compras, com identificação do que se perde por documento ou classificação.',
      },
      {
        icone: 'shield',
        titulo: 'Benefícios fiscais documentados',
        texto: 'Revisão de como o benefício é aplicado na nota e na escrituração, para sustentar a posição numa fiscalização ou auditoria do cliente.',
      },
      {
        icone: 'database',
        titulo: 'Cadastro aceito pela cadeia',
        texto: 'Itens críticos revisados contra o que grandes compradores conferem: classificação, origem, CST e os novos campos da Reforma.',
      },
      {
        icone: 'refresh',
        titulo: 'ERP preparado para IBS/CBS',
        texto: 'Roteiro do que parametrizar e testar no sistema antes da transição, com regras de cadastro prontas para aplicação na Correção Assistida.',
      },
    ],
    sinais: [
      'Nota devolvida ou pagamento retido por divergência de cadastro com o cliente.',
      'Crédito de insumo aproveitado sem conferência periódica da classificação.',
      'Benefício fiscal aplicado do mesmo jeito há anos, sem revisão documental.',
      'ERP sem os campos da Reforma testados em ambiente de homologação.',
    ],
    ferramentas: [
      {
        href: '/ferramentas/analisador-fiscal/',
        rotulo: 'Analisador fiscal local',
        texto: 'Verifique a estrutura dos seus XML e SPED no próprio navegador, sem enviar dados.',
      },
      {
        href: '/ferramentas/diagnostico-guiado/',
        rotulo: 'Diagnóstico guiado gratuito',
        texto: 'Um primeiro mapa de exposição da operação em sete dimensões.',
      },
      {
        href: '/ferramentas/checklist-saude-fiscal/',
        rotulo: 'Checklist de saúde fiscal',
        texto: 'Pontos de atenção da rotina fiscal antes de aprofundar a análise.',
      },
    ],
    guia: {
      href: '/guias/decisoes-2027/',
      rotulo: 'Guia de decisões para a Reforma 2027',
      texto: 'O que o gestor precisa decidir sobre cadastro, preço, caixa e sistemas.',
    },
    perguntas: [
      {
        pergunta: 'A WLF visita a planta em Betim?',
        resposta:
          'Não. O trabalho é 100% online, inclusive para a indústria: os arquivos são exportações do ERP, a análise é documental e a devolutiva é em reunião online. Quando há Correção Assistida, a WLF orienta e valida; quem executa no sistema é a equipe, o contador ou o fornecedor do ERP.',
      },
      {
        pergunta: 'O diagnóstico serve para quem fornece para grandes empresas?',
        resposta:
          'Sim. Além dos tributos, o relatório aponta divergências de cadastro e de documento que costumam gerar devolução de nota e retrabalho com o cliente, com prioridades na matriz 30/60/90 dias.',
      },
      {
        pergunta: 'Em quanto tempo recebo o relatório?',
        resposta:
          'No Diagnóstico Completo Reforma 2027, de 5 a 7 dias úteis após o recebimento dos arquivos completos. No Essencial, de 3 a 5 dias úteis. Arquivos incompletos ou divergentes podem exigir complementação e impactar o prazo.',
      },
    ],
    mensagemWhatsApp:
      'Olá! Minha empresa fica em Betim e vi a página da região no site da WLF. Gostaria de entender o diagnóstico fiscal online para a minha operação industrial.',
  },
];

export function cidadePorSlug(slug: string): CidadeRegiao | undefined {
  return cidadesRegiao.find((cidade) => cidade.slug === slug);
}
