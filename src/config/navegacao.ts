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
  { rotulo: 'Início', href: '/' },
  {
    rotulo: 'Serviços',
    itens: [
      {
        rotulo: 'Consultoria Fiscal',
        href: '/consultoria-fiscal',
        descricao: 'Diagnóstico, riscos e organização fiscal da operação.',
      },
      {
        rotulo: 'Serviços e Planos',
        href: '/servicos-e-planos',
        descricao: 'Escopo, prazos e condições dos diagnósticos.',
      },
      {
        rotulo: 'Reforma Tributária',
        href: '/reforma-tributaria',
        descricao: 'O que muda, quando muda e o que avaliar.',
      },
      {
        rotulo: 'Precificação 2027',
        href: '/precificacao-2027',
        descricao: 'Margem, preço e efeito do Split Payment.',
      },
      {
        rotulo: 'Método WLF',
        href: '/metodo-wlf',
        descricao: 'Levantar, priorizar, decidir e agir.',
      },
      {
        rotulo: 'Segmentos',
        href: '/segmentos',
        descricao: 'Indústria, comércio e serviços.',
      },
    ],
  },
  { rotulo: 'Ferramentas', href: '/ferramentas' },
  {
    rotulo: 'Inteligência Fiscal',
    itens: [
      {
        rotulo: 'Central de Inteligência Fiscal',
        href: '/central-inteligencia-fiscal',
        descricao: 'Materiais por departamento, com fontes, impactos e checklists.',
      },
      {
        rotulo: 'Assistente Fiscal',
        href: '/ferramentas/assistente-fiscal',
        descricao: 'Perguntas sobre o acervo WLF com fontes, data e limites.',
      },
      {
        rotulo: 'Casos práticos demonstrativos',
        href: '/casos-praticos',
        descricao: 'Sete situações fictícias para treinar o raciocínio fiscal.',
      },
      {
        rotulo: 'Radar Tributário',
        href: '/radar-tributario',
        descricao: 'Publicações oficiais filtradas e classificadas.',
      },
      {
        rotulo: 'Calendário Tributário',
        href: '/calendario-tributario',
        descricao: 'Datas e marcos da transição.',
      },
      {
        rotulo: 'Diagnóstico guiado',
        href: '/ferramentas/diagnostico-guiado',
        descricao: 'Mapa de exposição em sete dimensões e relatório executivo.',
      },
      {
        rotulo: 'Guias abertos',
        href: '/guias',
        descricao: 'Materiais práticos e imprimíveis, sem cadastro.',
      },
      {
        rotulo: 'Hubs temáticos',
        href: '/hubs',
        descricao: 'Reforma, Split Payment, NFS-e e cadastro fiscal reunidos.',
      },
      {
        rotulo: 'Glossário fiscal',
        href: '/ferramentas/glossario',
        descricao: 'Vocabulário para ler normas e documentos fiscais.',
      },
    ],
  },
  { rotulo: 'Sobre', href: '/sobre' },
  { rotulo: 'Contato', href: '/contato' },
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
      { rotulo: 'Assistente Fiscal', href: '/ferramentas/assistente-fiscal' },
      { rotulo: 'Diagnóstico guiado', href: '/ferramentas/diagnostico-guiado' },
      { rotulo: 'Guias abertos', href: '/guias' },
      { rotulo: 'Hubs temáticos', href: '/hubs' },
      { rotulo: 'Segmentos', href: '/segmentos' },
      { rotulo: 'Radar Tributário', href: '/radar-tributario' },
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
