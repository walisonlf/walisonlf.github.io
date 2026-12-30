/** Formatadores e parsers numéricos pt-BR. Funções puras e testáveis. */

const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const moedaCompacta = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatarMoeda(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  return moeda.format(valor);
}

export function formatarMoedaCompacta(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  return moedaCompacta.format(valor);
}

export function formatarNumero(valor: number, casas = 0): string {
  if (!Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(valor);
}

/** Recebe um valor percentual (ex.: 12.5) e devolve "12,5%". */
export function formatarPercentual(valor: number, casas = 1): string {
  if (!Number.isFinite(valor)) return '—';
  return `${formatarNumero(valor, casas)}%`;
}

/**
 * Converte texto digitado pelo usuário em número.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 1.234,56", "12,5%".
 * Retorna null para entrada vazia ou inválida.
 */
export function converterNumero(entrada: string): number | null {
  if (typeof entrada !== 'string') return null;
  // Remove apenas o prefixo "R$", espaços e o sinal de percentual.
  // O padrão /[R$\s%]/gi apagava letras "r" e "s" em qualquer posição,
  // então entradas inválidas como "1s" ou "2r3" viravam números.
  const limpo = entrada
    .replace(/\u00a0/g, ' ')
    .replace(/r\$/gi, '')
    .replace(/[\s%]/g, '')
    .trim();

  if (limpo === '') return null;
  if (!/^[-+]?[\d.,]+$/.test(limpo)) return null;

  const temVirgula = limpo.includes(',');
  const temPonto = limpo.includes('.');

  let normalizado = limpo;

  if (temVirgula && temPonto) {
    // Formato pt-BR: ponto como milhar, vírgula como decimal.
    normalizado = limpo.replace(/\./g, '').replace(',', '.');
  } else if (temVirgula) {
    normalizado = limpo.replace(',', '.');
  } else if (temPonto) {
    const partes = limpo.split('.');
    const ultima = partes[partes.length - 1] ?? '';
    // "1.234" ou "1.234.567" => separador de milhar.
    if (partes.length > 2 || ultima.length === 3) {
      normalizado = limpo.replace(/\./g, '');
    }
  }

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

/** Limita um número entre mínimo e máximo. */
export function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), maximo);
}

/** Arredonda para duas casas decimais evitando artefatos de ponto flutuante. */
export function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

/**
 * Datas sem hora (AAAA-MM-DD) representam um dia de calendário, não um instante.
 * Interpretá-las como meia-noite UTC fazia o dia voltar em Brasília.
 */
function prepararData(iso: string | Date): { data: Date; timeZone: string } {
  if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { data: new Date(`${iso}T12:00:00Z`), timeZone: 'UTC' };
  }
  return {
    data: typeof iso === 'string' ? new Date(iso) : iso,
    timeZone: 'America/Sao_Paulo',
  };
}

export function formatarData(iso: string | Date): string {
  const { data, timeZone } = prepararData(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone,
  }).format(data);
}

export function formatarDataHora(iso: string | Date): string {
  const { data, timeZone } = prepararData(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(data);
}

export function formatarDataLonga(iso: string | Date): string {
  const { data, timeZone } = prepararData(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone,
  }).format(data);
}

/** Corta um texto no limite sem quebrar palavras; usado em title e description. */
export function resumir(texto: string, max = 155): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, Math.max(1, max - 1));
  const espaco = corte.lastIndexOf(' ');
  const base = espaco >= Math.floor(max * 0.6) ? corte.slice(0, espaco) : corte;
  return `${base.replace(/[\s,;:.!?—–-]+$/, '')}…`;
}
