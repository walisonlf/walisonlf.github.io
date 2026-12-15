/**
 * WLF Radar Tributário — ponte entre a categoria da publicação e o que
 * pode mudar na operação do leitor. Sempre com encaminhamento para uma
 * ferramenta gratuita ou para o diagnóstico, sem prometer resultado.
 */

export type ImpactoRadar = {
  texto: string;
  ferramenta?: { rotulo: string; href: string };
  plano?: { rotulo: string; href: string };
};

type RegraImpacto = ImpactoRadar & { categorias: string[] };

const regras: RegraImpacto[] = [
  {
    categorias: ['Reforma Tributária', 'IBS', 'CBS', 'Legislação federal'],
    texto:
      'Mudança na regra geral de IBS, CBS ou transição pode afetar cadastro, apuração de créditos, precificação e obrigações acessórias. Confira o escopo e o cronograma na fonte oficial antes de alterar processos ou sistemas.',
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
  },
  {
    categorias: ['Split Payment'],
    texto:
      'Alteração nas regras de Split Payment pode mexer no momento em que o tributo sai do caixa e na previsão de recebimentos. Vale revisar o fluxo de caixa e os prazos com clientes e fornecedores.',
    ferramenta: {
      rotulo: 'Calculadora Split Payment no Caixa',
      href: '/ferramentas/calculadora-split-payment',
    },
  },
  {
    categorias: ['NF-e', 'NFC-e', 'NFS-e', 'CT-e', 'MDF-e', 'Tecnologia e ERP'],
    texto:
      'Mudança em leiaute, campos, prazos ou validação de documentos fiscais pode exigir atualização do ERP, testes de emissão e revisão de cadastros. Verifique o prazo de implantação e o impacto nos seus sistemas.',
    ferramenta: {
      rotulo: 'Checklist ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro',
    },
  },
  {
    categorias: ['SPED', 'EFD'],
    texto:
      'Alteração em obrigações acessórias ou leiautes pode afetar a geração de arquivos, a conferência de dados e a apuração. Confirme o momento de vigência e os ajustes necessários no sistema.',
    ferramenta: {
      rotulo: 'Organizador de Documentos',
      href: '/ferramentas/organizador-documentos',
    },
  },
  {
    categorias: ['ICMS', 'ICMS-ST', 'DIFAL', 'Legislação estadual'],
    texto:
      'Mudanças estaduais podem atingir substituição tributária, diferencial de alíquota, benefícios e operações interestaduais. O impacto depende da cadeia e do regime da empresa.',
    ferramenta: {
      rotulo: 'Radar de Complexidade Operacional',
      href: '/ferramentas/radar-complexidade-operacional',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
  },
  {
    categorias: ['PIS/COFINS'],
    texto:
      'Alteração em PIS/COFINS pode afetar apuração, créditos e obrigações acessórias, especialmente no Lucro Real. Revise o cadastro de compras e vendas e a forma de cálculo.',
    ferramenta: {
      rotulo: 'Checklist de Saúde Fiscal',
      href: '/ferramentas/checklist-saude-fiscal',
    },
  },
  {
    categorias: ['Simples Nacional', 'Benefícios fiscais', 'Legislação municipal'],
    texto:
      'Essa publicação pode alcançar regimes específicos, benefícios ou regras municipais. Confira se a sua empresa está abrangida e quais condições precisam ser comprovadas.',
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027',
    },
  },
  {
    categorias: ['Importação e exportação'],
    texto:
      'Operações internacionais podem ter tratamento próprio em IBS, CBS e obrigações acessórias. Verifique se o ato altera créditos, suspensão, isenção ou documentação aplicável.',
    ferramenta: {
      rotulo: 'Organizador de Documentos',
      href: '/ferramentas/organizador-documentos',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos' },
  },
];

const padrao: ImpactoRadar = {
  texto:
    'A publicação pode afetar rotinas fiscais, cadastros ou obrigações acessórias. Leia o texto oficial, verifique vigência e abrangência e avalie se o ato alcança a operação da sua empresa.',
  ferramenta: {
    rotulo: 'Checklist de Prontidão para a Reforma 2027',
    href: '/ferramentas/checklist-reforma-2027',
  },
  plano: { rotulo: 'Conhecer os diagnósticos', href: '/servicos-e-planos' },
};

export function impactoDaCategoria(categoria: string): ImpactoRadar {
  const regra = regras.find((r) => r.categorias.includes(categoria));
  if (!regra) return padrao;
  return { texto: regra.texto, ferramenta: regra.ferramenta, plano: regra.plano };
}
