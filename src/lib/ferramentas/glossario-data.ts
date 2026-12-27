/**
 * Ferramenta 8 — Glossário da Reforma e termos fiscais.
 * Conteúdo educativo, com data de revisão e fontes oficiais para aprofundamento.
 * Definições não substituem a leitura da legislação e da regulamentação vigente.
 */

export type CategoriaGlossario =
  | 'Reforma Tributária'
  | 'Tributos'
  | 'Cadastro fiscal'
  | 'Documentos fiscais'
  | 'Obrigações'
  | 'Regimes';

export interface TermoGlossario {
  id: string;
  termo: string;
  sigla?: string;
  categoria: CategoriaGlossario;
  definicao: string;
  pratica: string;
  exemplo: string;
  relacao: string;
  fonte?: { rotulo: string; url: string };
}

/** Datas editoriais das páginas próprias de cada termo do glossário. */
export const publicacaoGlossario = '2026-12-22';
export const revisaoGlossario = '2026-12-22';

export const categoriasGlossario: CategoriaGlossario[] = [
  'Reforma Tributária',
  'Tributos',
  'Cadastro fiscal',
  'Documentos fiscais',
  'Obrigações',
  'Regimes',
];

const FONTE_PLANALTO_EC132 = {
  rotulo: 'Planalto — EC 132/2023',
  url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
};
const FONTE_PLANALTO_LC214 = {
  rotulo: 'Planalto — LC 214/2025',
  url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
};
const FONTE_PLANALTO_LC227 = {
  rotulo: 'Planalto — LC 227/2026',
  url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
};
const FONTE_RFB = {
  rotulo: 'Receita Federal',
  url: 'https://www.gov.br/receitafederal/pt-br',
};
const FONTE_NFE = {
  rotulo: 'Portal Nacional da NF-e',
  url: 'https://www.nfe.fazenda.gov.br/',
};
const FONTE_CLASSIFICACAO_TRIBUTARIA = {
  rotulo: 'Portal da Conformidade Fácil — Classificação Tributária IBS/CBS',
  url: 'https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria',
};
const FONTE_PLANALTO_LC190 = {
  rotulo: 'Planalto — LC 190/2022 (DIFAL)',
  url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp190.htm',
};
const FONTE_SPED = {
  rotulo: 'SPED — Receita Federal',
  url: 'http://sped.rfb.gov.br/',
};

