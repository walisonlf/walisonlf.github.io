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

// Menu enxuto (auditoria 22/12/2026, M1): caminho principal na frente —
// Consultoria, Ferramentas e Radar — e o restante agrupado em Conteúdo.
// Nenhuma página saiu do ar; itens fora do menu seguem acessíveis pelas
// páginas de Ferramentas/Conteúdo e pelo rodapé.
export const navegacaoPrincipal: GrupoNavegacao[] = [
  { rotulo: 'Diagnóstico Reforma 2027', href: '/diagnostico-reforma-2027/' },
  { rotulo: 'Consultoria', href: '/consultoria-fiscal/' },
  { rotulo: 'Pesquisa Tributária', href: '/ferramentas/assistente-fiscal/' },
  {
    rotulo: 'Ferramentas',
    itens: [
      {
        rotulo: 'Todas as ferramentas',
        href: '/ferramentas/',
        descricao: 'Checklists, simuladores e organizadores gratuitos.',
      },
      {
        rotulo: 'Diagnósticos gratuitos',
        href: '/ferramentas/#diagnosticos',
        descricao: 'Entrada única: diagnóstico guiado e checklists reunidos, escolha pela pergunta.',
      },
      {
        rotulo: 'Checklist gratuito da Reforma',
        href: '/checklist-reforma-gratuito/',
        descricao: 'Roteiro aberto para ler, imprimir e receber pelo e-mail.',
      },
    ],
  },
  { rotulo: 'Radar Tributário', href: '/radar-tributario/' },
  {
    rotulo: 'Conteúdo',
    itens: [
      {
        rotulo: 'Reforma Tributária',
        href: '/reforma-tributaria/',
        descricao: 'IBS, CBS e Imposto Seletivo: o que muda e quando.',
      },
      {
        rotulo: 'Guias abertos',
        href: '/guias/',
        descricao: 'Conteúdo prático, sem cadastro.',
      },
      {
        rotulo: 'Inteligência fiscal',
        href: '/central-inteligencia-fiscal/',
        descricao: 'Materiais por departamento: fiscal, financeiro, comercial, compras e TI/ERP.',
      },
      {
        rotulo: 'Datas da Reforma (calendário)',
        href: '/calendario-tributario/',
        descricao: 'Datas e marcos da transição.',
      },
      {
        rotulo: 'Fontes e tabelas oficiais',
        href: '/fontes-e-tabelas/',
        descricao: 'Proveniência, versão, hash e limitações das tabelas fiscais usadas.',
      },
      {
        rotulo: 'Casos práticos',
        href: '/casos-praticos/',
        descricao: 'Situações fictícias para estudo.',
      },
    ],
  },
  { rotulo: 'Sobre', href: '/sobre/' },
];

export const navegacaoRodape: { titulo: string; itens: ItemNavegacao[] }[] = [
  {
    titulo: 'Soluções',
    itens: [
      { rotulo: 'Consultoria Fiscal', href: '/consultoria-fiscal/' },
      { rotulo: 'Reforma Tributária', href: '/reforma-tributaria/' },
      { rotulo: 'Precificação 2027', href: '/precificacao-2027/' },
      { rotulo: 'Método WLF', href: '/metodo-wlf/' },
      { rotulo: 'Serviços e Planos', href: '/servicos-e-planos/' },
      { rotulo: 'Diagnóstico Reforma 2027', href: '/diagnostico-reforma-2027/' },
      { rotulo: 'Região: Contagem, BH e Betim', href: '/regiao/' },
    ],
  },
  {
    // Coluna enxuta (M1): só os atalhos mais usados. As demais páginas
    // (casos, dossiê, hubs, segmentos, glossário, checklist) seguem no ar e
    // acessíveis pelo menu e pelas páginas de Ferramentas/Conteúdo.
    titulo: 'Ferramentas e conteúdo',
    itens: [
      { rotulo: 'Ferramentas fiscais', href: '/ferramentas/' },
      { rotulo: 'Pesquisa Tributária', href: '/ferramentas/assistente-fiscal/' },
      { rotulo: 'Diagnóstico guiado', href: '/ferramentas/diagnostico-guiado/' },
      { rotulo: 'Checklist gratuito da Reforma', href: '/checklist-reforma-gratuito/' },
      { rotulo: 'Radar Tributário', href: '/radar-tributario/' },
      { rotulo: 'Guias abertos', href: '/guias/' },
      { rotulo: 'Fontes e tabelas oficiais', href: '/fontes-e-tabelas/' },
      { rotulo: 'Datas da Reforma (calendário)', href: '/calendario-tributario/' },
      { rotulo: 'Simulador IBS/CBS (margem e preço)', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    ],
  },
  {
    titulo: 'Institucional',
    itens: [
      { rotulo: 'Sobre a WLF', href: '/sobre/' },
      { rotulo: 'Autor e responsável técnico', href: '/autor/' },
      { rotulo: 'Política editorial e correções', href: '/politica-editorial/' },
      { rotulo: 'Contato', href: '/contato/' },
      { rotulo: 'Parceria comercial', href: '/parceiro-comercial/' },
      { rotulo: 'Política de Privacidade', href: '/politica-de-privacidade/' },
      { rotulo: 'Termos de Uso', href: '/termos-de-uso/' },
    ],
  },
];
