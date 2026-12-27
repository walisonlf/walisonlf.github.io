/**
 * WLF — Guias abertos (HTML, impressíveis).
 *
 * Conteúdo educativo, sem cadastro. Cada guia tem data de revisão e link
 * para as fontes oficiais consultadas.
 */

export type Guia = {
  id: string;
  titulo: string;
  subtitulo: string;
  resumo: string;
  /** ISO date — primeira publicação do guia no site. */
  publicacao: string;
  revisao: string; // ISO date — última revisão editorial
  fontes: string[];
  caminho: string; // rota relativa
  destaque: string;
  /** Hub temático relacionado (slug em src/data/hubs.ts). */
  hub: string;
  /** Categorias do Radar que atualizam este guia. */
  categoriasRadar: string[];
  /**
   * Termos do tema usados para encontrar relacionados no Radar e no
   * calendário. São estreitos de propósito: termo genérico (ex.: "crédito",
   * "ERP", "retenção") puxaria publicação sem relação real com o guia.
   */
  termosRadar: string[];
};

const FONTES_REFORMA = [
  'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
  'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
  'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
  'https://www.cgibs.gov.br/',
];

export const guias: Guia[] = [
  {
    id: 'guia-decisoes-2027',
    titulo: 'IBS e CBS em 2027: o que muda para a empresa',
    subtitulo:
      'Em linguagem simples: o que já está vigente, o que começa em março de 2027, o que ainda depende de regulamentação e o que decidir sobre cadastro, preço, caixa e sistemas.',
    resumo:
      'IBS e CBS em 2027 em linguagem simples: o que já vale, o que começa em março, o que ainda é pendente e as decisões de cadastro, preço e caixa.',
    publicacao: '2026-12-14',
    revisao: '2026-12-22',
    fontes: FONTES_REFORMA,
    caminho: '/guias/decisoes-2027',
    destaque: 'Comece por aqui.',
    hub: 'reforma-tributaria',
    categoriasRadar: ['Reforma Tributária', 'IBS', 'CBS'],
    termosRadar: ['IBS', 'CBS', 'Imposto Seletivo'],
  },
  {
    id: 'guia-lucro-presumido',
    titulo: 'Reforma Tributária no lucro presumido: o que muda',
    subtitulo:
      'O lucro presumido continua para IRPJ e CSLL, mas PIS/Cofins, crédito, preço e caixa mudam. Entenda o que revisar antes de comparar com o lucro real.',
    resumo:
      'O que muda no lucro presumido com a Reforma: CBS no lugar de PIS/Cofins, crédito amplo, IBS na transição, preço, caixa e a comparação com o lucro real.',
    publicacao: '2026-12-22',
    revisao: '2026-12-22',
    fontes: FONTES_REFORMA,
    caminho: '/guias/lucro-presumido-reforma-tributaria',
    destaque: 'Para quem está no lucro presumido.',
    hub: 'reforma-tributaria',
    categoriasRadar: ['Reforma Tributária', 'IBS', 'CBS'],
    termosRadar: ['lucro presumido'],
  },
  {
    id: 'guia-cadastro-fiscal',
    titulo: 'Cadastro fiscal para IBS e CBS',
    subtitulo:
      'NCM, CEST, CFOP e cClassTrib — o que revisar no cadastro de produtos antes da transição.',
    resumo:
      'Checklist passo a passo para organizar o cadastro fiscal: classificação de produtos, alíquotas aplicáveis, obrigações acessórias e integração com o ERP. Inclui prazos e responsáveis sugeridos.',
    publicacao: '2026-12-14',
    revisao: '2026-12-14',
    fontes: ['https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria', 'https://www.cgibs.gov.br'],
    caminho: '/guias/cadastro-fiscal',
    destaque: 'Essencial para indústrias e comércios.',
    hub: 'cadastro-fiscal-erp',
    categoriasRadar: ['Tecnologia e ERP', 'NF-e', 'NFC-e', 'SPED', 'EFD'],
    termosRadar: ['cadastro fiscal', 'NCM', 'CEST', 'CFOP', 'cClassTrib'],
  },
  {
    id: 'guia-split-payment',
    titulo: 'Split payment: o que é e como afeta o caixa',
    subtitulo:
      'Como a retenção na liquidação do pagamento afeta o capital de giro e o que planejar para não perder fôlego.',
    resumo:
      'O que é o split payment da Reforma Tributária, como a retenção na liquidação afeta o capital de giro e o que projetar para não perder fôlego no caixa.',
    publicacao: '2026-12-14',
    revisao: '2026-12-22',
    fontes: [
      'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
      'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
      'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp227.htm',
      'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/entenda',
    ],
    caminho: '/guias/split-payment',
    destaque: 'Importante para quem tem margem apertada.',
    hub: 'split-payment',
    categoriasRadar: ['Split Payment'],
    termosRadar: ['split payment'],
  },
];
