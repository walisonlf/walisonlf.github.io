/**
 * Pesquisa externa sem chave: DuckDuckGo HTML, filtrando resultados para
 * fontes oficiais e publicações técnicas reconhecidas. Resultados secundários
 * nunca substituem a legislação e são identificados como material técnico.
 */
const DOMINIOS_OFICIAIS = [
  'gov.br', 'planalto.gov.br', 'confaz.fazenda.gov.br',
  'sped.rfb.gov.br', 'in.gov.br', 'www8.receita.fazenda.gov.br', 'nfe.fazenda.gov.br', 'siscomex.gov.br',
];
const TEMAS_BUSCA = [
  {
    id: 'classificacao',
    padrao: /\b(ncm|cest|cfop|cclasstrib|cst|classifica[cç][aã]o fiscal)\b/i,
    termos: 'NCM CEST CFOP cClassTrib CST tabela oficial classificação fiscal',
    dominios: ['gov.br', 'confaz.fazenda.gov.br', 'sped.rfb.gov.br', 'nfe.fazenda.gov.br', 'siscomex.gov.br'],
  },
  {
    id: 'difal',
    padrao: /\b(difal|diferencial de al[ií]quota|lc 190)\b/i,
    termos: 'DIFAL diferencial de alíquota LC 190/2022 EC 87/2015',
    dominios: ['planalto.gov.br', 'confaz.fazenda.gov.br', 'gov.br', 'in.gov.br'],
  },
  {
    id: 'icms-st',
    padrao: /\b(icms.?st|substitui[cç][aã]o tribut[aá]ria|mva|margem de valor agregado|conv[eê]nio icms|protocolo icms)\b/i,
    termos: 'ICMS ST substituição tributária Convênio ICMS Protocolo ICMS CEST',
    dominios: ['confaz.fazenda.gov.br', 'gov.br', 'planalto.gov.br', 'in.gov.br'],
  },
  {
    id: 'pis-cofins',
    padrao: /\b(pis|cofins|contribui[cç][oõ]es sociais)\b/i,
    termos: 'PIS COFINS Lei 10.637/2002 Lei 10.833/2003 IN RFB 2.121/2022',
    dominios: ['planalto.gov.br', 'gov.br', 'in.gov.br', 'sped.rfb.gov.br'],
  },
  {
    id: 'sped',
    padrao: /\b(sped|efd|ecd|ecf|dctf|e\-fd|escritura[cç][aã]o digital)\b/i,
    termos: 'SPED EFD ECD ECF DCTF Guia Prático Receita Federal',
    dominios: ['sped.rfb.gov.br', 'gov.br', 'in.gov.br', 'planalto.gov.br'],
  },
  {
    id: 'reforma',
    padrao: /\b(ibs|cbs|reforma tribut[aá]ria|imposto seletivo|lc 214|ec 132)\b/i,
    termos: 'IBS CBS LC 214/2025 EC 132/2023 Imposto Seletivo',
    dominios: ['planalto.gov.br', 'gov.br', 'confaz.fazenda.gov.br', 'in.gov.br', 'sped.rfb.gov.br'],
  },
  {
    id: 'icms',
    padrao: /\bicms\b/i,
    termos: 'ICMS legislação estadual regulamento convênio ajuste SINIEF',
    dominios: ['confaz.fazenda.gov.br', 'gov.br', 'planalto.gov.br', 'in.gov.br'],
  },
];

export function montarConsultaBusca(pergunta) {
  const tema = TEMAS_BUSCA.find((item) => item.padrao.test(pergunta)) ?? {
    id: 'geral',
    termos: 'legislação tributária norma oficial orientação fiscal',
    dominios: [...DOMINIOS_OFICIAIS, ...DOMINIOS_TECNICOS],
  };
  const dominios = [...new Set([...tema.dominios, ...DOMINIOS_TECNICOS])];
  const filtro = dominios.map((dominio) => 'site:' + dominio).join(' OR ');
  return {
    tema: tema.id,
    dominios,
    consulta: pergunta + ' ' + tema.termos + ' (' + filtro + ')',
  };
}

