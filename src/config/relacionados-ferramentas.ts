/**
 * Conteúdo relacionado por ferramenta: liga cada ferramenta a materiais já
 * da Central, guias, casos demonstrativos e páginas de apoio.
 * Todos os hrefs são internos e verificados por scripts/check-links.mjs.
 */
export type LinkRelacionadoFerramenta = {
  rotulo: string;
  href: string;
  descricao: string;
};

export const relacionadosPorFerramenta: Record<
  string,
  { titulo: string; links: LinkRelacionadoFerramenta[] }
> = {
  'checklist-reforma-2027': {
    titulo: 'Para interpretar o checklist',
    links: [
      {
        rotulo: 'Central: Departamento fiscal',
        href: '/central-inteligencia-fiscal/departamento-fiscal/',
        descricao: 'Cadastro, documentos e evidências que a rotina fiscal precisa conferir.',
      },
      {
        rotulo: 'Guia de decisões 2027',
        href: '/guias/decisoes-2027/',
        descricao: 'O que decidir, em que ordem e com quais evidências antes da transição.',
      },
      {
        rotulo: 'Caso demonstrativo: NCM e cClassTrib',
        href: '/casos-praticos/classificacao-fiscal-ncm-cclasstrib/',
        descricao: 'Situação fictícia para treinar o raciocínio sobre cadastro de produtos.',
      },
    ],
  },
  'diagnostico-guiado': {
    titulo: 'Para aprofundar o diagnóstico',
    links: [
      {
        rotulo: 'Central: Empresários e gestores',
        href: '/central-inteligencia-fiscal/empresarios-e-gestores/',
        descricao: 'Como tratar a Reforma como decisão de gestão e não só do setor fiscal.',
      },
      {
        rotulo: 'Guia de decisões 2027',
        href: '/guias/decisoes-2027/',
        descricao: 'Cronograma e prioridades para a transição.',
      },
      {
        rotulo: 'Caso demonstrativo: transição CBS e IBS',
        href: '/casos-praticos/transicao-cbs-ibs/',
        descricao: 'Cenário fictício de ano de teste sem conciliação com PIS/Cofins.',
      },
    ],
  },
  'checklist-saude-fiscal': {
    titulo: 'Para ir além do checklist',
    links: [
      {
        rotulo: 'Guia de cadastro fiscal e ERP',
        href: '/guias/cadastro-fiscal/',
        descricao: 'Campos, testes e rotinas de cadastro fiscal antes da Reforma.',
      },
      {
        rotulo: 'Caso demonstrativo: ICMS-ST',
        href: '/casos-praticos/revisao-icms-st/',
        descricao: 'Cenário fictício de substituição tributária em operações interestaduais.',
      },
      {
        rotulo: 'Caso demonstrativo: créditos tributários',
        href: '/casos-praticos/creditos-tributarios/',
        descricao: 'Cenário fictício de conciliação entre compras e apuração.',
      },
    ],
  },
  'calculadora-split-payment': {
    titulo: 'Para entender o split payment',
    links: [
      {
        rotulo: 'Guia do split payment',
        href: '/guias/split-payment/',
        descricao: 'Visão geral, exemplos e impactos no caixa.',
      },
      {
        rotulo: 'Central: Financeiro e controladoria',
        href: '/central-inteligencia-fiscal/financeiro-e-controladoria/',
        descricao: 'Fluxo de caixa, apuração e conciliação na nova lógica de IBS e CBS.',
      },
      {
        rotulo: 'Hub de split payment',
        href: '/hubs/split-payment/',
        descricao: 'Materiais reunidos sobre o tema.',
      },
    ],
  },
  'simulador-cbs-ibs-margem': {
    titulo: 'Para discutir preço e margem',
    links: [
      {
        rotulo: 'Precificação 2027',
        href: '/precificacao-2027/',
        descricao: 'Como formar preço em cenário de transição.',
      },
      {
        rotulo: 'Central: Comercial e precificação',
        href: '/central-inteligencia-fiscal/comercial-e-precificacao/',
        descricao: 'Preço, margem e propostas com cenários e premissas.',
      },
      {
        rotulo: 'Caso demonstrativo: precificação',
        href: '/casos-praticos/precificacao-e-margem/',
        descricao: 'Situação fictícia de margem apertada na transição.',
      },
    ],
  },
  'calculadora-retrabalho-fiscal': {
    titulo: 'Para usar o resultado na conversa',
    links: [
      {
        rotulo: 'Central: Financeiro e controladoria',
        href: '/central-inteligencia-fiscal/financeiro-e-controladoria/',
        descricao: 'Rotina de apuração, conciliação e evidências.',
      },
      {
        rotulo: 'Reforma Tributária: visão geral',
        href: '/reforma-tributaria/',
        descricao: 'Tributos, cronograma e impactos operacionais.',
      },
      {
        rotulo: 'Caso demonstrativo: créditos tributários',
        href: '/casos-praticos/creditos-tributarios/',
        descricao: 'Cenário fictício de divergência entre compras e apuração.',
      },
    ],
  },
  'organizador-documentos': {
    titulo: 'Para preparar a conversa',
    links: [
      {
        rotulo: 'Central: Departamento fiscal',
        href: '/central-inteligencia-fiscal/departamento-fiscal/',
        descricao: 'Quais evidências documentais conferir primeiro.',
      },
      {
        rotulo: 'Caso demonstrativo: parametrização de ERP',
        href: '/casos-praticos/parametrizacao-erp/',
        descricao: 'Cenário fictício de regra tributária padrão aplicada a exceções.',
      },
      {
        rotulo: 'Serviços e planos',
        href: '/servicos-e-planos/',
        descricao: 'Escopo, prazos e valores dos diagnósticos.',
      },
    ],
  },
  'radar-complexidade-operacional': {
    titulo: 'Para cruzar complexidade e operação',
    links: [
      {
        rotulo: 'Central: Compras e fornecedores',
        href: '/central-inteligencia-fiscal/compras-e-fornecedores/',
        descricao: 'O custo de comprar muda quando o crédito passa a ser decisivo.',
      },
      {
        rotulo: 'Caso demonstrativo: DIFAL',
        href: '/casos-praticos/difal-operacoes-interestaduais/',
        descricao: 'Cenário fictício de vendas para consumidor final de outro estado.',
      },
      {
        rotulo: 'Segmentos atendidos',
        href: '/segmentos/',
        descricao: 'Frentes de conferência para indústria, comércio e serviços.',
      },
    ],
  },
  glossario: {
    titulo: 'Para continuar consultando',
    links: [
      {
        rotulo: 'Guia de cadastro fiscal e ERP',
        href: '/guias/cadastro-fiscal/',
        descricao: 'Aplicação prática dos termos de cadastro e classificação.',
      },
      {
        rotulo: 'Reforma Tributária: visão geral',
        href: '/reforma-tributaria/',
        descricao: 'IBS, CBS, cronograma e perguntas frequentes.',
      },
      {
        rotulo: 'Assistente Fiscal',
        href: '/ferramentas/assistente-fiscal/',
        descricao: 'Perguntas respondidas com trechos versionados e fontes.',
      },
    ],
  },
  'checklist-erp-cadastro': {
    titulo: 'Para levar ao fornecedor de ERP',
    links: [
      {
        rotulo: 'Central: TI e ERP',
        href: '/central-inteligencia-fiscal/ti-e-erp/',
        descricao: 'Dados limpos e testes antes da atualização do sistema.',
      },
      {
        rotulo: 'Guia de cadastro fiscal e ERP',
        href: '/guias/cadastro-fiscal/',
        descricao: 'Campos, regras e conferências de cadastro.',
      },
      {
        rotulo: 'Caso demonstrativo: parametrização de ERP',
        href: '/casos-praticos/parametrizacao-erp/',
        descricao: 'Cenário fictício de exceções da operação.',
      },
    ],
  },
  'plano-preparacao-reforma': {
    titulo: 'Para sustentar o plano',
    links: [
      {
        rotulo: 'Central: Empresários e gestores',
        href: '/central-inteligencia-fiscal/empresarios-e-gestores/',
        descricao: 'Prioridades de gestão para a transição.',
      },
      {
        rotulo: 'Calendário tributário',
        href: '/calendario-tributario/',
        descricao: 'Datas e eventos da transição para acompanhar.',
      },
      {
        rotulo: 'Caso demonstrativo: transição CBS e IBS',
        href: '/casos-praticos/transicao-cbs-ibs/',
        descricao: 'Cenário fictício de ano de teste.',
      },
    ],
  },
  'analisador-fiscal': {
    titulo: 'Para interpretar os achados',
    links: [
      {
        rotulo: 'Central: Departamento fiscal',
        href: '/central-inteligencia-fiscal/departamento-fiscal/',
        descricao: 'Cadastro, documentos e evidências da rotina fiscal.',
      },
      {
        rotulo: 'Caso demonstrativo: NCM e cClassTrib',
        href: '/casos-praticos/classificacao-fiscal-ncm-cclasstrib/',
        descricao: 'Cenário fictício de divergência cadastral.',
      },
      {
        rotulo: 'Caso demonstrativo: parametrização de ERP',
        href: '/casos-praticos/parametrizacao-erp/',
        descricao: 'Cenário fictício de regra padrão versus exceções.',
      },
    ],
  },
  'gerador-relatorio': {
    titulo: 'Para transformar o relatório em ação',
    links: [
      {
        rotulo: 'Central: Empresários e gestores',
        href: '/central-inteligencia-fiscal/empresarios-e-gestores/',
        descricao: 'Da leitura à pauta de decisão.',
      },
      {
        rotulo: 'Serviços e planos',
        href: '/servicos-e-planos/',
        descricao: 'Escopo, prazos e valores dos diagnósticos.',
      },
      {
        rotulo: 'Diagnóstico guiado',
        href: '/ferramentas/diagnostico-guiado/',
        descricao: 'Ferramenta de entrada para o relatório executivo.',
      },
    ],
  },
  'dossie-pesquisa': {
    titulo: 'Para conferir as referências reunidas',
    links: [
      {
        rotulo: 'Pesquisa Tributária WLF',
        href: '/ferramentas/assistente-fiscal/',
        descricao: 'Localize novas referências e acrescente fontes públicas ao dossiê.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Confira origem, versão, hash e limitações das tabelas integradas.',
      },
      {
        rotulo: 'Reforma Tributária',
        href: '/reforma-tributaria/',
        descricao: 'Consulte o contexto e os marcos da transição tributária.',
      },
    ],
  },
  'consulta-iss': {
    titulo: 'Para seguir depois da alíquota',
    links: [
      {
        rotulo: 'Diagnóstico Reforma 2027',
        href: '/diagnostico-reforma-2027/',
        descricao: 'O ISS sai de cena na transição: veja como preço, crédito e caixa mudam.',
      },
      {
        rotulo: 'Planos e preços da WLF',
        href: '/servicos-e-planos/',
        descricao: 'Diagnóstico com preço fechado para saber o impacto na sua empresa.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Origem, data e limitações das tabelas oficiais usadas no site.',
      },
    ],
  },
  'consulta-cnae-ibge': {
    titulo: 'Para contextualizar a classificação CNAE',
    links: [
      {
        rotulo: 'Checklist de adequação de ERP e cadastro',
        href: '/ferramentas/checklist-erp-cadastro/',
        descricao: 'Organize os campos e controles do cadastro fiscal da empresa.',
      },
      {
        rotulo: 'Guia de cadastro fiscal',
        href: '/guias/cadastro-fiscal/',
        descricao: 'Entenda a relação entre atividade, cadastro e evidências fiscais.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Consulte a origem e as limitações das referências oficiais da WLF.',
      },
    ],
  },
  'checklist-imposto-seletivo': {
    titulo: 'Para acompanhar a implantação do Imposto Seletivo',
    links: [
      {
        rotulo: 'Reforma Tributária: visão geral',
        href: '/reforma-tributaria/',
        descricao: 'Contexto do Imposto Seletivo, dos tributos e do cronograma de transição.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Confira quais tabelas estão estruturadas e quais ainda dependem de integração.',
      },
      {
        rotulo: 'Checklist de adequação de ERP e cadastro',
        href: '/ferramentas/checklist-erp-cadastro/',
        descricao: 'Organize testes e parametrizações com o fornecedor do ERP.',
      },
    ],
  },
  'calendario-obrigacoes-fiscais': {
    titulo: 'Para planejar o mês fiscal',
    links: [
      {
        rotulo: 'Calendário Tributário da Reforma',
        href: '/calendario-tributario/',
        descricao: 'Marcos da transição 2026–2033, separados dos prazos recorrentes.',
      },
      {
        rotulo: 'Checklist de saúde fiscal',
        href: '/ferramentas/checklist-saude-fiscal/',
        descricao: 'Cadastro, SPED, NF-e e créditos: onde a rotina costuma falhar.',
      },
      {
        rotulo: 'Organizador de documentos',
        href: '/ferramentas/organizador-documentos/',
        descricao: 'Monte a lista do que separar antes de cada fechamento.',
      },
    ],
  },
  'busca-ncm-cclasstrib': {
    titulo: 'Para conferir o cadastro de produtos',
    links: [
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Ato, vigência e limitações das tabelas usadas nesta busca.',
      },
      {
        rotulo: 'Checklist de ERP e cadastro',
        href: '/ferramentas/checklist-erp-cadastro/',
        descricao: 'Campos, regras e testes de NCM, CST e cClassTrib no ERP.',
      },
      {
        rotulo: 'Caso demonstrativo: NCM e cClassTrib',
        href: '/casos-praticos/classificacao-fiscal-ncm-cclasstrib/',
        descricao: 'Situação fictícia para treinar o raciocínio sobre cadastro.',
      },
    ],
  },
  'assistente-fiscal': {
    titulo: 'Para continuar a pesquisa',
    links: [
      {
        rotulo: 'Central de Inteligência Fiscal',
        href: '/central-inteligencia-fiscal/',
        descricao: 'Materiais por departamento com fundamentação e checklist.',
      },
      {
        rotulo: 'Casos demonstrativos',
        href: '/casos-praticos/',
        descricao: 'Sete situações fictícias para treinar o raciocínio.',
      },
      {
        rotulo: 'Radar Tributário',
        href: '/radar-tributario/',
        descricao: 'Publicações oficiais monitoradas e organizadas.',
      },
    ],
  },
};
