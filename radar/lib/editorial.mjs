import { limparTexto, slugify, truncar } from './util.mjs';
import { dataSaoPauloISO, formatarDataCurta, dataDaNoticia } from './resumo-semanal.mjs';

/**
 * Rascunhos editoriais assistidos: montagem determinística a partir de notícias
 * reais do Radar e, opcionalmente, redação assistida por IA. O resultado fica
 * sempre marcado como rascunho, com revisado=false e publicado=false.
 */

function contemUrl(texto) {
  return /https?:\/\/|www\./i.test(String(texto ?? ''));
}

function escaparMarkdown(texto) {
  return String(texto ?? '').replace(/([\[\]])/g, '\\$1');
}

function limparCampo(valor, max = 1200) {
  return truncar(limparTexto(valor ?? ''), max);
}

/**
 * Normaliza e valida estruturalmente a resposta de IA para um rascunho.
 * Retorna null se o formato mínimo não for atendido.
 */
export function normalizarRascunhoEditorial(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;

  const titulo = limparCampo(json.titulo, 160);
  const linhaFina = limparCampo(json.linhaFina, 240);
  const abertura = limparCampo(json.abertura, 1800);
  if (titulo.length < 10 || abertura.length < 40) return null;

  const secoesBrutas = Array.isArray(json.secoes) ? json.secoes : [];
  const secoes = [];
  for (const secao of secoesBrutas) {
    if (!secao || typeof secao !== 'object') continue;
    const tituloSecao = limparCampo(secao.titulo, 140);
    const paragrafos = Array.isArray(secao.paragrafos)
      ? secao.paragrafos.map((p) => limparCampo(p, 1200)).filter(Boolean)
      : [];
    const itens = Array.isArray(secao.itens)
      ? secao.itens.map((item) => limparCampo(item, 500)).filter(Boolean)
      : [];
    if (!tituloSecao || (paragrafos.length === 0 && itens.length === 0)) continue;
    secoes.push({
      titulo: tituloSecao,
      paragrafos,
      ...(itens.length > 0 ? { itens } : {}),
    });
  }
  if (secoes.length === 0 || secoes.length > 10) return null;

  const perguntasRevisao = Array.isArray(json.perguntasRevisao)
    ? json.perguntasRevisao.map((item) => limparCampo(item, 260)).filter(Boolean).slice(0, 8)
    : [];

  return { titulo, linhaFina, abertura, secoes, perguntasRevisao };
}

/** Confere regras de segurança editorial que a saída de IA precisa respeitar. */
export function validarRascunhoEditorial(rascunho) {
  const erros = [];
  if (!rascunho || typeof rascunho !== 'object') {
    return { ok: false, erros: ['Rascunho ausente ou inválido.'] };
  }
  if ((rascunho.titulo ?? '').length < 10) erros.push('Título curto demais.');
  if ((rascunho.abertura ?? '').length < 40) erros.push('Abertura curta demais.');
  if (!Array.isArray(rascunho.secoes) || rascunho.secoes.length === 0) {
    erros.push('Rascunho sem seções.');
  }

  const textos = [
    rascunho.titulo,
    rascunho.linhaFina,
    rascunho.abertura,
    ...(rascunho.secoes ?? []).flatMap((secao) => [
      secao.titulo,
      ...(secao.paragrafos ?? []),
      ...(secao.itens ?? []),
    ]),
    ...(rascunho.perguntasRevisao ?? []),
  ];
  if (textos.some((texto) => contemUrl(texto))) {
    erros.push('Texto gerado não pode conter URLs; as fontes são anexadas pelo sistema.');
  }
  return { ok: erros.length === 0, erros };
}