const DOMINIOS_TECNICOS = [
  'contabeis.com.br', 'conjur.com.br', 'jota.info', 'migalhas.com.br',
  'econeteditora.com.br', 'iob.com.br', 'taxgroup.com.br',
  'portaltributario.com.br',
];
function decodificarHtml(valor) {
  return String(valor ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}
function textoLimpo(valor, limite = 1100) {
  return decodificarHtml(String(valor ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ').trim().slice(0, limite);
}
export function classificarUrl(href) {
  try {
    const url = new URL(decodificarHtml(href), 'https://duckduckgo.com');
    const final = new URL(url.searchParams.get('uddg') || url.href);
    if (final.protocol !== 'https:' || final.username || final.password || final.port) return null;
    const host = final.hostname.toLowerCase();
    if (DOMINIOS_OFICIAIS.some((d) => host === d || host.endsWith('.' + d))) {
      return { url: final.href, oficial: true };
    }
    if (DOMINIOS_TECNICOS.some((d) => host === d || host.endsWith('.' + d))) {
      return { url: final.href, oficial: false };
    }
    return null;
  } catch { return null; }
}

const LIMITE_CORPO_EXTERNO_BYTES = 2_000_000;
async function lerTextoLimitado(resposta, limite = LIMITE_CORPO_EXTERNO_BYTES) {
  const leitor = resposta.body?.getReader?.();
  if (!leitor) return (await resposta.text()).slice(0, limite);
  const partes = []; let total = 0;
  for (;;) { const { done, value } = await leitor.read(); if (done) break;
    total += value.byteLength; if (total > limite) { await leitor.cancel(); break; } partes.push(value); }
  const bytes = new Uint8Array(partes.reduce((n, p) => n + p.byteLength, 0));
  let pos = 0; for (const parte of partes) { bytes.set(parte, pos); pos += parte.byteLength; }
  return decodificarBytesHtml(bytes, resposta.headers.get('content-type') ?? '');
}
// Páginas oficiais antigas (Planalto) ainda servem ISO-8859-1/Windows-1252;
// decodificar tudo como UTF-8 gerava "�" nos resumos. Respeita o charset do
// cabeçalho/meta e, sem declaração, tenta UTF-8 e recai para Windows-1252
// quando há muitos caracteres de substituição.
export function decodificarBytesHtml(bytes, contentType = '') {
  const declarado = /charset=([a-z0-9_-]+)/i.exec(contentType)?.[1]
    ?? /<meta[^>]+charset=["']?([a-z0-9_-]+)/i.exec(new TextDecoder('ascii').decode(bytes.slice(0, 2048)))?.[1];
  const tentar = (rotulo) => { try { return new TextDecoder(rotulo).decode(bytes); } catch { return null; } };
  if (declarado) {
    const texto = tentar(declarado.toLowerCase().replace('iso-8859-1', 'windows-1252'));
    if (texto !== null) return texto;
  }
  const utf8 = new TextDecoder('utf-8').decode(bytes);
  const substituicoes = (utf8.match(/\uFFFD/g) ?? []).length;
  if (substituicoes > 3) return tentar('windows-1252') ?? utf8;
  return utf8;
}
async function enriquecerComConteudo(item, fetchImpl) {
  try {
    const resposta = await fetchImpl(item.fonteUrl, {
      // Não seguir redirecionamentos para fora da allowlist validada.
      redirect: 'manual',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; WLFAssistenteFiscal/1.0)' },
      // Atos do Planalto podem ser páginas longas; conceda mais tempo para
      // recuperar o texto integral antes de classificar a fonte como indisponível.
      signal: AbortSignal.timeout(
        item.fonteUrl.includes('planalto.gov.br') || item.fonteUrl.includes('www.gov.br') ? 12000 : 4500,
      ),
    });
    const tipo = resposta.headers.get('content-type') ?? '';
    if (!resposta.ok || !/text\/html|application\/xhtml\+xml/i.test(tipo)) return item;

    const html = await lerTextoLimitado(resposta);
    // Prioriza o corpo semântico do documento para reduzir menus e elementos
    // de navegação misturados ao texto normativo recuperado.
    const principal = html.match(/<(main|article)\b[^>]*>([\s\S]*?)<\/\1>/i)?.[2] ?? html;
    const corpo = principal
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|header|footer|nav|aside|form|iframe)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<br\s*\/?>(?=.)/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|article|section|tr)>/gi, '. ')
      .replace(/<[^>]+>/g, ' ');
    const texto = textoLimpo(corpo, 1500);
    if (texto.length < 180) return item;

    const combinado = [item.texto, texto]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1550);
    return { ...item, texto: combinado, conteudoPagina: true };
  } catch {
    // Se a página bloquear acesso, a pesquisa continua usando título e resumo do índice.
    return item;
  }
}

