import type { TemaConteudo } from '../lib/conteudo-relacionado';

/**
 * Hubs temáticos: páginas de entrada que reúnem Radar, guias, ferramentas,
 * datas e fontes oficiais sobre um mesmo assunto. Não criam fatos novos:
 * apenas organizam conteúdos já versionados no site.
 */
export interface HubFerramenta {
  slug: string;
  rotulo: string;
  href: string;
  descricao: string;
}

export interface HubFonte {
  nome: string;
  url: string;
}

export interface HubTema extends TemaConteudo {
  slug: string;
  nome: string;
  eyebrow: string;
  titulo: string;
  lead: string;
  descricao: string;
  icone: string;
  categorias: string[];
  termos: string[];
  guias: string[];
  ferramentas: HubFerramenta[];
  eventos: string[];
  fontes: HubFonte[];
}

export const hubs: HubTema[] = [
  {
    slug: 'reforma-tributaria',
    nome: 'Reforma Tributária',
    eyebrow: 'Hub temático',
    titulo: 'Reforma Tributária: IBS, CBS e a transição até 2033.',
    lead:
      'Reúne o que já foi publicado no Radar, os guias abertos, as ferramentas e as datas de referência para acompanhar a substituição de ICMS, ISS, PIS e Cofins por IBS e CBS.',
    descricao:
      'Ponto de entrada para acompanhar a Reforma Tributária do consumo: publicações oficiais, guias, ferramentas, calendário e fontes para conferência.',
    icone: 'landmark',
    categorias: ['Reforma Tributária', 'IBS', 'CBS'],
    termos: ['reforma tributária', 'IBS', 'CBS', 'transição', 'cClassTrib'],
    guias: ['guia-decisoes-2027', 'guia-cadastro-fiscal', 'guia-split-payment'],
    ferramentas: [
      {
        slug: 'checklist-reforma-2027',
        rotulo: 'Checklist de Prontidão para a Reforma 2027',
        href: '/ferramentas/checklist-reforma-2027',
        descricao: 'Doze blocos de verificação para avaliar cadastro, documentos, créditos, preço e caixa.',
      },
      {
        slug: 'simulador-cbs-ibs-margem',
        rotulo: 'Simulador Educativo CBS/IBS e Margem',
        href: '/ferramentas/simulador-cbs-ibs-margem',
        descricao: 'Compara margem em dois cenários de carga tributária informados por você.',
      },
      {
        slug: 'organizador-documentos',
        rotulo: 'Organizador de Documentos para Diagnóstico',
        href: '/ferramentas/organizador-documentos',
        descricao: 'Monta a lista de documentos e marca o que já está pronto para a conversa fiscal.',
      },
    ],
    eventos: [
      'reforma-2026-ano-de-teste',
      'reforma-2027-cbs-fim-pis-cofins',
      'reforma-2027-imposto-seletivo',
      'reforma-2029-transicao-icms-iss',
      'reforma-2033-ibs-integral',
    ],
    fontes: [
      {
        nome: 'Receita Federal — Reforma Tributária do Consumo',
        url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
      },
      { nome: 'Comitê Gestor do IBS (CGIBS)', url: 'https://www.cgibs.gov.br/' },
      { nome: 'Planalto — LC 214/2025', url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm' },
    ],
  },
  {
    slug: 'split-payment',
    nome: 'Split Payment',
    eyebrow: 'Hub temático',
    titulo: 'Split Payment: retenção na liquidação e efeito no caixa.',
    lead:
      'Acompanhe publicações oficiais, entenda o mecanismo no guia aberto e estime o descasamento de caixa com as ferramentas gratuitas.',
    descricao:
      'Hub sobre Split Payment: publicações do Radar, guia prático, calculadora de caixa, simulador de margem e datas de referência.',
    icone: 'wallet',
    categorias: ['Split Payment'],
    termos: ['split payment', 'split', 'retenção', 'retencao'],
    guias: ['guia-split-payment', 'guia-decisoes-2027'],
    ferramentas: [
      {
        slug: 'calculadora-split-payment',
        rotulo: 'Calculadora de Impacto do Split Payment no Caixa',
        href: '/ferramentas/calculadora-split-payment',
        descricao: 'Estima quanto capital de giro pode ficar comprometido com a retenção no pagamento.',
      },
      {
        slug: 'simulador-cbs-ibs-margem',
        rotulo: 'Simulador Educativo CBS/IBS e Margem',
        href: '/ferramentas/simulador-cbs-ibs-margem',
        descricao: 'Compara a margem em cenários de carga tributária com premissas informadas por você.',
      },
    ],
    eventos: ['reforma-2027-split-payment'],
    fontes: [
      { nome: 'Planalto — LC 214/2025', url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm' },
      { nome: 'Comitê Gestor do IBS (CGIBS)', url: 'https://www.cgibs.gov.br/' },
    ],
  },
  {
    slug: 'nfse',
    nome: 'NFS-e e documentos de serviço',
    eyebrow: 'Hub temático',
    titulo: 'NFS-e: obrigatoriedade para IBS e CBS, prazos e sistemas.',
    lead:
      'Publicações oficiais sobre a Nota Fiscal de Serviço Eletrônica, cronograma de obrigatoriedade e impactos para prestadores de serviços e desenvolvedores.',
    descricao:
      'Hub sobre NFS-e e IBS/CBS: notícias oficiais, calendário, guias e ferramentas para preparar emissão e cadastro de serviços.',
    icone: 'file-text',
    categorias: ['NFS-e'],
    termos: ['NFS-e', 'NFS e', 'nota fiscal de serviço', 'nota fiscal de servico', 'CGNFS-e'],
    guias: ['guia-cadastro-fiscal', 'guia-decisoes-2027'],
    ferramentas: [
      {
        slug: 'checklist-erp-cadastro',
        rotulo: 'Checklist de Adequação de ERP e Cadastro',
        href: '/ferramentas/checklist-erp-cadastro',
        descricao: 'Prepara a conversa com o fornecedor de ERP sobre campos, regras, documentos e testes.',
      },
      {
        slug: 'organizador-documentos',
        rotulo: 'Organizador de Documentos para Diagnóstico',
        href: '/ferramentas/organizador-documentos',
        descricao: 'Lista documentos fiscais e cadastros para organizar a avaliação da operação.',
      },
    ],
    eventos: ['nfse-ibs-cbs-2027-01', 'nfse-ibs-cbs-2027-03'],
    fontes: [
      {
        nome: 'Portal Nacional da NFS-e — Notícias',
        url: 'https://www.gov.br/nfse/pt-br/noticias',
      },
      { nome: 'Comitê Gestor do IBS (CGIBS)', url: 'https://www.cgibs.gov.br/' },
    ],
  },
  {
    slug: 'cadastro-fiscal-erp',
    nome: 'Cadastro fiscal e ERP',
    eyebrow: 'Hub temático',
    titulo: 'Cadastro fiscal e ERP: a base para IBS, CBS e documentos.',
    lead:
      'Organize a revisão de NCM, CEST, CFOP e cClassTrib, acompanhe publicações sobre documentos eletrônicos e prepare o ERP para os testes.',
    descricao:
      'Hub sobre cadastro fiscal e ERP: publicações do Radar sobre documentos e obrigações, guia de cadastro, checklists e ferramentas.',
    icone: 'database',
    categorias: ['Tecnologia e ERP', 'NF-e', 'NFC-e', 'SPED', 'EFD'],
    termos: ['cadastro fiscal', 'NCM', 'CEST', 'CFOP', 'cClassTrib', 'ERP', 'obrigações acessórias'],
    guias: ['guia-cadastro-fiscal', 'guia-decisoes-2027'],
    ferramentas: [
      {
        slug: 'checklist-erp-cadastro',
        rotulo: 'Checklist de Adequação de ERP e Cadastro',
        href: '/ferramentas/checklist-erp-cadastro',
        descricao: 'Checklist de cadastro de produtos, campos tributários, regras, testes e SPED.',
      },
      {
        slug: 'checklist-reforma-2027',
        rotulo: 'Checklist de Prontidão para a Reforma 2027',
        href: '/ferramentas/checklist-reforma-2027',
        descricao: 'Avalia preparação de cadastros, documentos e créditos na transição.',
      },
      {
        slug: 'radar-complexidade-operacional',
        rotulo: 'Radar de Complexidade Operacional',
        href: '/ferramentas/radar-complexidade-operacional',
        descricao: 'Identifica fatores da operação que aumentam a complexidade fiscal.',
      },
    ],
    eventos: ['reforma-2026-ano-de-teste', 'nfse-ibs-cbs-2027-01'],
    fontes: [
      {
        nome: 'Receita Federal — Reforma Tributária do Consumo',
        url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
      },
      { nome: 'Comitê Gestor do IBS (CGIBS)', url: 'https://www.cgibs.gov.br/' },
    ],
  },
];

export const hubsPorSlug = new Map(hubs.map((hub) => [hub.slug, hub]));
