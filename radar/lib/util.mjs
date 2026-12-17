import { createHash } from 'node:crypto';

export function arredondar(valor, casas = 2) {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}

export function hash(texto) {
  return createHash('sha256').update(String(texto)).digest('hex');
}

export function slugify(texto, max = 80) {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '');
}

/** Remove tags HTML e decodifica entidades básicas. Aceita texto puro. */
export function limparTexto(valor) {
  if (valor === null || valor === undefined) return '';
  let texto = String(valor);
  texto = texto.replace(/<script[\s\S]*?<\/script>/gi, ' ');
  texto = texto.replace(/<style[\s\S]*?<\/style>/gi, ' ');
  texto = texto.replace(/<[^>]+>/g, ' ');
  const entidades = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    aacute: 'á',
    eacute: 'é',
    iacute: 'í',
    oacute: 'ó',
    uacute: 'ú',
    atilde: 'ã',
    otilde: 'õ',
    ccedil: 'ç',
    ecirc: 'ê',
    ocirc: 'ô',
    acirc: 'â',
    uuml: 'ü',
    agrave: 'à',
  };
  texto = texto.replace(/&([a-zA-Z]+);/g, (original, nome) => entidades[nome.toLowerCase()] ?? original);
  texto = texto.replace(/&#(\d+);/g, (_, codigo) => {
    const numero = Number(codigo);
    return Number.isFinite(numero) ? String.fromCodePoint(numero) : '';
  });
  texto = texto.replace(/&#x([0-9a-f]+);/gi, (_, codigo) => {
    const numero = Number.parseInt(codigo, 16);
    return Number.isFinite(numero) ? String.fromCodePoint(numero) : '';
  });
  return texto.replace(/\s+/g, ' ').trim();
}

/**
 * Remove apenas o rodapé automático acrescentado ao resumo do RSS da ConJur.
 * Preserva a sinopse original e não remove menções legítimas no meio do texto.
 */
export function limparRodapeWordPress(valor) {
  const texto = limparTexto(valor);
  return texto
    .replace(/\\s*O post\\s+.+?\\s+apareceu primeiro em\\s+Consultor Jurídico\\s*\\.?\\s*$/i, '')
    .replace(/\\s*apareceu primeiro em\\s+Consultor Jurídico\\s*\\.?\\s*$/i, '')
    .trim();
}

export function truncar(texto, max = 480) {
  const limpo = String(texto ?? '').trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max);
  const ultimoEspaco = corte.lastIndexOf(' ');
  return `${corte.slice(0, ultimoEspaco > max * 0.6 ? ultimoEspaco : max).trim()}…`;
}

export function canonizarUrl(url, base) {
  try {
    const absoluta = new URL(String(url), base);
    if (absoluta.protocol !== 'http:' && absoluta.protocol !== 'https:') return null;
    absoluta.hash = '';
    const remover = [];
    absoluta.searchParams.forEach((_, chave) => {
      if (/^utm_|^fbclid$|^gclid$|^mc_cid$|^mc_eid$/i.test(chave)) remover.push(chave);
    });
    remover.forEach((chave) => absoluta.searchParams.delete(chave));
    if (absoluta.pathname.length > 1 && absoluta.pathname.endsWith('/')) {
      absoluta.pathname = absoluta.pathname.slice(0, -1);
    }
    let resultado = absoluta.toString();
    if (resultado.endsWith('/')) resultado = resultado.slice(0, -1);
    return resultado;
  } catch {
    return null;
  }
}

