import { truncar } from './util.mjs';

/**
 * Resumo semanal em rascunho: agrupa publicações do Radar por semana civil
 * (segunda a domingo, no fuso de São Paulo) e gera um Markdown para revisão
 * editorial humana. Nada é publicado automaticamente pelo site.
 */

const FORMATADOR_SP = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function dataSaoPauloISO(valor) {
  const data = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(data.getTime())) return null;
  const partes = FORMATADOR_SP.formatToParts(data);
  const obter = (tipo) => partes.find((parte) => parte.type === tipo)?.value ?? '';
  return `${obter('year')}-${obter('month')}-${obter('day')}`;
}

export function dataISOValida(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso ?? ''))) return false;
  const [ano, mes, dia] = String(iso).split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

function paraDataUTC(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

function deDataUTC(data) {
  const ano = String(data.getUTCFullYear()).padStart(4, '0');
  const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(data.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function somarDias(iso, dias) {
  const data = paraDataUTC(iso);
  data.setUTCDate(data.getUTCDate() + dias);
  return deDataUTC(data);
}

/** Semana civil de segunda a domingo que contém a data de referência. */
export function intervaloSemana(dataReferencia) {
  if (!dataISOValida(dataReferencia)) {
    throw new Error(`Data de referência inválida: ${dataReferencia}`);
  }
  const data = paraDataUTC(dataReferencia);
  const diaSemana = data.getUTCDay();
  const recuo = diaSemana === 0 ? -6 : 1 - diaSemana;
  const inicio = somarDias(dataReferencia, recuo);
  const fim = somarDias(inicio, 6);
  return { inicio, fim, dataReferencia };
}

export function formatarDataCurta(iso) {
  if (!dataISOValida(iso)) return iso ?? '';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

export function rotuloPeriodo(inicio, fim) {
  return `${formatarDataCurta(inicio)} a ${formatarDataCurta(fim)}`;
}

export function dataDaNoticia(noticia) {
  const data = noticia?.publicadoEm || noticia?.coletadoEm || '';
  if (!data) return null;
  return dataSaoPauloISO(data);
}

const PESO_RELEVANCIA = { Urgente: 0, Relevante: 1, 'Atenção': 2, Informativo: 3 };

export function ordenarNoticiasSemana(noticias) {
  return [...noticias].sort((a, b) => {
    const pesoA = PESO_RELEVANCIA[a.relevancia] ?? 9;
    const pesoB = PESO_RELEVANCIA[b.relevancia] ?? 9;
    if (pesoA !== pesoB) return pesoA - pesoB;
    const dataA = a.publicadoEm || a.coletadoEm || '';
    const dataB = b.publicadoEm || b.coletadoEm || '';
    if (dataA !== dataB) return dataB.localeCompare(dataA);
    return String(a.id ?? '').localeCompare(String(b.id ?? ''));
  });
}

export function selecionarNoticiasDaSemana(noticias, inicio, fim) {
  return ordenarNoticiasSemana(
    noticias.filter((noticia) => {
      const data = dataDaNoticia(noticia);
      return Boolean(data) && data >= inicio && data <= fim;
    }),
  );
}

export function agruparPorCategoria(noticias) {
  const mapa = new Map();
  for (const noticia of noticias) {
    const categoria = noticia.categoria || 'Sem categoria';
    if (!mapa.has(categoria)) mapa.set(categoria, []);
    mapa.get(categoria).push(noticia);
  }
  return [...mapa.entries()]
    .map(([categoria, itens]) => ({ categoria, itens: ordenarNoticiasSemana(itens) }))
    .sort((a, b) => b.itens.length - a.itens.length || a.categoria.localeCompare(b.categoria, 'pt-BR'));
}

export function itensComPrazo(noticias) {
  return ordenarNoticiasSemana(noticias).filter((noticia) => Boolean(noticia.prazo));
}

function escaparMarkdown(texto) {
  return String(texto ?? '').replace(/([\[\]])/g, '\\$1');
}

function fonteDoItem(noticia) {
  return noticia.orgao || noticia.fonte || 'Fonte oficial';
}

function situacaoVerificacao(noticia) {
  return noticia.verificado ? 'verificado' : 'não verificado';
}

export function gerarResumoMarkdown({
  noticias,
  dataReferencia = dataSaoPauloISO(new Date()),
  geradoEm = new Date().toISOString(),
}) {
  const { inicio, fim } = intervaloSemana(dataReferencia);
  const selecionadas = selecionarNoticiasDaSemana(noticias, inicio, fim);
  const grupos = agruparPorCategoria(selecionadas);
  const comPrazo = itensComPrazo(selecionadas);
  const verificados = selecionadas.filter((noticia) => noticia.verificado).length;
  const fontes = new Set(selecionadas.map((noticia) => noticia.fonte || noticia.orgao).filter(Boolean));

  const linhas = [
    '---',
    'tipo: "resumo-semanal"',
    'status: "rascunho"',
    'revisado: false',
    'publicado: false',
    `periodoInicio: "${inicio}"`,
    `periodoFim: "${fim}"`,
    `geradoEm: "${geradoEm}"`,
    `totalSelecionados: ${selecionadas.length}`,
    `verificados: ${verificados}`,
    '---',
    '',
    `# Resumo semanal do Radar Tributário — ${rotuloPeriodo(inicio, fim)}`,
    '',
    '> **RASCUNHO PARA REVISÃO EDITORIAL.** Este arquivo foi gerado automaticamente a partir do acervo do Radar Tributário e não foi publicado no site. Nenhuma afirmação deve ser publicada sem conferência humana nas fontes oficiais.',
    '',
    '## Panorama da semana',
    '',
    `- Publicações selecionadas: **${selecionadas.length}**.`,
    `- Categorias com publicações: **${grupos.length}**.`,
    `- Fontes ou órgãos identificados: **${fontes.size}**.`,
    `- Itens marcados como verificados: **${verificados}** de ${selecionadas.length}.`,
    '',
  ];

  if (selecionadas.length === 0) {
    linhas.push(
      'Nenhuma publicação do acervo foi localizada nessa semana. Antes de publicar qualquer resumo, confirme se a coleta rodou e se o período está correto.',
      '',
    );
  } else {
    for (const grupo of grupos) {
      linhas.push(`### ${grupo.categoria}`, '');
      for (const noticia of grupo.itens) {
        const data = dataDaNoticia(noticia) || 'data não informada';
        const resumoCurto = truncar(noticia.oQueMudou || noticia.resumo || noticia.resumoOficial || '', 220);
        linhas.push(
          `- **${escaparMarkdown(noticia.titulo || 'Publicação sem título')}** — ${escaparMarkdown(fonteDoItem(noticia))} — ${formatarDataCurta(data)} — relevância ${noticia.relevancia || 'não informada'} — ${situacaoVerificacao(noticia)}.`,
        );
        if (resumoCurto) {
          linhas.push(`  - Trecho do resumo automático (não revisado): ${escaparMarkdown(resumoCurto)}`);
        }
        if (noticia.url) {
          linhas.push(
            `  - ${noticia.naturezaFonte === 'analise_juridica' ? 'Fonte externa (análise complementar)' : 'Fonte oficial'}: ${noticia.url}`,
          );
        }
        if (noticia.id) {
          linhas.push(`  - No Radar: /radar-tributario/${noticia.id}`);
        }
      }
      linhas.push('');
    }

    linhas.push('## Prazos e datas citados', '');
    if (comPrazo.length === 0) {
      linhas.push('Nenhum prazo foi preenchido nas publicações selecionadas.', '');
    } else {
      for (const noticia of comPrazo) {
        linhas.push(
          `- ${escaparMarkdown(noticia.titulo)} — prazo citado: **${escaparMarkdown(noticia.prazo)}** — [Radar](/radar-tributario/${noticia.id}).`,
        );
      }
      linhas.push('');
    }
  }

  linhas.push(
    '## Checklist editorial obrigatório',
    '',
    '- [ ] Conferir cada título, data, prazo e link na fonte oficial.',
    '- [ ] Remover itens sem relação com a semana ou fora do escopo fiscal.',
    '- [ ] Revisar os resumos automáticos e não tratar rascunho como conteúdo verificado.',
    '- [ ] Separar fato publicado de orientação interna da WLF.',
    '- [ ] Confirmar se a data de revisão editorial será real antes de publicar.',
    '- [ ] Publicar somente após revisão humana e novo `npm run verify`.',
    '',
    '> Observação: este rascunho não altera nenhuma página do site e não é exibido automaticamente no Radar.',
    '',
  );

  return {
    inicio,
    fim,
    total: selecionadas.length,
    markdown: linhas.join('\n'),
  };
}

export function nomeArquivoResumo(inicio) {
  return `resumo-semanal-${inicio}.md`;
}