const FONTES_NORMATIVAS_REFORMA = [
  {
    id: 'web-normativa-lc214',
    titulo: 'Lei Complementar nº 214/2025 — texto compilado',
    tipo: 'legislacao',
    data: '2025-01-16',
    fonteNome: 'Planalto — Lei Complementar nº 214/2025',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214compilado.htm',
  },
  {
    id: 'web-normativa-ec132',
    titulo: 'Emenda Constitucional nº 132/2023',
    tipo: 'legislacao',
    data: '2023-12-20',
    fonteNome: 'Planalto — Emenda Constitucional nº 132/2023',
    fonteUrl: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
  },
];

async function pesquisarNormasPrimarias(pergunta, fetchImpl) {
  if (!/\b(ibs|cbs|reforma tribut[aá]ria|imposto seletivo)\b/i.test(pergunta)) return [];
  const selecionadas = await Promise.all(FONTES_NORMATIVAS_REFORMA.map(async (fonte) => {
    const item = await enriquecerComConteudo({ ...fonte, texto: '' }, fetchImpl);
    return item.conteudoPagina ? item : null;
  }));
  return selecionadas.filter(Boolean).map(({ conteudoPagina, ...item }) => ({
    ...item,
    fonteContexto: 'conteúdo textual da página recuperado',
  }));
}

const ORIENTACOES_REFORMA_RECEITA = [
  {
    id: 'web-rfb-orientacoes-reforma',
    titulo: 'Receita Federal — Reforma Tributária: orientações oficiais sobre IBS e CBS',
    tipo: 'guia',
    data: 'Data não informada',
    fonteNome: 'Receita Federal do Brasil — orientações da Reforma Tributária',
    fonteUrl: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria',
  },
];

async function pesquisarOrientacoesOficiaisReforma(pergunta, fetchImpl) {
  if (!/\b(ibs|cbs|reforma tribut[aá]ria|imposto seletivo)\b/i.test(pergunta)) return [];
  const selecionadas = await Promise.all(ORIENTACOES_REFORMA_RECEITA.map(async (fonte) => {
    const item = await enriquecerComConteudo({ ...fonte, texto: '' }, fetchImpl);
    return item.conteudoPagina ? item : null;
  }));
  return selecionadas.filter(Boolean).map(({ conteudoPagina, ...item }) => ({
    ...item,
    prioridadeOficial: true,
    fonteContexto: 'conteúdo textual da página recuperado',
  }));
}

async function pesquisarFontesDiretasReforma(pergunta, fetchImpl) {
  const [normas, orientacoes] = await Promise.all([
    pesquisarNormasPrimarias(pergunta, fetchImpl),
    pesquisarOrientacoesOficiaisReforma(pergunta, fetchImpl),
  ]);
  return [...normas, ...orientacoes];
}