export function chaveTitulo(titulo) {
  return limparTexto(titulo)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function similaridade(a, b) {
  const tokensA = new Set(chaveTitulo(a).split(' ').filter((t) => t.length > 2));
  const tokensB = new Set(chaveTitulo(b).split(' ').filter((t) => t.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersecao = 0;
  for (const token of tokensA) if (tokensB.has(token)) intersecao += 1;
  const uniao = new Set([...tokensA, ...tokensB]).size;
  return intersecao / uniao;
}

export function mesmoItem(a, b) {
  if (a.urlCanonica && b.urlCanonica && a.urlCanonica === b.urlCanonica) return true;
  if (a.chaveTitulo && b.chaveTitulo && a.chaveTitulo === b.chaveTitulo) return true;
  return similaridade(a.titulo, b.titulo) >= 0.9;
}

const MESES = {
  jan: 0,
  fev: 1,
  mar: 2,
  abr: 3,
  mai: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  set: 8,
  out: 9,
  nov: 10,
  dez: 11,
};

function dataBrasilISO(ano, mes, dia, hora = 0, minuto = 0) {
  // America/Sao_Paulo está em UTC-3 desde 2019, sem horário de verão.
  // Fixar o fuso evita que a data mude conforme a máquina (CI roda em UTC).
  return new Date(Date.UTC(ano, mes, dia, hora + 3, minuto)).toISOString();
}

export function dataISO(valor) {
  if (!valor) return null;
  const texto = limparTexto(valor);
  if (!texto) return null;

  // 08/12/2026 ou 08/12/2026 14:30 (antes do Date genérico: dd/mm não é ambíguo)
  const br = texto.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (br) {
    const [, dia, mes, ano, hora = '0', minuto = '0'] = br;
    return dataBrasilISO(Number(ano), Number(mes) - 1, Number(dia), Number(hora), Number(minuto));
  }

  // ISO sem fuso (ex.: 2026-12-09 ou 2026-12-09T14:30) é data local do Brasil.
  // Sem isso, "2026-12-09" vira meia-noite UTC e aparece como 08/12 no site.
  const isoSemFuso = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2})?)?$/);
  if (isoSemFuso) {
    const [, ano, mes, dia, hora = '0', minuto = '0'] = isoSemFuso;
    return dataBrasilISO(Number(ano), Number(mes) - 1, Number(dia), Number(hora), Number(minuto));
  }

  // ISO / RFC 822 com fuso explícito
  const tentativa = new Date(texto);
  if (!Number.isNaN(tentativa.getTime())) return tentativa.toISOString();

  // 08 dez 2026 / 08 de dezembro de 2026
  const extenso = texto.toLowerCase().match(/(\d{1,2})\s*(?:de\s*)?([a-zç]{3,9})\.?\s*(?:de\s*)?(\d{4})/);
  if (extenso) {
    const [, dia, mesNome, ano] = extenso;
    const mes = MESES[mesNome.slice(0, 3).replace('ç', 'c')];
    if (mes !== undefined) {
      return dataBrasilISO(Number(ano), mes, Number(dia), 12, 0);
    }
  }

  return null;
}

/**
 * Data do próprio ato, extraída do título oficial
 * ("ATO CONJUNTO ... Nº 11, DE 9 DE DEZEMBRO DE 2026").
 * Em atos normativos, essa data prevalece sobre a data em que o site
 * disponibilizou o PDF — que costuma ser posterior e não é a data do ato.
 */
export function dataDoTitulo(titulo) {
  const texto = limparTexto(titulo).toLowerCase();
  const encontrado = texto.match(/(?:,\s*|\s+)de\s+(\d{1,2})\s+de\s+([a-zç]+)\s+de\s+(\d{4})/);
  if (!encontrado) return null;
  const [, dia, mesNome, ano] = encontrado;
  const mes = MESES[mesNome.slice(0, 3).replace('ç', 'c')];
  if (mes === undefined) return null;
  return dataBrasilISO(Number(ano), mes, Number(dia), 0, 0);
}

export function dataBR(iso, comHora = false) {
  if (!iso) return '';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(comHora ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(data);
}

export function dataLonga(iso) {
  if (!iso) return '';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(data);
}

/** Mantém apenas URLs http(s) e evita links javascript:, data: etc. */
export function urlSegura(valor) {
  try {
    const url = new URL(String(valor));
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function jsonSeguro(valor) {
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}

export function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
