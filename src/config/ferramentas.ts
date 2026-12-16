export type Ferramenta = {
  slug: string;
  nome: string;
  nomeCurto: string;
  tituloSeo?: string;
  resumo: string;
  descricao: string;
  icone: IconeNome;
  categoria: 'Reforma' | 'Gestão fiscal' | 'Financeiro' | 'Organização' | 'Referência';
  tempo: string;
  destaque?: boolean;
};

export type IconeNome =
  | 'checklist'
  | 'saude'
  | 'caixa'
  | 'simulador'
  | 'retrabalho'
  | 'documentos'
  | 'radar'
  | 'glossario'
  | 'erp'
  | 'diagnostico';

export const ferramentas: Ferramenta[] = [
  {
    slug: 'checklist-reforma-2027',
    nome: 'Checklist de Prontidão para a Reforma 2027',
    nomeCurto: 'Prontidão para a Reforma 2027',
    resumo:
      'Avalie o quanto sua operação está preparada para cadastros, documentos e créditos na transição para o IBS e a CBS.',
    descricao:
      'Doze blocos de verificação cobrindo cadastro de produtos, NCM, CST, cClassTrib, ERP, NF-e, créditos, precificação, margem, caixa, contabilidade e processos internos.',
    icone: 'checklist',
    categoria: 'Reforma',
    tempo: '6 a 10 minutos',
    destaque: true,
  },
  {
    slug: 'diagnostico-guiado',
    nome: 'Diagnóstico Guiado de Exposição à Reforma Tributária',
    nomeCurto: 'Diagnóstico guiado',
    tituloSeo: 'Diagnóstico guiado da Reforma',
    resumo:
      'Responda sete dimensões de gestão e receba um mapa de exposição, prioridades iniciais, plano sugerido e relatório executivo imprimível.',
    descricao:
      'Autoavaliação orientada por margem, caixa, preço, contratos, sistemas, dados e governança, com pontuação de 0 a 21, leitura por dimensão e integração com planos e WhatsApp.',
    icone: 'diagnostico',
    categoria: 'Reforma',
    tempo: '4 a 6 minutos',
  },
  {
    slug: 'checklist-saude-fiscal',
    nome: 'Checklist de Saúde Fiscal',
    nomeCurto: 'Saúde Fiscal',
    resumo:
      'Uma leitura orientativa de oito frentes da rotina fiscal, com pontuação, indicadores e prioridades de atenção.',
    descricao:
      'Avalia cadastro de produtos, SPED, NF-e, ICMS-ST, DIFAL, créditos, divergências e controles internos.',
    icone: 'saude',
    categoria: 'Gestão fiscal',
    tempo: '5 a 8 minutos',
    destaque: true,
  },
  {
    slug: 'calculadora-split-payment',
    nome: 'Calculadora de Impacto do Split Payment no Caixa',
    nomeCurto: 'Split Payment no caixa',
    resumo:
      'Estime quanto capital de giro pode ficar comprometido com a retenção de tributos no momento do pagamento.',
    descricao:
      'Simulação com premissas editáveis, cenários e análise de sensibilidade sobre receita, vendas B2B e prazo médio de recebimento.',
    icone: 'caixa',
    categoria: 'Financeiro',
    tempo: '3 a 5 minutos',
    destaque: true,
  },
  {
    slug: 'simulador-cbs-ibs-margem',
    nome: 'Simulador Educativo CBS/IBS e Margem',
    nomeCurto: 'CBS/IBS e margem',
    resumo:
      'Compare a margem em dois cenários de carga tributária e veja a variação estimada e o preço necessário para preservar o resultado.',
    descricao:
      'Simulador com valores informados por você. Não calcula imposto devido nem indica regime tributário.',
    icone: 'simulador',
    categoria: 'Financeiro',
    tempo: '4 a 6 minutos',
  },
  {
    slug: 'calculadora-retrabalho-fiscal',
    nome: 'Calculadora de Retrabalho Fiscal',
    nomeCurto: 'Retrabalho fiscal',
    resumo:
      'Transforme horas gastas corrigindo erros fiscais em custo mensal e anual estimado.',
    descricao:
      'Considera horas de retrabalho, custo por hora e número de pessoas envolvidas.',
    icone: 'retrabalho',
    categoria: 'Gestão fiscal',
    tempo: '2 a 3 minutos',
  },
  {
    slug: 'organizador-documentos',
    nome: 'Organizador de Documentos para Diagnóstico',
    nomeCurto: 'Organizador de documentos',
    resumo:
      'Monte a lista de documentos necessários, marque o que já está pronto e imprima o que falta.',
    descricao:
      'Checklist marcável com XML de NF-e, SPED Fiscal, EFD Contribuições, cadastro de produtos, naturezas de operação, regime tributário, ERP e contatos.',
    icone: 'documentos',
    categoria: 'Organização',
    tempo: '3 a 5 minutos',
  },
  {
    slug: 'radar-complexidade-operacional',
    nome: 'Radar de Complexidade Operacional',
    nomeCurto: 'Complexidade operacional',
    resumo:
      'Identifique os fatores da sua operação que mais aumentam a complexidade fiscal.',
    descricao:
      'Avalia estados de venda, SKUs, devoluções, marketplaces, fornecedores, regimes e operações interestaduais.',
    icone: 'radar',
    categoria: 'Gestão fiscal',
    tempo: '3 a 4 minutos',
  },
  {
    slug: 'glossario',
    nome: 'Glossário da Reforma e Termos Fiscais',
    nomeCurto: 'Glossário fiscal',
    resumo:
      'Definições práticas de IBS, CBS, split payment, cClassTrib, DIFAL, ICMS-ST, SPED e outros termos.',
    descricao:
      'Cada termo traz definição, explicação prática, exemplo educativo e relação com a operação da empresa.',
    icone: 'glossario',
    categoria: 'Referência',
    tempo: 'Consulta livre',
  },
  {
    slug: 'checklist-erp-cadastro',
    nome: 'Checklist de Adequação de ERP e Cadastro',
    nomeCurto: 'ERP e cadastro',
    resumo:
      'Prepare a conversa com o fornecedor de ERP e com a equipe fiscal sobre campos, regras e testes.',
    descricao:
      'Checklist de cadastro de produtos, campos tributários, NCM, CST, cClassTrib, regras de entrada e saída, documentos, testes, XML, integrações, relatórios e SPED.',
    icone: 'erp',
    categoria: 'Reforma',
    tempo: '5 a 8 minutos',
  },
];

export const ferramentasPorSlug = new Map(ferramentas.map((f) => [f.slug, f]));

export function caminhoFerramenta(slug: string): string {
  return `/ferramentas/${slug}`;
}
