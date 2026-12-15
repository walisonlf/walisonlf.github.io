/**
 * Calendário tributário: eventos, filtros, linha do tempo da reforma e geração de .ics.
 * Regras puras e testáveis; datas anuais de referência são sinalizadas como tal.
 */

export type StatusCalendario = 'publicado' | 'regulamentacao' | 'projecao';

export const rotulosStatusCalendario: Record<StatusCalendario, string> = {
  publicado: 'Publicado',
  regulamentacao: 'Regulamentação em evolução',
  projecao: 'Projeção',
};

export interface EventoCalendario {
  id: string;
  /** Data no formato AAAA-MM-DD. Em marcos anuais, é o primeiro dia do ano como referência. */
  data: string;
  titulo: string;
  descricao: string;
  categoria: string;
  status: StatusCalendario;
  fonteNome: string;
  fonteUrl: string;
  noticiaSlug?: string;
  /** Explica quando a data é apenas um marco anual de referência. */
  notaData?: string;
  destaque?: boolean;
}

export interface FiltrosCalendario {
  ano?: number | null;
  status?: StatusCalendario | 'todos';
  categoria?: string;
  busca?: string;
}

export function normalizarTextoCalendario(texto: string | null | undefined): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function dataISOValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano!, mes! - 1, dia!));
  return (
    d.getUTCFullYear() === ano && d.getUTCMonth() === mes! - 1 && d.getUTCDate() === dia
  );
}

export function ordenarEventos<T extends { data: string; titulo?: string; id?: string }>(
  eventos: readonly T[],
): T[] {
  return [...eventos].sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      (a.titulo ?? '').localeCompare(b.titulo ?? '', 'pt-BR') ||
      (a.id ?? '').localeCompare(b.id ?? ''),
  );
}

export function eventosDoAno<T extends { data: string }>(eventos: readonly T[], ano: number): T[] {
  const prefixo = `${ano}-`;
  return eventos.filter((evento) => evento.data.startsWith(prefixo));
}

export function dataHojeSaoPaulo(agora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const obter = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? '';
  return `${obter('year')}-${obter('month')}-${obter('day')}`;
}

export function proximosEventos<T extends { data: string }>(
  eventos: readonly T[],
  agora: Date = new Date(),
  limite = 5,
): T[] {
  const hoje = dataHojeSaoPaulo(agora);
  return ordenarEventos(eventos)
    .filter((evento) => evento.data >= hoje)
    .slice(0, Math.max(0, limite));
}

export function filtrarEventos<T extends EventoCalendario>(
  eventos: readonly T[],
  filtros: FiltrosCalendario = {},
): T[] {
  const busca = normalizarTextoCalendario(filtros.busca);
  const categoria = normalizarTextoCalendario(filtros.categoria);
  return ordenarEventos(eventos).filter((evento) => {
    if (filtros.ano && !evento.data.startsWith(`${filtros.ano}-`)) return false;
    if (filtros.status && filtros.status !== 'todos' && evento.status !== filtros.status) {
      return false;
    }
    if (categoria && normalizarTextoCalendario(evento.categoria) !== categoria) return false;
    if (busca) {
      const alvo = normalizarTextoCalendario(
        `${evento.titulo} ${evento.descricao} ${evento.categoria} ${evento.fonteNome}`,
      );
      if (!alvo.includes(busca)) return false;
    }
    return true;
  });
}

export interface EtapaCronograma {
  periodo: string;
  titulo: string;
  status: StatusCalendario;
  descricao: string;
  marcos: readonly string[];
}

export interface AnoLinhaTempo {
  ano: number;
  periodo: string;
  titulo: string;
  status: StatusCalendario;
  descricao: string;
  marcos: string[];
  eventos: EventoCalendario[];
  anoDaTransicao?: number;
  totalAnosTransicao?: number;
}

export function anosPadraoLinhaTempo(inicio = 2026, fim = 2033): number[] {
  const anos: number[] = [];
  for (let ano = inicio; ano <= fim; ano += 1) anos.push(ano);
  return anos;
}

/**
 * Expande o cronograma por período (ex.: "2029 a 2032") em uma etapa por ano,
 * sem inventar percentuais: apenas identifica o ano dentro da transição.
 */