export function montarRascunhoBase({ noticias, tema = 'Reforma Tributária', titulo = null }) {
  const ordenadas = [...noticias].sort((a, b) => {
    const dataA = a.publicadoEm || a.coletadoEm || '';
    const dataB = b.publicadoEm || b.coletadoEm || '';
    return dataB.localeCompare(dataA) || String(a.id).localeCompare(String(b.id));
  });
  if (ordenadas.length === 0) throw new Error('Selecione ao menos uma notícia para o rascunho.');

  const categorias = [...new Set(ordenadas.map((noticia) => noticia.categoria).filter(Boolean))];
  const prazoItens = ordenadas.filter((noticia) => noticia.prazo || noticia.acaoSugerida);
  const itensPublicados = ordenadas.map((noticia) => {
    const resumo = truncar(noticia.oQueMudou || noticia.resumo || noticia.resumoOficial || '', 300);
    const data = dataDaNoticia(noticia);
    const meta = [noticia.orgao || noticia.fonte, data ? formatarDataCurta(data) : null]
      .filter(Boolean)
      .join(' · ');
    return `${noticia.titulo}${meta ? ` (${meta})` : ''}${resumo ? `: ${resumo}` : ''}`;
  });

  const secoes = [
    {
      titulo: 'O que foi publicado',
      paragrafos: [
        `Seleção de ${ordenadas.length} ${ordenadas.length === 1 ? 'publicação oficial' : 'publicações oficiais'} do acervo do Radar Tributário sobre ${tema}${categorias.length ? ` (categorias: ${categorias.join(', ')})` : ''}. Os tópicos abaixo resumem apenas o que está registrado nos itens selecionados.`,
      ],
      itens: itensPublicados,
    },
    {
      titulo: 'Prazos e ações sugeridas',
      paragrafos:
        prazoItens.length > 0
          ? ['Os campos abaixo foram preenchidos nos itens selecionados e precisam ser conferidos na fonte oficial antes de qualquer publicação.']
          : ['Nenhum prazo ou ação sugerida foi preenchido nos itens selecionados. Não inferir datas ou obrigações sem conferir a fonte oficial.'],
      ...(prazoItens.length > 0
        ? {
            itens: prazoItens.map((noticia) => {
              const partes = [];
              if (noticia.prazo) partes.push(`Prazo citado: ${noticia.prazo}`);
              if (noticia.acaoSugerida) partes.push(`Ação sugerida: ${noticia.acaoSugerida}`);
              return `${noticia.titulo} — ${partes.join('; ')}`;
            }),
          }
        : {}),
    },
    {
      titulo: 'Limites deste rascunho',
      paragrafos: [
        'Este material é um rascunho de apoio editorial. Não afirma que a regra se aplica ao caso de um leitor específico, não promete resultado ou economia tributária e não substitui a leitura da legislação e das fontes oficiais.',
        'Antes de publicar, confira títulos, datas, prazos e links; separe fato publicado de orientação da WLF; e registre a data real da revisão editorial.',
      ],
    },
  ];

  return {
    titulo: titulo || `${tema}: o que as publicações oficiais recentes mostram`,
    linhaFina: `Rascunho editorial sobre ${tema} a partir de ${ordenadas.length} ${ordenadas.length === 1 ? 'publicação oficial' : 'publicações oficiais'} do Radar.`,
    abertura: `Esta é uma proposta de texto editorial sobre ${tema}, montada a partir de ${ordenadas.length} ${ordenadas.length === 1 ? 'item' : 'itens'} do Radar Tributário. O rascunho precisa de revisão humana e não deve ser publicado como está.`,
    secoes,
    perguntasRevisao: [
      'Os títulos e prazos citados correspondem exatamente ao texto oficial?',
      'Algum item está fora do escopo fiscal ou foi superado por ato posterior?',
      'O texto separa fato publicado, resumo automático e orientação da WLF?',
      'A data de revisão editorial será real e as fontes oficiais estão linkadas?',
    ],
  };
}

const PALAVRAS_IGNORADAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'para', 'com', 'sobre', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'os', 'as', 'em', 'por', 'ao', 'aos', 'que', 'como',
]);

