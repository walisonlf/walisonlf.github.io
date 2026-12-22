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
  /** Termos usados para encontrar publicações relacionadas no Radar. */
  termosRadar: string[];
};

export const guias: Guia[] = [
  {
    id: 'guia-decisoes-2027',
    titulo: 'Guia de decisões para a Reforma Tributária 2027',
    subtitulo:
      'O que o gestor precisa saber antes de decidir sobre cadastro, preço, caixa e sistemas.',
    resumo:
      'Um guia prático para atravessar a transição de 2026 a 2033 sem surpresas. Explica IBS, CBS, IS, Split Payment, não cumulatividade e créditos em linguagem de gestão, com checklist de decisões por etapa.',
    publicacao: '2026-12-14',
    revisao: '2026-12-14',
    fontes: [
      'https://www.gov.br/receitafederal/pt-br/assuntos/noticias/ultimas-noticias',
      'https://www.cgibs.gov.br',
    ],
    caminho: '/guias/decisoes-2027',
    destaque: 'Comece por aqui.',
    hub: 'reforma-tributaria',
    categoriasRadar: ['Reforma Tributária', 'IBS', 'CBS'],
    termosRadar: ['reforma tributária', 'IBS', 'CBS', 'Imposto Seletivo'],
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
    fontes: ['https://www.cgibs.gov.br', 'https://www.gov.br/nfse/pt-br/noticias'],
    caminho: '/guias/cadastro-fiscal',
    destaque: 'Essencial para indústrias e comércios.',
    hub: 'cadastro-fiscal-erp',
    categoriasRadar: ['Tecnologia e ERP', 'NF-e', 'NFC-e', 'SPED', 'EFD'],
    termosRadar: ['cadastro fiscal', 'NCM', 'CEST', 'CFOP', 'cClassTrib', 'ERP'],
  },
  {
    id: 'guia-split-payment',
    titulo: 'Split Payment no caixa',
    subtitulo:
      'Como a retenção na fonte afeta o capital de giro e o que planejar para não perder fôlego.',
    resumo:
      'Explica o mecanismo de Split Payment da Reforma Tributária: quando incide, quem retém, como funciona a restituição de créditos e qual o impacto no fluxo de caixa de cada tipo de empresa.',
    publicacao: '2026-12-14',
    revisao: '2026-12-14',
    fontes: ['https://www.cgibs.gov.br', 'https://www.gov.br/receitafederal/pt-br/assuntos/noticias'],
    caminho: '/guias/split-payment',
    destaque: 'Importante para quem tem margem apertada.',
    hub: 'split-payment',
    categoriasRadar: ['Split Payment'],
    termosRadar: ['split payment', 'retenção'],
  },
];