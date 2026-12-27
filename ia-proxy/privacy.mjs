import { classificarUrl } from './search.mjs';

export function sanitizarConsulta(value) {
  if (typeof value !== 'string') return null;
  const valueClean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return valueClean.length >= 3 && valueClean.length <= 400 ? valueClean : null;
}

function contemTelefoneBrasileiro(value) {
  // Normalize common Unicode hyphens before matching. A slash is accepted
  // only as a mobile-number separator so fiscal references such as
  // lot 31/3333/4444 are not mistaken for landlines.
  // Normalize compatibility forms (e.g. fullwidth parentheses/digits) and
  // discard only Unicode default-ignorable code points for detection. This
  // catches zero-width separators without rewriting the submitted content.
  const texto = String(value).normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/\p{White_Space}+/gu, ' ')
    .replace(/[\u2010-\u2015\u2212\uFE63\uFF0D]/g, '-');
  const telefoneBrasileiro = /(?<!\d)(?:\+?55[ .-]?)?(?:0[ .-]?)?\(?0?[1-9]\d\)?(?:[- .\/]*9[- .\/]*\d{4}[- .\/]*\d{4}|[- .]*[2-5]\d{3}[- .]*\d{4})(?!\d)/;
  return telefoneBrasileiro.test(texto);
}

function contemTelefoneEmUrl(value) {
  // Check the exact URL and independently decode components without rewriting
  // its path, query or fragment. Malformed escapes in one component must not
  // hide a phone number in another component.
  const url = String(value);
  if (contemTelefoneBrasileiro(url)) return true;
  // URLSearchParams applies application/x-www-form-urlencoded semantics:
  // literal + in a query value is a space. Re-check values after this decode,
  // then inspect nested percent-encoding without changing the URL sent onward.
  for (const valor of new URL(url).searchParams.values()) {
    let texto = valor;
    for (let camada = 0; camada < 3; camada++) {
      if (contemTelefoneBrasileiro(texto)) return true;
      let decodificado;
      try { decodificado = decodeURIComponent(texto); } catch { break; }
      if (decodificado === texto) break;
      texto = decodificado;
    }
    if (contemTelefoneBrasileiro(texto)) return true;
  }
  return url.split(/[/?#&=]/).some((parte) => {
    let texto = parte;
    for (let camada = 0; camada < 3; camada++) {
      if (contemTelefoneBrasileiro(texto)) return true;
      let decodificado;
      try { decodificado = decodeURIComponent(texto); } catch { return false; }
      if (decodificado === texto) break;
      texto = decodificado;
    }
    return contemTelefoneBrasileiro(texto);
  });
}

export function contemDadoPessoal(value) {
  // Só padrões reconhecíveis de identificador. Somar todos os dígitos do
  // texto rejeitava trechos públicos legítimos (LC 214/2025, EC 132/2023,
  // datas e artigos somam 11+ dígitos sem serem dado pessoal).
  return /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(value)
    || /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(value)
    || /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(value)
    || /\b\d{5}-\d{3}\b/.test(value)
    || /\b\d{11}\b/.test(value)
    || /\b\d{14}\b/.test(value)
    || /\b\d{44}\b/.test(value)
    || contemTelefoneBrasileiro(value);
}

function limparTextoPublico(value, limite) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limite);
}

export function validarTrechosPublicos(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 4) {
    return { ok: false, mensagem: 'Selecione de 1 a 4 trechos públicos da base WLF.' };
  }
  const trechos = [];
  const vistos = new Set();
  let total = 0;
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)
      || Object.keys(item).sort().join(',') !== 'data,id,orgao,titulo,trecho,url') {
      return { ok: false, mensagem: 'Cada trecho deve conter somente origem, data, título, URL e texto público.' };
    }
    const id = limparTextoPublico(item.id, 100);
    const titulo = limparTextoPublico(item.titulo, 180);
    const orgao = limparTextoPublico(item.orgao, 120);
    const data = limparTextoPublico(item.data, 24);
    const trecho = limparTextoPublico(item.trecho, 1400);
    let url = '';
    try {
      const parsed = new URL(String(item.url ?? ''));
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.port && parsed.port !== '443')) throw new Error('protocol');
      const host = parsed.hostname.toLowerCase();
      const wlf = host === 'wlfsolucoesfiscais.online' || host === 'www.wlfsolucoesfiscais.online';
      const externa = classificarUrl(parsed.href);
      if (!wlf && (!externa || externa.url !== parsed.href)) throw new Error('domain');
      if (contemTelefoneEmUrl(parsed.href)) throw new Error('phone_in_url');
      url = parsed.href;
    } catch {
      return { ok: false, mensagem: 'Cada trecho precisa apontar para uma página pública WLF ou fonte permitida.' };
    }
    if (!id || !titulo || !orgao || !trecho || trecho.length < 25
      || (!/^\d{4}-\d{2}-\d{2}$/.test(data) && data !== 'Data não informada')) {
      return { ok: false, mensagem: 'Um dos trechos está incompleto ou contém data inválida.' };
    }
    if (contemDadoPessoal(id + ' ' + titulo + ' ' + orgao + ' ' + trecho)) {
      return { ok: false, mensagem: 'Um trecho contém identificador pessoal reconhecível e não pode ser enviado à IA.' };
    }
    if (vistos.has(id)) return { ok: false, mensagem: 'Há trechos duplicados na seleção.' };
    vistos.add(id);
    total += titulo.length + orgao.length + data.length + trecho.length;
    trechos.push({ id, titulo, orgao, data, url, trecho });
  }
  if (total > 6200) return { ok: false, mensagem: 'A seleção excede o limite de conteúdo público permitido.' };
  return { ok: true, trechos };
}
