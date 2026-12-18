export type ItemNavegacao = {
  rotulo: string;
  href: string;
  descricao?: string;
};

export type GrupoNavegacao = {
  rotulo: string;
  href?: string;
  itens?: ItemNavegacao[];
};

export const navegacaoPrincipal: GrupoNavegacao[] = [
  { rotulo: 'Central Fiscal', href: '/central-fiscal' },
  { rotulo: 'Consultoria', href: '/consultoria-fiscal' },
  { rotulo: 'Reforma Tributária', href: '/reforma-tributaria' },
  {
    rotulo: 'Ferramentas',
    itens: [
      {
        rotulo: 'Pesquisa e análise fiscal',
        href: '/ferramentas/assistente-fiscal',
        descricao: 'Consulte a base WLF e localize referências públicas com autorização.'
      },
      {
        rotulo: 'Dossiê de pesquisa',
        href: '/ferramentas/dossie-pesquisa',
        descricao: 'Reúna fontes públicas e trechos selecionados em um documento local.'
      },
      {
        rotulo: 'Todas as ferramentas',
        href: '/ferramentas',
        descricao: 'Checklists, simuladores e organizadores gratuitos.',
      },
      {
        rotulo: 'Diagnóstico guiado',
        href: '/ferramentas/diagnostico-guiado',
        descricao: 'Um primeiro mapa de exposição da operação.',
      },
      {
        rotulo: 'Checklist Reforma 2027',
        href: '/ferramentas/checklist-reforma-2027',
        descricao: 'Organize os pontos de preparação.',
      },
      {
        rotulo: 'Calculadora Split Payment',
        href: '/ferramentas/calculadora-split-payment',
        descricao: 'Simule o possível efeito no capital de giro.',
      },
    ],
  },
  {
    rotulo: 'Conteúdo',
    itens: [
      {
        rotulo: 'Radar Tributário',
        href: '/radar-tributario',
        descricao: 'Publicações oficiais e análises identificadas separadamente.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas',
        descricao: 'Proveniência, versão, hash e limitações das tabelas fiscais usadas.',
      },
      {
        rotulo: 'Central de Inteligência Fiscal',
        href: '/central-inteligencia-fiscal',
        descricao: 'Materiais organizados por departamento.',
      },
      {
        rotulo: 'Guias abertos',
        href: '/guias',
        descricao: 'Conteúdo prático, sem cadastro.',
      },
      {
        rotulo: 'Calendário Tributário',
        href: '/calendario-tributario',
        descricao: 'Datas e marcos da transição.',
      },
      {
        rotulo: 'Casos práticos',
        href: '/casos-praticos',
        descricao: 'Situações fictícias para estudo.',
      },
      {
        rotulo: 'Glossário fiscal',
        href: '/ferramentas/glossario',
        descricao: 'Termos e conceitos fiscais.',
      },
    ],
  },
  { rotulo: 'Sobre', href: '/sobre' },
];

export const navegacaoRodape: { titulo: string; itens: ItemNavegacao[] }[] = [
  {
    titulo: 'Soluções',
    itens: [
      { rotulo: 'Consultoria Fiscal', href: '/consultoria-fiscal' },
      { rotulo: 'Reforma Tributária', href: '/reforma-tributaria' },
      { rotulo: 'Precificação 2027', href: '/precificacao-2027' },
      { rotulo: 'Método WLF', href: '/metodo-wlf' },
      { rotulo: 'Serviços e Planos', href: '/servicos-e-planos' },
    ],
  },
  {
    titulo: 'Inteligência fiscal',
    itens: [
      { rotulo: 'Central de Inteligência Fiscal', href: '/central-inteligencia-fiscal' },
      { rotulo: 'Casos práticos demonstrativos', href: '/casos-praticos' },
      { rotulo: 'Ferramentas fiscais', href: '/ferramentas' },
      { rotulo: 'Pesquisa Tributária', href: '/ferramentas/assistente-fiscal' },
      { rotulo: 'Dossiê de Pesquisa', href: '/ferramentas/dossie-pesquisa' },
      { rotulo: 'Diagnóstico guiado', href: '/ferramentas/diagnostico-guiado' },
      { rotulo: 'Guias abertos', href: '/guias' },
      { rotulo: 'Hubs temáticos', href: '/hubs' },
      { rotulo: 'Segmentos', href: '/segmentos' },
      { rotulo: 'Radar Tributário', href: '/radar-tributario' },
      { rotulo: 'Fontes e tabelas oficiais', href: '/fontes-e-tabelas' },
      { rotulo: 'Calendário tributário', href: '/calendario-tributario' },
      { rotulo: 'Glossário fiscal', href: '/ferramentas/glossario' },
      { rotulo: 'Checklist Reforma 2027', href: '/ferramentas/checklist-reforma-2027' },
    ],
  },
  {
    titulo: 'Institucional',
    itens: [
      { rotulo: 'Sobre a WLF', href: '/sobre' },
      { rotulo: 'Contato', href: '/contato' },
      { rotulo: 'Política de Privacidade', href: '/politica-de-privacidade' },
      { rotulo: 'Termos de Uso', href: '/termos-de-uso' },
    ],
  },
];