export function construirLinhaTempo(
  cronograma: readonly EtapaCronograma[],
  eventos: readonly EventoCalendario[],
  anos: readonly number[] = anosPadraoLinhaTempo(),
): AnoLinhaTempo[] {
  return anos.map((ano) => {
    let etapa = cronograma.find((item) => item.periodo.trim() === String(ano));
    let anoDaTransicao: number | undefined;
    let totalAnosTransicao: number | undefined;

    if (!etapa) {
      const faixa = cronograma.find((item) => {
        const match = item.periodo.match(/^(\d{4})\s+a\s+(\d{4})$/);
        if (!match) return false;
        const inicio = Number(match[1]);
        const fim = Number(match[2]);
        if (ano < inicio || ano > fim) return false;
        anoDaTransicao = ano - inicio + 1;
        totalAnosTransicao = fim - inicio + 1;
        return true;
      });
      etapa = faixa;
    }

    if (!etapa) {
      throw new Error(`Etapa do cronograma não encontrada para o ano ${ano}`);
    }

    return {
      ano,
      periodo: etapa.periodo,
      titulo: etapa.titulo,
      status: etapa.status,
      descricao: etapa.descricao,
      marcos: [...etapa.marcos],
      eventos: eventosDoAno(eventos, ano),
      ...(anoDaTransicao !== undefined ? { anoDaTransicao } : {}),
      ...(totalAnosTransicao !== undefined ? { totalAnosTransicao } : {}),
    };
  });
}

/* iCalendar (.ics) -------------------------------------------------------- */

export function escaparTextoIcs(texto: string | null | undefined): string {
  return String(texto ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/** Dobra linhas em até 75 octetos UTF-8, conforme RFC 5545. */
export function dobrarLinhaIcs(linha: string): string {
  const encoder = new TextEncoder();
  const partes: string[] = [];
  let atual = '';
  let bytes = 0;

  for (const caractere of linha) {
    const tamanho = encoder.encode(caractere).length;
    const limite = partes.length === 0 ? 75 : 74;
    if (bytes + tamanho > limite && atual !== '') {
      partes.push(atual);
      atual = '';
      bytes = 0;
    }
    atual += caractere;
    bytes += tamanho;
  }
  partes.push(atual);
  return partes.join('\r\n ');
}

export function formatarDataIcs(dataISO: string, diasAdicionais = 0): string {
  if (!dataISOValida(dataISO)) throw new Error(`Data inválida para .ics: ${dataISO}`);
  const [ano, mes, dia] = dataISO.split('-').map(Number);
  const d = new Date(Date.UTC(ano!, mes! - 1, dia! + diasAdicionais));
  const y = String(d.getUTCFullYear()).padStart(4, '0');
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${dd}`;
}

export function formatarTimestampIcs(data: Date): string {
  return data.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export interface OpcoesIcs {
  nome: string;
  descricao: string;
  siteUrl: string;
  agora?: Date;
}

export function gerarIcs(
  eventos: readonly EventoCalendario[],
  opcoes: OpcoesIcs,
): string {
  const agora = opcoes.agora ?? new Date();
  const dtstamp = formatarTimestampIcs(agora);
  const baseUrl = opcoes.siteUrl.replace(/\/+$/, '');
  const host = (() => {
    try {
      return new URL(baseUrl).host || 'wlfsolucoesfiscais.online';
    } catch {
      return 'wlfsolucoesfiscais.online';
    }
  })();

  const linhas: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WLF Soluções Fiscais//Calendário Tributário//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escaparTextoIcs(opcoes.nome)}`,
    `X-WR-CALDESC:${escaparTextoIcs(opcoes.descricao)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo',
  ];

  for (const evento of ordenarEventos(eventos)) {
    const descricaoPartes = [
      evento.descricao,
      evento.notaData ? `Nota sobre a data: ${evento.notaData}` : '',
      `Status: ${rotulosStatusCalendario[evento.status]}`,
      `Fonte: ${evento.fonteNome} — ${evento.fonteUrl}`,
      evento.noticiaSlug
        ? `Publicação no Radar: ${baseUrl}/radar-tributario/${evento.noticiaSlug}`
        : `Calendário: ${baseUrl}/calendario-tributario`,
    ].filter(Boolean);

    linhas.push(
      'BEGIN:VEVENT',
      `UID:${escaparTextoIcs(evento.id)}@${host}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${formatarDataIcs(evento.data)}`,
      `DTEND;VALUE=DATE:${formatarDataIcs(evento.data, 1)}`,
      `SUMMARY:${escaparTextoIcs(evento.titulo)}`,
      `DESCRIPTION:${escaparTextoIcs(descricaoPartes.join('\n'))}`,
      `URL:${escaparTextoIcs(evento.fonteUrl)}`,
      `CATEGORIES:${escaparTextoIcs(evento.categoria)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }

  linhas.push('END:VCALENDAR');
  return linhas.map(dobrarLinhaIcs).join('\r\n') + '\r\n';
}
