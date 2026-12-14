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
  responsavel: 'Walison Leopoldino Ferreira Sol',
  responsavelCargo: 'Consultor fiscal e tributário',
  experiencia: 'Mais de 15 anos de atuação na área fiscal e tributária',
  /** Foto profissional opcional: basta enviar o arquivo e definir o caminho. */
  foto: import.meta.env.PUBLIC_WALISON_FOTO?.trim() || null,

  descricaoCurta:
    'Consultoria Fiscal e Reforma Tributária para empresas do Lucro Real e Lucro Presumido.',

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

  linkedin: 'https://www.linkedin.com/in/walison-ferreira',

  regiao: 'Contagem, Belo Horizonte e região metropolitana de Minas Gerais',
  atendimento: 'Atendimento presencial na região e remoto para empresas de todo o Brasil',

  /** Endereço e CNPJ não foram fornecidos: permanecem nulos e não são exibidos. */
  endereco: null as string | null,
  cnpj: null as string | null,

  radar: {
    nome: 'WLF Radar Tributário',
    descricao:
      'Monitoramento de publicações oficiais que podem afetar a operação fiscal das empresas.',
    /** Janela nominal de coleta, em horas (configurada no workflow do GitHub Actions). */
    intervaloHoras: 6,
    /** Após este atraso, o site sinaliza atualização pendente. */
    atrasoAlertaHoras: Number(import.meta.env.RADAR_STALE_HOURS || 12) || 12,
  },

  anoInicio: 2026,
} as const;

export type SiteConfig = typeof site;

/** Ano corrente usado em rodapés e avisos de revisão. */
export const anoAtual = new Date().getFullYear();
