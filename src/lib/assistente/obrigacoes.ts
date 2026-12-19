import { eventosCalendario } from '../../data/calendario.ts';
import { normalizarTexto } from '../assistente-fiscal.ts';
import { dataHojeSaoPaulo, type EventoCalendario, type StatusCalendario } from '../calendario.ts';
import { statusDeCalendario } from './calendario-ponte.ts';
import type { FonteRastreavel } from './tipos.ts';

export type PrazoEncontrado = {
  evento: EventoCalendario;
  rotuloStatus: string;
  statusFonte: 'vigente' | 'futura' | 'proposta' | 'nao-confirmado';
};

const ROTULOS_STATUS: Record<StatusCalendario, string> = {
  publicado: 'Publicado na fonte oficial',
  regulamentacao: 'Regulamentação em evolução — confirmar regra vigente',
  projecao: 'Projeção / planejamento',
};

const TERMO_GENERICO = /(obrigacao|prazo|calendario|reforma|transicao|ibs|cbs|nfse|nfe|split)/;

/**
 * Consulta o calendário editorial local. Sem correspondência, devolve lista
 * vazia: o assistente não inventa prazo nem obrigação.
 */
export function consultarObrigacoes(consulta: string, ano?: string, hoje = dataHojeSaoPaulo()): PrazoEncontrado[] {
  const normalizado = normalizarTexto(consulta + ' ' + (ano ?? ''));
  const termos = normalizado.split(' ').filter((termo) => termo.length >= 4);
  const anoTexto = ano?.trim() ?? '';
  const anoNumero = /^\d{4}$/.test(anoTexto) ? Number(anoTexto) : null;
  const generico = TERMO_GENERICO.test(normalizado);
  const encontrados: PrazoEncontrado[] = [];

  for (const evento of eventosCalendario) {
    if (anoNumero !== null && Number(evento.data.slice(0, 4)) !== anoNumero) continue;
    const textoEvento = normalizarTexto(
      evento.titulo + ' ' + evento.descricao + ' ' + evento.categoria + ' ' + evento.fonteNome,
    );
    const matchTermos = termos.some((termo) => textoEvento.includes(termo));
    if (!matchTermos && !generico) continue;
    encontrados.push({
      evento,
      rotuloStatus: ROTULOS_STATUS[evento.status],
      statusFonte: statusDeCalendario(evento, hoje) as PrazoEncontrado['statusFonte'],
    });
  }

  encontrados.sort((a, b) =>
    a.evento.data.localeCompare(b.evento.data) || a.evento.titulo.localeCompare(b.evento.titulo, 'pt-BR'));
  return encontrados;
}

export function eventosParaFontes(encontrados: PrazoEncontrado[]): FonteRastreavel[] {
  return encontrados.map(({ evento, rotuloStatus, statusFonte }) => ({
    id: 'cal-' + evento.id,
    orgao: evento.fonteNome,
    documento: evento.titulo,
    data: evento.data,
    vigencia: rotuloStatus + (evento.notaData ? ' · ' + evento.notaData : ''),
    url: evento.fonteUrl,
    parteRelevante: evento.descricao.slice(0, 320),
    relacao: 'Obrigação / prazo monitorado (' + evento.categoria + ')',
    status: statusFonte,
    tipo: 'calendario',
    externo: /^https:\/\//i.test(evento.fonteUrl),
  }));
}