export const termosGlossario: TermoGlossario[] = [
  {
    id: 'ec-132',
    termo: 'Emenda Constitucional 132/2023',
    sigla: 'EC 132/2023',
    categoria: 'Reforma Tributária',
    definicao:
      'Emenda à Constituição que instituiu a reforma tributária do consumo no Brasil, criando o IBS, a CBS e o Imposto Seletivo e definindo o período de transição.',
    pratica:
      'É o marco constitucional da reforma. As leis complementares posteriores regulamentam como os tributos funcionam na prática.',
    exemplo:
      'A substituição gradual de ICMS e ISS pelo IBS tem origem nas regras gerais estabelecidas pela EC 132/2023.',
    relacao:
      'Toda empresa que emite documento fiscal, compra, vende ou presta serviço será afetada ao longo da transição.',
    fonte: FONTE_PLANALTO_EC132,
  },
  {
    id: 'lc-214',
    termo: 'Lei Complementar 214/2025',
    sigla: 'LC 214/2025',
    categoria: 'Reforma Tributária',
    definicao:
      'Lei complementar que regulamenta o IBS, a CBS e o Imposto Seletivo, dispondo sobre fatos geradores, bases de cálculo, créditos, regimes específicos e regras de transição.',
    pratica:
      'É a principal referência normativa para adaptar cadastro, ERP, documentos fiscais e precificação. A regulamentação e as notas técnicas complementam suas regras.',
    exemplo:
      'Regras de não cumulatividade, hipóteses de crédito e tratamentos específicos por setor estão detalhadas nessa lei.',
    relacao:
      'A leitura da LC 214/2025 deve orientar o plano de adequação da empresa, junto com a regulamentação e as notas técnicas dos documentos fiscais.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'lc-227',
    termo: 'Lei Complementar 227/2026',
    sigla: 'LC 227/2026',
    categoria: 'Reforma Tributária',
    definicao:
      'Lei complementar publicada em janeiro de 2026 que institui o Comitê Gestor do IBS (CGIBS) e edita normas gerais da reforma tributária do consumo.',
    pratica:
      'Organiza a administração compartilhada do IBS entre estados, Distrito Federal e municípios e complementa o processo administrativo tributário do imposto.',
    exemplo:
      'A estrutura de governança e de arrecadação do IBS passa a observar as regras definidas nessa lei complementar.',
    relacao:
      'Empresas com operações interestaduais e obrigações relacionadas ao IBS devem acompanhar as normas e os procedimentos definidos pelo CGIBS.',
    fonte: FONTE_PLANALTO_LC227,
  },
  {
    id: 'ibs',
    termo: 'Imposto sobre Bens e Serviços',
    sigla: 'IBS',
    categoria: 'Reforma Tributária',
    definicao:
      'Tributo de competência compartilhada entre estados, Distrito Federal e municípios, que substitui gradualmente o ICMS e o ISS e adota o destino como referência para a tributação.',
    pratica:
      'Incide sobre operações com bens e serviços e é não cumulativo, com regras de crédito e tratamentos específicos definidos na LC 214/2025.',
    exemplo:
      'Uma venda interestadual de mercadoria tende a ser tributada no destino, e não mais pela lógica atual do ICMS estadual de origem.',
    relacao:
      'Afeta preço, crédito, cadastro de produtos, regras de emissão e a forma de apurar e recolher o tributo.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'cbs',
    termo: 'Contribuição sobre Bens e Serviços',
    sigla: 'CBS',
    categoria: 'Reforma Tributária',
    definicao:
      'Contribuição federal que substitui o PIS e a COFINS, com incidência sobre operações com bens e serviços e modelo de não cumulatividade.',
    pratica:
      'Em 2026 há fase de teste com alíquota reduzida; a cobrança plena está prevista para 2027, conforme o cronograma da reforma.',
    exemplo:
      'A empresa deixa de apurar PIS e COFINS e passa a apurar CBS, com regras próprias de crédito e de documento fiscal.',
    relacao:
      'Impacta diretamente a apuração federal, o crédito sobre aquisições e a formação de preços.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'imposto-seletivo',
    termo: 'Imposto Seletivo',
    sigla: 'IS',
    categoria: 'Reforma Tributária',
    definicao:
      'Tributo federal previsto na reforma para incidir sobre bens e serviços considerados prejudiciais à saúde ou ao meio ambiente, conforme as hipóteses da LC 214/2025.',
    pratica:
      'Tem lógica diferente da CBS e do IBS e pode afetar produtos específicos, com regras próprias de incidência, base e recolhimento.',
    exemplo:
      'Produtos sujeitos ao Imposto Seletivo podem exigir destaque e controle adicionais no documento fiscal e no ERP.',
    relacao:
      'Empresas que comercializam ou produzem itens alcançados precisam avaliar o novo tributo na precificação e no cadastro.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'split-payment',
    termo: 'Split Payment',
    sigla: 'Pagamento dividido',
    categoria: 'Reforma Tributária',
    definicao:
      'Mecanismo pelo qual o valor dos tributos é segregado no momento do pagamento da operação e destinado ao fisco, antes de chegar ao vendedor.',
    pratica:
      'A implementação depende de regulamentação e de integração entre sistemas de pagamento, instituições financeiras e administrações tributárias. O cronograma é gradual.',
    exemplo:
      'Em uma venda paga por meio eletrônico, parte do valor pode ser retida e recolhida aos entes competentes, com o restante creditado ao vendedor.',
    relacao:
      'Altera o fluxo de caixa, a previsão de recebimentos e a necessidade de capital de giro, especialmente em operações com prazo e volume relevantes.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'cclasstrib',
    termo: 'Classificação tributária do IBS/CBS',
    sigla: 'cClassTrib',
    categoria: 'Cadastro fiscal',
    definicao:
      'Código numérico de seis dígitos, definido na tabela oficial de classificação tributária, usado nos documentos fiscais para identificar o tratamento do IBS e da CBS aplicável ao item.',
    pratica:
      'O código precisa estar alinhado ao produto, à operação e ao tratamento tributário. A definição correta deve ser validada com a legislação e com o fornecedor do ERP.',
    exemplo:
      'Dois produtos com o mesmo NCM podem ter cClassTrib diferente se a operação ou o tratamento tributário aplicável forem distintos.',
    relacao:
      'É um dos pontos mais críticos da adequação de cadastro e ERP: erro de classificação afeta documento, crédito e apuração.',
    fonte: FONTE_CLASSIFICACAO_TRIBUTARIA,
  },
  {
    id: 'cgibs',
    termo: 'Comitê Gestor do IBS',
    sigla: 'CGIBS',
    categoria: 'Reforma Tributária',
    definicao:
      'Entidade criada pela LC 227/2026 para administrar o IBS de forma compartilhada entre estados, Distrito Federal e municípios.',
    pratica:
      'Centraliza regras, arrecadação, processos e sistemas do IBS, com impacto na forma de apurar, declarar e recolher o tributo.',
    exemplo:
      'Obrigações e sistemas do IBS tendem a ser operados em ambiente nacional coordenado pelo CGIBS.',
    relacao:
      'Empresas precisam acompanhar calendário, sistemas e exigências definidos pelo Comitê ao longo da transição.',
    fonte: FONTE_PLANALTO_LC227,
  },
  {
    id: 'nao-cumulatividade',
    termo: 'Não cumulatividade',
    categoria: 'Reforma Tributária',
    definicao:
      'Princípio segundo o qual o imposto pago nas etapas anteriores pode ser compensado nas etapas seguintes, evitando tributação em cascata.',
    pratica:
      'O IBS e a CBS adotam não cumulatividade ampla, com hipóteses de crédito e vedações definidas na legislação.',
    exemplo:
      'A empresa que compra insumos para revenda ou industrialização pode aproveitar crédito do tributo incidente na aquisição, conforme as regras aplicáveis.',
    relacao:
      'Afeta custo, margem e escolha de fornecedores: quem compra de quem não gera crédito pode pagar mais caro na cadeia.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'creditos-tributarios',
    termo: 'Créditos tributários',
    categoria: 'Tributos',
    definicao:
      'Valores de tributos pagos ou destacados em aquisições que podem ser compensados com o tributo devido em operações posteriores, observadas as regras legais.',
    pratica:
      'O crédito depende de documento hábil, da natureza da operação e das hipóteses permitidas. Nem toda compra gera crédito.',
    exemplo:
      'Uma indústria que adquire matéria-prima tributada pode apurar crédito, desde que cumpra os requisitos da legislação.',
    relacao:
      'A empresa deve mapear aquisições com e sem crédito para entender o impacto da reforma em custo e margem.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'transicao',
    termo: 'Transição tributária',
    categoria: 'Reforma Tributária',
    definicao:
      'Período gradual de convivência entre os tributos atuais e os novos tributos, previsto para ocorrer entre 2026 e 2033, conforme o cronograma constitucional e a regulamentação.',
    pratica:
      'Em 2026 há fase de teste; a CBS entra em cobrança plena em 2027; o ICMS e o ISS são reduzidos gradualmente até serem substituídos pelo IBS em 2033.',
    exemplo:
      'Durante a transição, a empresa pode conviver com regras antigas e novas ao mesmo tempo, exigindo controles paralelos.',
    relacao:
      'Cadastro, ERP, documentos, preços e caixa precisam ser preparados para mudanças escalonadas, não para uma virada única.',
    fonte: FONTE_PLANALTO_EC132,
  },
  {
    id: 'cashback',
    termo: 'Cashback tributário',
    categoria: 'Reforma Tributária',
    definicao:
      'Mecanismo previsto na reforma para devolver parte do IBS e da CBS a famílias de baixa renda, conforme critérios e procedimentos definidos na regulamentação.',
    pratica:
      'Não é um desconto automático no preço: envolve cadastro, elegibilidade e operacionalização pelos sistemas oficiais.',
    exemplo:
      'Consumidores elegíveis podem receber devolução de parte do tributo incidente sobre determinados bens e serviços.',
    relacao:
      'Pode influenciar consumo, precificação e comunicação em segmentos com público de baixa renda.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'difal',
    termo: 'Diferencial de Alíquota do ICMS',
    sigla: 'DIFAL',
    categoria: 'Tributos',
    definicao:
      'Diferença entre a alíquota interna do estado de destino e a alíquota interestadual, devida em operações interestaduais destinadas a consumidor final não contribuinte, conforme regras vigentes.',
    pratica:
      'Envolve base de cálculo, partilha entre estados e obrigações acessórias específicas. As regras mudam ao longo da transição para o IBS.',
    exemplo:
      'Uma loja que vende para consumidor final em outro estado precisa calcular e recolher o DIFAL conforme a legislação aplicável.',
    relacao:
      'E-commerce e varejistas com venda interestadual precisam validar cálculo, cadastro e emissão para evitar divergências.',
    fonte: FONTE_PLANALTO_LC190,
  },
  {
    id: 'icms-st',
    termo: 'Substituição tributária do ICMS',
    sigla: 'ICMS-ST',
    categoria: 'Tributos',
    definicao:
      'Regime em que a responsabilidade pelo recolhimento do ICMS de uma cadeia de operações é atribuída a um contribuinte substituto, geralmente o remetente ou importador.',
    pratica:
      'Usa bases e margens próprias, como MVA e pauta fiscal, e exige controle de ressarcimento e de ajustes. A reforma prevê regras de transição específicas.',
    exemplo:
      'Uma indústria recolhe o ICMS-ST devido pelas etapas seguintes da cadeia, e o varejista deve destacar e controlar a operação corretamente.',
    relacao:
      'Distribuidoras, atacadistas, indústrias e varejistas com produtos sujeitos a ST precisam revisar cadastro, regras e saldos na transição.',
    fonte: FONTE_RFB,
  },
  {
    id: 'icms',
    termo: 'ICMS',
    categoria: 'Tributos',
    definicao:
      'Imposto estadual sobre circulação de mercadorias e sobre serviços de transporte interestadual e intermunicipal e de comunicação.',
    pratica:
      'Será reduzido gradualmente a partir de 2029 e substituído pelo IBS até 2033, conforme o cronograma da reforma.',
    exemplo:
      'A venda de mercadoria sujeita a ICMS continuará observando regras estaduais durante a transição.',
    relacao:
      'Empresas com operações interestaduais, benefícios fiscais e ST precisam acompanhar a redução gradual e os ajustes de saldo.',
    fonte: FONTE_PLANALTO_EC132,
  },
  {
    id: 'iss',
    termo: 'ISS',
    categoria: 'Tributos',
    definicao:
      'Imposto municipal sobre serviços de qualquer natureza, com regras próprias de incidência, base de cálculo e local de recolhimento.',
    pratica:
      'Será substituído gradualmente pelo IBS, com regras de transição e de adaptação para prestadores de serviços.',
    exemplo:
      'Um prestador de serviços urbanos continuará emitindo NFS-e e apurando ISS conforme as regras municipais durante a transição.',
    relacao:
      'Prestadores de serviços e empresas com receita mista precisam avaliar o novo desenho da tributação sobre serviços.',
    fonte: FONTE_PLANALTO_EC132,
  },
  {
    id: 'pis-cofins',
    termo: 'PIS e COFINS',
    categoria: 'Tributos',
    definicao:
      'Contribuições federais incidentes sobre receita, com regimes cumulativo e não cumulativo conforme a forma de apuração da empresa.',
    pratica:
      'Serão substituídas pela CBS a partir de 2027, após a fase de teste de 2026.',
    exemplo:
      'Empresas do Lucro Real normalmente apuram PIS/COFINS não cumulativos, com créditos sobre aquisições permitidas.',
    relacao:
      'A substituição pela CBS altera apuração, crédito, preço e a leitura dos documentos fiscais.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'sped',
    termo: 'Sistema Público de Escrituração Digital',
    sigla: 'SPED',
    categoria: 'Obrigações',
    definicao:
      'Conjunto de obrigações e sistemas digitais que integram a escrituração fiscal, contábil e trabalhista das empresas com as administrações tributárias.',
    pratica:
      'Inclui, entre outros, EFD ICMS/IPI, EFD Contribuições, ECD, ECF e eSocial, cada um com leiaute e prazo próprios.',
    exemplo:
      'A empresa transmite mensalmente a EFD ICMS/IPI com os dados de notas, apuração e inventário.',
    relacao:
      'A qualidade do SPED depende do cadastro e da emissão correta dos documentos; é base para diagnósticos e para a transição.',
    fonte: FONTE_SPED,
  },
  {
    id: 'efd',
    termo: 'Escrituração Fiscal Digital',
    sigla: 'EFD',
    categoria: 'Obrigações',
    definicao:
      'Escrituração eletrônica de documentos e apurações fiscais, transmitida em leiaute definido, como a EFD ICMS/IPI e a EFD Contribuições.',
    pratica:
      'Deve refletir fielmente as operações e os documentos emitidos. Divergências entre EFD, NF-e e contabilidade geram risco.',
    exemplo:
      'A EFD Contribuições detalha receitas, custos e créditos de PIS/COFINS no período.',
    relacao:
      'É uma das principais fontes de dados para diagnóstico fiscal e para validar a consistência da operação.',
    fonte: FONTE_SPED,
  },
  {
    id: 'ncm',
    termo: 'Nomenclatura Comum do Mercosul',
    sigla: 'NCM',
    categoria: 'Cadastro fiscal',
    definicao:
      'Código de oito dígitos que classifica mercadorias no Mercosul e orienta o tratamento tributário, aduaneiro e estatístico.',
    pratica:
      'Precisa constar no cadastro de produtos e nos documentos fiscais. A classificação correta exige análise técnica do produto.',
    exemplo:
      'Dois produtos parecidos podem ter NCMs distintos por diferenças de composição, uso ou apresentação.',
    relacao:
      'Erro de NCM pode afetar alíquota, ST, DIFAL, benefícios e classificação para o IBS/CBS.',
    fonte: FONTE_RFB,
  },
  {
    id: 'cest',
    termo: 'Código Especificador da Substituição Tributária',
    sigla: 'CEST',
    categoria: 'Cadastro fiscal',
    definicao:
      'Código de sete dígitos que identifica mercadorias sujeitas à substituição tributária, vinculado ao NCM e às regras de ST.',
    pratica:
      'Deve ser informado quando a operação estiver sujeita ao regime, conforme a legislação aplicável.',
    exemplo:
      'Um produto sujeito a ST tem CEST específico, usado para identificar a regra de substituição no documento fiscal.',
    relacao:
      'Impacta cálculo de ST, cadastro e emissão; erros geram recolhimento indevido ou insuficiente.',
    fonte: FONTE_RFB,
  },
  {
    id: 'cfop',
    termo: 'Código Fiscal de Operações e Prestações',
    sigla: 'CFOP',
    categoria: 'Cadastro fiscal',
    definicao:
      'Código de quatro dígitos que identifica a natureza da operação (entrada ou saída, interna, interestadual ou exterior).',
    pratica:
      'Define a regra fiscal aplicável e deve refletir a operação real, não apenas o tipo de documento.',
    exemplo:
      'Uma venda interna de mercadoria usa CFOP de saída interna; a mesma venda para outro estado usa CFOP interestadual.',
    relacao:
      'CFOP incorreto compromete SPED, crédito, ST, DIFAL e a própria classificação tributária da operação.',
    fonte: FONTE_NFE,
  },
  {
    id: 'cst',
    termo: 'Código de Situação Tributária',
    sigla: 'CST',
    categoria: 'Cadastro fiscal',
    definicao:
      'Código que indica a situação tributária da operação ou do item, como tributado, isento, não tributado ou com substituição.',
    pratica:
      'Precisa estar coerente com o CFOP, com a operação e com a escrituração. Na reforma, novos códigos e campos passam a conviver com os atuais.',
    exemplo:
      'Uma venda tributada e uma venda isenta usam CST diferentes, com efeitos distintos na apuração e no crédito.',
    relacao:
      'É base do cálculo e da escrituração; inconsistência entre CST e operação é uma das divergências mais comuns.',
    fonte: FONTE_NFE,
  },
  {
    id: 'nfe',
    termo: 'Nota Fiscal Eletrônica',
    sigla: 'NF-e',
    categoria: 'Documentos fiscais',
    definicao:
      'Documento fiscal eletrônico que registra operações de circulação de mercadorias, com assinatura digital e autorização da administração tributária.',
    pratica:
      'Precisa ser emitida com dados corretos de produto, NCM, CST, CFOP e tributos. Mudanças de layout acompanham a reforma.',
    exemplo:
      'A venda de mercadoria para outra empresa é documentada por NF-e, com XML armazenado e escriturado.',
    relacao:
      'É a principal fonte de dados fiscais da empresa e o primeiro ponto afetado por novos campos e regras.',
    fonte: FONTE_NFE,
  },
  {
    id: 'nfce',
    termo: 'Nota Fiscal de Consumidor Eletrônica',
    sigla: 'NFC-e',
    categoria: 'Documentos fiscais',
    definicao:
      'Documento fiscal eletrônico usado em vendas ao consumidor final, normalmente no varejo, com regras próprias de emissão e contingência.',
    pratica:
      'Exige integração com PDV e atenção a cancelamentos, devoluções e emissão em contingência.',
    exemplo:
      'Uma loja física emite NFC-e a cada venda ao consumidor, com XML correspondente.',
    relacao:
      'Varejistas e e-commerces precisam testar a emissão com os novos campos e regras da reforma.',
    fonte: FONTE_NFE,
  },
  {
    id: 'nfse',
    termo: 'Nota Fiscal de Serviço Eletrônica',
    sigla: 'NFS-e',
    categoria: 'Documentos fiscais',
    definicao:
      'Documento fiscal eletrônico que registra a prestação de serviços, com padrão nacional em implantação e regras municipais específicas.',
    pratica:
      'Prestadores de serviços devem acompanhar o padrão nacional, os campos obrigatórios e a integração com o sistema municipal.',
    exemplo:
      'Uma consultoria emite NFS-e para documentar seus serviços, com retenções e tributos aplicáveis.',
    relacao:
      'A transição do ISS para o IBS altera a tributação de serviços e os campos dos documentos.',
    fonte: FONTE_NFE,
  },
  {
    id: 'cte',
    termo: 'Conhecimento de Transporte Eletrônico',
    sigla: 'CT-e',
    categoria: 'Documentos fiscais',
    definicao:
      'Documento fiscal eletrônico que registra a prestação de serviços de transporte, com informações de carga, trajeto e tributos.',
    pratica:
      'Deve acompanhar a operação de transporte e ser escriturado corretamente, inclusive em operações interestaduais.',
    exemplo:
      'Uma transportadora emite CT-e para documentar o frete entre a origem e o destino da mercadoria.',
    relacao:
      'Impacta custo de aquisição, crédito e, em alguns casos, a responsabilidade tributária da operação.',
    fonte: FONTE_NFE,
  },
  {
    id: 'mdfe',
    termo: 'Manifesto Eletrônico de Documentos Fiscais',
    sigla: 'MDF-e',
    categoria: 'Documentos fiscais',
    definicao:
      'Documento eletrônico que agrupa documentos fiscais de uma carga transportada, com informações do veículo, motorista e trajeto.',
    pratica:
      'É exigido em operações de transporte com carga, conforme regras aplicáveis, e deve ser encerrado corretamente.',
    exemplo:
      'Uma transportadora emite MDF-e para vincular as NF-e que compõem a carga de uma viagem.',
    relacao:
      'Falhas de MDF-e podem gerar retenção de carga e autuações, além de divergências logísticas.',
    fonte: FONTE_NFE,
  },
  {
    id: 'simples-nacional',
    termo: 'Simples Nacional',
    categoria: 'Regimes',
    definicao:
      'Regime especial unificado de arrecadação de tributos para microempresas e empresas de pequeno porte, com regras próprias de enquadramento e recolhimento.',
    pratica:
      'A reforma prevê tratamento específico para os optantes, com impacto no DAS, nos créditos e na relação com clientes e fornecedores. As condições devem ser acompanhadas na regulamentação.',
    exemplo:
      'Uma empresa do Simples recolhe tributos em guia única, com regras diferenciadas de crédito para seus clientes.',
    relacao:
      'Optantes precisam avaliar preço, crédito e competitividade, além de testar documentos e sistemas com os novos campos.',
    fonte: FONTE_RFB,
  },
  {
    id: 'lucro-real',
    termo: 'Lucro Real',
    categoria: 'Regimes',
    definicao:
      'Regime de apuração do IRPJ e da CSLL com base no lucro efetivo, com controles contábeis e fiscais mais detalhados.',
    pratica:
      'Costuma permitir apuração não cumulativa de PIS/COFINS e exige conciliação entre contabilidade e apuração fiscal.',
    exemplo:
      'Uma indústria no Lucro Real apura créditos de PIS/COFINS sobre aquisições permitidas e mantém controles de estoque e custo.',
    relacao:
      'Na reforma, empresas do Lucro Real tendem a ter papel central no aproveitamento de créditos de CBS e IBS.',
    fonte: FONTE_RFB,
  },
  {
    id: 'lucro-presumido',
    termo: 'Lucro Presumido',
    categoria: 'Regimes',
    definicao:
      'Regime de apuração do IRPJ e da CSLL com base em percentuais presumidos de lucro, conforme a atividade da empresa.',
    pratica:
      'Normalmente apura PIS/COFINS no regime cumulativo, com menor aproveitamento de créditos.',
    exemplo:
      'Uma empresa de serviços no Lucro Presumido apura IRPJ/CSLL sobre base presumida e PIS/COFINS cumulativos.',
    relacao:
      'A mudança para CBS pode alterar a lógica de crédito e de preço, mesmo para empresas que hoje têm poucos créditos.',
    fonte: FONTE_RFB,
  },
  {
    id: 'substituicao-tributaria',
    termo: 'Substituição tributária',
    categoria: 'Tributos',
    definicao:
      'Regime de responsabilidade em que um contribuinte recolhe o tributo no lugar de outro, antecipando a tributação de uma cadeia de operações.',
    pratica:
      'Pode ser progressiva (para frente) ou regressiva (para trás), com regras de base, margem e ressarcimento.',
    exemplo:
      'O fabricante recolhe o ICMS-ST devido pelo varejista, que vende o produto já com o tributo recolhido.',
    relacao:
      'A reforma exige atenção a saldos, ressarcimentos e regras de transição para produtos sujeitos ao regime.',
    fonte: FONTE_RFB,
  },
  {
    id: 'credito-presumido',
    termo: 'Crédito presumido',
    categoria: 'Reforma Tributária',
    definicao:
      'Crédito de IBS ou CBS calculado por um percentual ou regra definida em lei, mesmo quando não houve destaque do tributo na compra — por exemplo, em aquisições de quem não recolhe o tributo no regime normal.',
    pratica:
      'Não é automático nem vale para toda compra: as hipóteses, os percentuais e as condições estão na LC 214/2025 e na regulamentação, e variam conforme o fornecedor e a operação.',
    exemplo:
      'Em hipóteses previstas em lei, a empresa que compra de produtor rural ou de optante pelo Simples Nacional pode ter direito a crédito presumido de CBS/IBS, nos percentuais definidos para o caso.',
    relacao:
      'Afeta o custo real de aquisição e a escolha de fornecedores: comparar preço sem considerar o crédito (presumido ou destacado) distorce a margem.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'regime-especifico',
    termo: 'Regime específico',
    categoria: 'Reforma Tributária',
    definicao:
      'Conjunto de regras próprias de IBS e CBS para setores ou operações que não seguem o modelo geral — como serviços financeiros, planos de saúde, combustíveis e operações imobiliárias, entre os previstos na LC 214/2025.',
    pratica:
      'Cada regime específico define base de cálculo, alíquota, crédito e obrigações do seu jeito. Não dá para aplicar a regra geral da CBS/IBS a um setor com regime próprio sem conferir o capítulo correspondente da lei.',
    exemplo:
      'Uma empresa de serviços financeiros não apura CBS/IBS do mesmo modo que uma loja: ela segue o regime específico do setor, com base e créditos próprios.',
    relacao:
      'Antes de simular preço ou crédito, a empresa precisa confirmar se a sua atividade está no regime geral, em regime específico ou em tratamento diferenciado.',
    fonte: FONTE_PLANALTO_LC214,
  },
  {
    id: 'aliquota-efetiva',
    termo: 'Alíquota efetiva',
    categoria: 'Tributos',
    definicao:
      'Percentual efetivamente pago em relação à base de cálculo ou à receita, considerando créditos, benefícios, reduções e demais ajustes.',
    pratica:
      'É diferente da alíquota nominal e deve ser usada em simulações de margem e de preço.',
    exemplo:
      'Uma empresa pode ter alíquota nominal de 18% de ICMS, mas alíquota efetiva menor por créditos e benefícios.',
    relacao:
      'Usar apenas a alíquota nominal distorce a análise de impacto da reforma e a formação de preços.',
    fonte: FONTE_PLANALTO_LC214,
  },
];

