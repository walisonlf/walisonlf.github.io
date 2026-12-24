/**
 * WLF Radar Tributário — ponte entre a categoria da publicação e o que
 * pode mudar na operação do leitor. Sempre com encaminhamento para uma
 * ferramenta gratuita ou para o diagnóstico, sem prometer resultado.
 */

export type ImpactoRadar = {
  texto: string;
  ferramenta?: { rotulo: string; href: string };
  ferramentas?: { rotulo: string; href: string }[];
  plano?: { rotulo: string; href: string };
};

type RegraImpacto = ImpactoRadar & { categorias: string[] };

const regras: RegraImpacto[] = [
  {
    categorias: ['Reforma Tributária', 'IBS', 'CBS', 'Legislação federal'],
    texto:
      'Sua empresa sabe se essa mudança altera o preço de venda, os créditos que poderá aproveitar ou as informações do cadastro fiscal? O impacto depende da operação, do regime e da vigência. Antes de mexer no ERP ou na formação de preços, confirme o alcance da regra e mapeie os processos atingidos.',
    ferramentas: [
      { rotulo: 'Checklist de Prontidão para a Reforma 2027', href: '/ferramentas/checklist-reforma-2027/' },
      { rotulo: 'Simulador IBS/CBS: preço e margem', href: '/ferramentas/simulador-cbs-ibs-margem/' },
    ],
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos/' },
  },
  {
    categorias: ['Split Payment'],
    texto:
      'Seu planejamento financeiro considera que parte do tributo pode ser segregada no pagamento? Mudanças no Split Payment podem alterar o valor líquido recebido e o capital de giro disponível. Simule cenários e revise prazos com clientes e fornecedores antes de ajustar o fluxo de caixa.',
    ferramenta: {
      rotulo: 'Calculadora Split Payment no Caixa',
      href: '/ferramentas/calculadora-split-payment/',
    },
  },
  {
    categorias: ['NFS-e'],
    texto:
      'Sua empresa emite NFS-e e sabe qual alíquota de ISS o município cadastrou para o seu serviço? Mudanças na NFS-e podem alterar campos, regras de validação e a integração com o emissor. Confira a alíquota por município e código de serviço e revise cadastro e testes no ERP antes de levar a alteração para produção.',
    ferramentas: [
      { rotulo: 'Consulta de alíquota de ISS por município', href: '/ferramentas/consulta-iss/' },
      { rotulo: 'Checklist ERP e Cadastro', href: '/ferramentas/checklist-erp-cadastro/' },
    ],
  },
  {
    categorias: ['NF-e', 'NFC-e', 'CT-e', 'MDF-e', 'Tecnologia e ERP'],
    texto:
      'Sua empresa corre o risco de emitir notas com campos ou regras desatualizados? Mudanças em NF-e, NFC-e, NFS-e, CT-e ou MDF-e podem exigir revisão de cadastro, parametrização e testes no ERP. Confirme a versão e o prazo com o fornecedor e teste antes de levar a alteração para produção.',
    ferramenta: {
      rotulo: 'Checklist ERP e Cadastro',
      href: '/ferramentas/checklist-erp-cadastro/',
    },
  },
  {
    categorias: ['SPED', 'EFD'],
    texto:
      'O arquivo fiscal da sua empresa continuará sendo gerado corretamente? Mudanças em SPED e EFD podem provocar divergências entre documentos, apuração e declarações se o sistema não acompanhar o leiaute. Revise a geração, faça validações e concilie os valores antes da transmissão.',
    ferramenta: {
      rotulo: 'Organizador de Documentos',
      href: '/ferramentas/organizador-documentos/',
    },
  },
  {
    categorias: ['ICMS', 'ICMS-ST', 'DIFAL', 'Legislação estadual'],
    texto:
      'Sua empresa calcula corretamente ICMS-ST e DIFAL em cada operação e estado? Uma regra estadual pode alterar custo, preço, crédito ou responsabilidade pelo recolhimento. Confira UF de origem e destino, NCM, CFOP, CST e enquadramento antes de atualizar a parametrização.',
    ferramentas: [
      { rotulo: 'Analisador Fiscal XML/CSV', href: '/ferramentas/analisador-fiscal/' },
      { rotulo: 'Radar de Complexidade Operacional', href: '/ferramentas/radar-complexidade-operacional/' },
    ],
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos/' },
  },
  {
    categorias: ['PIS/COFINS'],
    texto:
      'Sua empresa está aproveitando os créditos de PIS/COFINS permitidos e registrando as operações corretamente? Mudanças podem afetar critérios de crédito, apuração e compensação, especialmente no Lucro Real. Cruze documentos de entrada e saída com a escrituração e confirme as regras aplicáveis.',
    ferramenta: {
      rotulo: 'Checklist de Saúde Fiscal',
      href: '/ferramentas/checklist-saude-fiscal/',
    },
  },
  {
    categorias: ['Simples Nacional', 'Benefícios fiscais', 'Legislação municipal'],
    texto:
      'A regra realmente alcança sua atividade, município ou regime tributário? Nem toda mudança se aplica a todas as empresas. Verifique abrangência, requisitos, vigência e documentos necessários antes de alterar a rotina ou deixar de cumprir uma obrigação.',
    ferramenta: {
      rotulo: 'Checklist de Prontidão para a Reforma 2027',
      href: '/ferramentas/checklist-reforma-2027/',
    },
  },
  {
    categorias: ['Importação e exportação'],
    texto:
      'Sua operação de importação ou exportação pode ter reflexos em tributos, créditos e documentação. Confira o tratamento da mercadoria, o regime aduaneiro e as condições do benefício ou suspensão antes de rever custo, preço ou escrituração.',
    ferramenta: {
      rotulo: 'Organizador de Documentos',
      href: '/ferramentas/organizador-documentos/',
    },
    plano: { rotulo: 'Diagnóstico Completo Reforma 2027', href: '/servicos-e-planos/' },
  },
];

const padrao: ImpactoRadar = {
  texto:
    'O título da notícia não diz, sozinho, se sua empresa precisa agir. Identifique a operação alcançada, confira vigência e abrangência na fonte original e só então avalie mudanças em cadastro, apuração, documentos ou obrigações. Se a aplicação não estiver clara, faça uma análise com os dados da operação.',
  ferramenta: {
    rotulo: 'Checklist de Prontidão para a Reforma 2027',
    href: '/ferramentas/checklist-reforma-2027/',
  },
  plano: { rotulo: 'Conhecer os diagnósticos', href: '/servicos-e-planos/' },
};

export function impactoDaCategoria(categoria: string): ImpactoRadar {
  const regra = regras.find((r) => r.categorias.includes(categoria));
  if (!regra) return padrao;
  return { texto: regra.texto, ferramenta: regra.ferramenta, ferramentas: regra.ferramentas, plano: regra.plano };
}