function normalizarTema(texto) {
  return limparTexto(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function termosDoTema(tema) {
  return normalizarTema(tema)
    .split(' ')
    .filter((palavra) => palavra.length >= 3 && !PALAVRAS_IGNORADAS.has(palavra));
}

export function noticiasDoTema(noticias, tema) {
  const termos = termosDoTema(tema);
  if (termos.length === 0) return [...noticias];
  return noticias.filter((noticia) => {
    const texto = normalizarTema(
      [noticia.titulo, noticia.categoria, noticia.resumo, noticia.resumoOficial, noticia.oQueMudou].join(' '),
    );
    return termos.some((termo) => ` ${texto} `.includes(` ${termo} `));
  });
}

export function listarFontesEditorial(noticias) {
  return [...noticias]
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((noticia) => ({
      id: noticia.id,
      titulo: noticia.titulo,
      orgao: noticia.orgao || noticia.fonte || 'Fonte oficial',
      url: noticia.url,
      categoria: noticia.categoria,
      data: dataDaNoticia(noticia),
      verificado: Boolean(noticia.verificado),
      radarPath: `/radar-tributario/${noticia.id}`,
    }));
}

export function renderizarRascunhoEditorial({
  rascunho,
  noticias,
  tema = 'Reforma Tributária',
  geradoEm = new Date().toISOString(),
  iaUtilizada = false,
  iaModelo = null,
}) {
  const fontes = listarFontesEditorial(noticias);
  const linhas = [
    '---',
    'tipo: "editorial-assistido"',
    'status: "rascunho"',
    'revisado: false',
    'publicado: false',
    `tema: "${String(tema).replace(/"/g, '\\"')}"`,
    `geradoEm: "${geradoEm}"`,
    `iaUtilizada: ${iaUtilizada ? 'true' : 'false'}`,
    `iaModelo: ${iaModelo ? JSON.stringify(iaModelo) : 'null'}`,
    `totalFontes: ${fontes.length}`,
    '---',
    '',
    '> **RASCUNHO ASSISTIDO PARA REVISÃO EDITORIAL.** Não publicado. O texto pode ter sido apoiado por IA ou montado por modelo automático e exige conferência humana nas fontes oficiais antes de qualquer uso público.',
    '',
    `# ${escaparMarkdown(rascunho.titulo)}`,
    '',
  ];
  if (rascunho.linhaFina) {
    linhas.push(`*${escaparMarkdown(rascunho.linhaFina)}*`, '');
  }
  linhas.push(escaparMarkdown(rascunho.abertura), '');

  for (const secao of rascunho.secoes) {
    linhas.push(`## ${escaparMarkdown(secao.titulo)}`, '');
    for (const paragrafo of secao.paragrafos ?? []) {
      linhas.push(escaparMarkdown(paragrafo), '');
    }
    if (secao.itens?.length) {
      for (const item of secao.itens) linhas.push(`- ${escaparMarkdown(item)}`);
      linhas.push('');
    }
  }

  if (rascunho.perguntasRevisao?.length) {
    linhas.push('## Perguntas para a revisão humana', '');
    for (const pergunta of rascunho.perguntasRevisao) {
      linhas.push(`- [ ] ${escaparMarkdown(pergunta)}`);
    }
    linhas.push('');
  }

  linhas.push('## Fontes e publicações citadas', '');
  for (const fonte of fontes) {
    const data = fonte.data ? `${formatarDataCurta(fonte.data)} — ` : '';
    linhas.push(
      `- ${data}**${escaparMarkdown(fonte.titulo)}** — ${escaparMarkdown(fonte.orgao)} — ${fonte.verificado ? 'verificado' : 'não verificado'} — Fonte oficial: ${fonte.url} — No Radar: ${fonte.radarPath}`,
    );
  }
  linhas.push(
    '',
    '## Checklist editorial obrigatório',
    '',
    '- [ ] Conferir cada afirmação, número, data e prazo na fonte oficial.',
    '- [ ] Remover qualquer trecho sem sustentação nos documentos citados.',
    '- [ ] Não publicar como verificado sem trecho de apoio conferido.',
    '- [ ] Ajustar linguagem para evitar alarmismo ou promessa de economia tributária.',
    '- [ ] Definir a data real de revisão editorial e rodar `npm run verify`.',
    '',
  );

  return {
    markdown: linhas.join('\n'),
    fontes,
    nomeSugerido: `editorial-${slugify(tema, 48) || 'tema'}-${dataSaoPauloISO(new Date(geradoEm)) || 'rascunho'}.md`,
  };
}