export interface LinkRelacionadoGlossario {
  rotulo: string;
  href: string;
}

const RELACIONADOS_POR_TERMO: Record<string, LinkRelacionadoGlossario[]> = {
  ibs: [
    { rotulo: 'Guia de decisões para a Reforma 2027', href: '/guias/decisoes-2027/' },
    { rotulo: 'Simulador IBS/CBS', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    { rotulo: 'Checklist de prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027/' },
  ],
  cbs: [
    { rotulo: 'Guia de decisões para a Reforma 2027', href: '/guias/decisoes-2027/' },
    { rotulo: 'Simulador IBS/CBS', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    { rotulo: 'Checklist de prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027/' },
  ],
  'imposto-seletivo': [
    { rotulo: 'Checklist do Imposto Seletivo 2027', href: '/ferramentas/checklist-imposto-seletivo/' },
    { rotulo: 'Guia de decisões para a Reforma 2027', href: '/guias/decisoes-2027/' },
  ],
  'split-payment': [
    { rotulo: 'Guia: Split Payment no caixa', href: '/guias/split-payment/' },
    { rotulo: 'Calculadora de split payment no caixa', href: '/ferramentas/calculadora-split-payment/' },
  ],
  cclasstrib: [
    { rotulo: 'Guia: cadastro fiscal para IBS e CBS', href: '/guias/cadastro-fiscal/' },
    { rotulo: 'Checklist de ERP e cadastro', href: '/ferramentas/checklist-erp-cadastro/' },
    { rotulo: 'Analisador fiscal de XML e CSV', href: '/ferramentas/analisador-fiscal/' },
  ],
  'nao-cumulatividade': [
    { rotulo: 'Simulador IBS/CBS', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    { rotulo: 'Guia de decisões para a Reforma 2027', href: '/guias/decisoes-2027/' },
  ],
  'credito-presumido': [
    { rotulo: 'Simulador IBS/CBS', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    { rotulo: 'Checklist de saúde fiscal', href: '/ferramentas/checklist-saude-fiscal/' },
  ],
  'regime-especifico': [
    { rotulo: 'Página da Reforma Tributária', href: '/reforma-tributaria/' },
    { rotulo: 'Diagnóstico guiado da Reforma', href: '/ferramentas/diagnostico-guiado/' },
  ],
};

const RELACIONADOS_POR_CATEGORIA: Record<CategoriaGlossario, LinkRelacionadoGlossario[]> = {
  'Reforma Tributária': [
    { rotulo: 'Página da Reforma Tributária', href: '/reforma-tributaria/' },
    { rotulo: 'Guias abertos da WLF', href: '/guias/' },
    { rotulo: 'Radar Tributário', href: '/radar-tributario/' },
  ],
  Tributos: [
    { rotulo: 'Checklist de saúde fiscal', href: '/ferramentas/checklist-saude-fiscal/' },
    { rotulo: 'Simulador IBS/CBS', href: '/ferramentas/simulador-cbs-ibs-margem/' },
  ],
  'Cadastro fiscal': [
    { rotulo: 'Guia: cadastro fiscal para IBS e CBS', href: '/guias/cadastro-fiscal/' },
    { rotulo: 'Checklist de ERP e cadastro', href: '/ferramentas/checklist-erp-cadastro/' },
  ],
  'Documentos fiscais': [
    { rotulo: 'Analisador fiscal de XML e CSV', href: '/ferramentas/analisador-fiscal/' },
    { rotulo: 'Checklist de ERP e cadastro', href: '/ferramentas/checklist-erp-cadastro/' },
  ],
  Obrigações: [
    { rotulo: 'Checklist de saúde fiscal', href: '/ferramentas/checklist-saude-fiscal/' },
    { rotulo: 'Organizador de documentos', href: '/ferramentas/organizador-documentos/' },
  ],
  Regimes: [
    { rotulo: 'Diagnóstico guiado da Reforma', href: '/ferramentas/diagnostico-guiado/' },
    { rotulo: 'Guia de decisões para a Reforma 2027', href: '/guias/decisoes-2027/' },
  ],
};

/** Guias e ferramentas relacionadas a cada termo (sem duplicar conteúdo). */
export function relacionadosDoTermo(termo: TermoGlossario): LinkRelacionadoGlossario[] {
  return RELACIONADOS_POR_TERMO[termo.id] ?? RELACIONADOS_POR_CATEGORIA[termo.categoria];
}