export async function pesquisarFontesOficiais(pergunta, fetchImpl = fetch) {
  // Em consultas sobre IBS/CBS/Reforma, prioriza atos primários e orientações
  // oficiais consultados diretamente. Isso evita depender do índice de terceiros
  // quando as fontes normativas já respondem à pergunta e reduz a latência.
  // Se nenhuma fonte primária estiver acessível, mantém o fluxo de busca geral.
  if (/\b(ibs|cbs|reforma tribut[aá]ria|imposto seletivo)\b/i.test(pergunta)) {
    const fontesDiretas = await pesquisarFontesDiretasReforma(pergunta, fetchImpl);
    if (fontesDiretas.length > 0) {
      return fontesDiretas.slice(0, 4).map(({ prioridadeOficial, conteudoPagina, ...item }) => ({
        ...item,
        fonteContexto: item.fonteContexto ?? (conteudoPagina
          ? 'conteúdo textual da página recuperado'
          : 'título e resumo do índice de busca'),
      }));
    }
  }
  const plano = montarConsultaBusca(pergunta);
  const consulta = plano.consulta;
  const url = new URL('https://html.duckduckgo.com/html/');
  url.searchParams.set('q', consulta);
  let resposta;
  try {
    resposta = await fetchImpl(url.href, {
      // Não seguir redirecionamento do índice para destino não validado.
      redirect: 'manual',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; WLFAssistenteFiscal/1.0)' },
      signal: AbortSignal.timeout(8500),
    });
  } catch {
    return pesquisarFontesDiretasReforma(pergunta, fetchImpl);
  }
  if (!resposta.ok) return pesquisarFontesDiretasReforma(pergunta, fetchImpl);
  const html = await lerTextoLimitado(resposta);
  const resultados = [];
  const anchors = [...html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  for (const match of anchors) {
    const classificado = classificarUrl(match[1]);
    if (!classificado || resultados.some((item) => item.fonteUrl === classificado.url)) continue;
    const trecho = html.slice(match.index, match.index + 2600);
    const snippetMatch = trecho.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/[^>]+>/i);
    const titulo = textoLimpo(match[2]);
    const resumo = textoLimpo(snippetMatch?.[1] ?? '');
    if (!titulo || resumo.length < 35) continue;
    resultados.push({
      id: 'web-' + (resultados.length + 1),
      titulo,
      texto: resumo,
      tipo: classificado.oficial ? 'legislacao' : 'guia',
      data: new Date().toISOString().slice(0, 10),
      fonteNome: new URL(classificado.url).hostname,
      fonteUrl: classificado.url,
      prioridadeOficial: classificado.oficial,
    });
  }
  // Consulta atos primários mesmo quando o índice trouxe resultados. Assim,
  // uma busca secundária não ocupa o lugar da norma oficial nem deixa a pesquisa
  // depender apenas de título/resumo quando o texto normativo está acessível.
  const fontesDiretas = await pesquisarFontesDiretasReforma(pergunta, fetchImpl);
  for (const fonte of fontesDiretas) {
    const existente = resultados.findIndex((item) => item.fonteUrl === fonte.fonteUrl);
    if (existente >= 0) {
      resultados[existente] = { ...resultados[existente], ...fonte, prioridadeOficial: true };
    } else {
      resultados.push({ ...fonte, prioridadeOficial: true });
    }
  }
  // Preserva um conjunto balanceado: atos primários primeiro, uma orientação
  // oficial aplicável e uma referência técnica complementar quando disponível.
  resultados.sort((a, b) =>
    Number(b.fonteNome.startsWith('Planalto')) - Number(a.fonteNome.startsWith('Planalto'))
    || Number(b.id === 'web-rfb-orientacoes-reforma') - Number(a.id === 'web-rfb-orientacoes-reforma')
    || Number(b.prioridadeOficial) - Number(a.prioridadeOficial),
  );
  const atosPrimarios = resultados.filter((item) => item.fonteNome.startsWith('Planalto'));
  const orientacoesPrimarias = resultados.filter((item) => item.prioridadeOficial && !item.fonteNome.startsWith('Planalto'));
  const complementares = resultados.filter((item) => !item.prioridadeOficial);
  const filaSelecionada = [
    ...atosPrimarios,
    ...orientacoesPrimarias.slice(0, 1),
    ...complementares.slice(0, 1),
    ...orientacoesPrimarias.slice(1),
    ...complementares.slice(1),
  ].slice(0, 4);
  const selecionados = await Promise.all(
    filaSelecionada.map((item) =>
      item.fonteContexto ? item : enriquecerComConteudo(item, fetchImpl),
    ),
  );
  return selecionados.map(({ prioridadeOficial, conteudoPagina, ...item }) => ({
    ...item,
    // Preserva o nível de recuperação já confirmado para os atos primários.
    fonteContexto: item.fonteContexto ?? (conteudoPagina
      ? 'conteúdo textual da página recuperado'
      : 'título e resumo do índice de busca'),
  }));
}
