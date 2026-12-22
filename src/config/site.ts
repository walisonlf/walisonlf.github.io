/**
 * Configuração central do site.
 * Alterar contatos, domínio, e-mail e dados institucionais APENAS neste arquivo.
 */

import { resolverSiteUrl } from '../../dominio.mjs';

export const site = {
  nome: 'WLF Soluções Fiscais',
  nomeCurto: 'WLF',
  sigla: 'WLF',
  assinatura: 'Consultoria Fiscal e Reforma Tributária',
  responsavel: 'Walison Leopoldino Ferreira',
  responsavelCargo: 'Responsável técnico · Consultor fiscal e tributário',
  experiencia: 'Mais de 15 anos de atuação na área fiscal e tributária',

  descricaoCurta:
    'Empresa de consultoria fiscal e Reforma Tributária para empresas do Lucro Real e Lucro Presumido, com atendimento 100% online.',

  url: resolverSiteUrl(),

  /** E-mail comercial. Se não configurado, não é exibido em nenhum ponto do site. */
  email: import.meta.env.PUBLIC_CONTACT_EMAIL?.trim() || null,

  whatsapp: {
    /** Formato internacional, somente dígitos. */
    numeroE164: '5531987100285',
    numeroExibicao: '+55 31 98710-0285',
    base: 'https://wa.me/5531987100285',
    horario: 'Atendimento em dias úteis, horário comercial',
  },

  /** LinkedIn pessoal do responsável (não é rede institucional da WLF). */
  linkedin: 'https://www.linkedin.com/in/walison-ferreira',
  /** Página institucional da WLF no LinkedIn. */
  linkedinEmpresa: 'https://www.linkedin.com/company/wlf-solucoes-fiscais',
  facebook: 'https://www.facebook.com/profile.php?id=61597339214551',
  instagram: 'https://www.instagram.com/wlfsolucoesfiscais',
  /**
   * Repositório público deste site. Entra como identidade verificável
   * (rel="me" no cabeçalho), não como rede social de vitrine: quem quiser
   * conferir como o site é feito encontra a fonte, sem dado de cliente.
   */
  github: 'https://github.com/walisonlf/walisonlf.github.io',

  regiao: 'Contagem, Belo Horizonte, Betim e região metropolitana de Minas Gerais',
  atendimento:
    'Atendimento 100% online para empresas de todo o Brasil',

  /** Dados cadastrais informados pelo titular da empresa. */
  razaoSocial: 'WLF SOLUCOES FISCAIS',
  cnpj: '70.790.875/0001-10',
  porte: 'Microempresa (ME)',
  estabelecimento: 'Matriz',
  endereco: null as string | null,

  radar: {
    nome: 'WLF Radar Tributário',
    descricao:
      'Monitoramento de publicações oficiais e registro separado de análises jurídicas complementares (ConJur) que podem afetar a operação fiscal das empresas.',
    /** Janela nominal de coleta, em horas (configurada no workflow do GitHub Actions). */
    intervaloHoras: 6,
    /** Após este atraso, o site sinaliza atualização pendente. */
    atrasoAlertaHoras: Number(import.meta.env.RADAR_STALE_HOURS || 12) || 12,
  },

  anoInicio: 2026,
} as const;

export type SiteConfig = typeof site;

/**
 * Redes institucionais da WLF usadas no rodapé, no contato e no sameAs do
 * JSON-LD da organização. Sem parâmetros de campanha (UTM) e sem contadores
 * ou widgets incorporados. O LinkedIn pessoal do responsável fica separado.
 */
export const redesSociais = [
  {
    id: 'linkedin-empresa',
    nome: 'LinkedIn da WLF',
    nomeAcessivel: 'LinkedIn da WLF Soluções Fiscais',
    detalhe: 'Página institucional',
    href: site.linkedinEmpresa,
    icone: 'linkedin',
  },
  {
    id: 'facebook',
    nome: 'Facebook',
    nomeAcessivel: 'Facebook da WLF Soluções Fiscais',
    detalhe: 'Página institucional',
    href: site.facebook,
    icone: 'facebook',
  },
  {
    id: 'instagram',
    nome: 'Instagram',
    nomeAcessivel: 'Instagram da WLF Soluções Fiscais',
    detalhe: '@wlfsolucoesfiscais',
    href: site.instagram,
    icone: 'instagram',
  },
] as const;

/** Perfil pessoal do responsável, exibido separado das redes institucionais. */
export const perfilPessoal = {
  nome: 'LinkedIn pessoal',
  nomeAcessivel: 'LinkedIn de Walison Leopoldino Ferreira',
  detalhe: 'Walison Leopoldino Ferreira',
  href: site.linkedin,
  icone: 'linkedin',
} as const;

/** Ano corrente usado em rodapés e avisos de revisão. */
export const anoAtual = new Date().getFullYear();
