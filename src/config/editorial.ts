/**
 * Confiança editorial da WLF: autor responsável, política editorial e
 * canais de descoberta (feeds). Fonte única destes dados nas páginas
 * /autor/ e /politica-editorial/ e nos selos de revisão.
 *
 * Só entram aqui fatos confirmados pelo titular: nome, registro no CRC
 * informado por ele, experiência já publicada no site e canais oficiais.
 * Sem foto, sem resultado inventado, sem depoimento.
 */

import { site } from './site';

export const autorEditorial = {
  nome: site.responsavel,
  cargo: 'Consultor fiscal e tributário · Responsável técnico da WLF Soluções Fiscais',
  registro: 'CRC MG-132497/O',
  registroNota: 'Registro no Conselho Regional de Contabilidade de Minas Gerais, informado pelo titular.',
  experiencia: site.experiencia,
  linkedin: site.linkedin,
  caminho: '/autor/',
} as const;

export const politicaEditorial = {
  caminho: '/politica-editorial/',
  /** Data real de publicação/revisão desta política. */
  revisao: '2026-12-22',
} as const;

export const feeds = [
  {
    rotulo: 'Radar Tributário (RSS)',
    href: '/radar-tributario/rss.xml',
    descricao: 'Publicações oficiais e análises identificadas, com fonte e data.',
  },
  {
    rotulo: 'Guias abertos (RSS)',
    href: '/guias/rss.xml',
    descricao: 'Guias práticos da WLF, com data de revisão editorial.',
  },
] as const;
