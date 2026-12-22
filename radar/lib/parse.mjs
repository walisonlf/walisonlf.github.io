import { XMLParser } from 'fast-xml-parser';
import { load } from '../../scripts/lib/dom.mjs';
import {
  canonizarUrl,
  chaveTitulo,
  dataISO,
  dataDoTitulo,
  limparTexto,
  truncar,
  urlSegura,
} from './util.mjs';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  trimValues: true,
  parseTagValue: false,
  cdataPropName: '#cdata',
});

function lista(valor) {
  if (valor === null || valor === undefined) return [];
  return Array.isArray(valor) ? valor : [valor];
}

function textoNo(valor) {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'string' || typeof valor === 'number') return String(valor);
  if (Array.isArray(valor)) return textoNo(valor[0]);
  if (typeof valor === 'object') {
    return textoNo(valor['#text'] ?? valor['#cdata'] ?? valor.text ?? '');
  }
  return '';
}

function textosNo(valor) {
  if (valor === null || valor === undefined) return [];
  if (Array.isArray(valor)) return valor.flatMap(textosNo);
  if (typeof valor === 'string' || typeof valor === 'number') {
    const texto = limparTexto(String(valor));
    return texto ? [texto] : [];
  }
  if (typeof valor === 'object') {
    const texto = limparTexto(textoNo(valor));
    return texto ? [texto] : [];
  }
  return [];
}

function categoriasDoItem(item) {
  const categorias = [
    ...textosNo(item.category),
    ...textosNo(item.subject),
    ...textosNo(item['dc:subject']),
  ];
  return [...new Set(categorias)].join(' | ');
}

function linkDoItem(item) {
  const candidatos = [];
  const links = lista(item.link);
  for (const link of links) {
    if (typeof link === 'string') candidatos.push(link);
    else if (link && typeof link === 'object') {
      const rel = String(link['@_rel'] ?? '');
      if (!rel || rel === 'alternate') {
        candidatos.push(String(link['@_href'] ?? textoNo(link)));
      }
    }
  }
  if (candidatos.length === 0) {
    const guid = item.guid;
    const permalink = guid && typeof guid === 'object' ? guid['@_isPermaLink'] !== 'false' : true;
    if (permalink) candidatos.push(textoNo(guid));
  }
  if (candidatos.length === 0) candidatos.push(textoNo(item['@_about']));
  return candidatos.map((valor) => limparTexto(valor)).find((valor) => /^https?:\/\//i.test(valor)) ?? '';
}

function descricaoDoItem(item) {
  const candidatos = [
    item.description,
    item.summary,
    item.encoded,
    item.content,
    item['content'],
    item.subtitle,
  ];
  for (const candidato of candidatos) {
    const texto = limparTexto(textoNo(candidato));
    if (texto.length > 0) return truncar(texto, 1200);
  }
  return '';
}

function dataDoItem(item) {
  const candidatos = [
    item.pubDate,
    item.published,
    item.updated,
    item.date,
    item.created,
    item.issued,
    item.modified,
  ];
  for (const candidato of candidatos) {
    const data = dataISO(textoNo(candidato));
    if (data) return data;
  }
  return null;
}

/** Identifica a raiz do feed e devolve a lista de itens. */
function itensDoFeed(dados) {
  const raiz = dados?.RDF ?? dados?.rss ?? dados?.feed ?? dados?.channel ?? dados;
  const itens =
    raiz?.item ??
    raiz?.channel?.item ??
    raiz?.entry ??
    raiz?.channel?.entry ??
    dados?.item ??
    dados?.entry;
  return lista(itens);
}

/** Feeds do Plone/gov.br podem misturar pastas, imagens e links na listagem. */
function tipoDescartavel(item) {
  const tipo = textoNo(item.type).toLowerCase();
  return ['folder', 'collection', 'link', 'image', 'file'].includes(tipo);
}

export function parseFeed(xml, fonte) {
  let dados;
  try {
    dados = parser.parse(xml);
  } catch (erro) {
    throw new Error(`XML inválido em ${fonte.id}: ${erro.message}`);
  }

  const itens = itensDoFeed(dados);
  if (itens.length === 0) {
    throw new Error(`Nenhum item encontrado no feed ${fonte.id}.`);
  }

  return itens
    .map((item) => {
      if (tipoDescartavel(item)) return null;
      const titulo = limparTexto(textoNo(item.title ?? item['dc:title']));
      const urlOriginal = linkDoItem(item);
      const url = urlSegura(urlOriginal);
      if (!titulo || !url) return null;
      const publicadoEm = dataDoItem(item);
      return {
        titulo: truncar(titulo, 240),
        url,
        urlCanonica: canonizarUrl(url),
        chaveTitulo: chaveTitulo(titulo),
        resumoOriginal: descricaoDoItem(item),
        publicadoEm,
        categoriaOficial: categoriasDoItem(item),
        autor: limparTexto(textoNo(item.author ?? item.creator ?? item['dc:creator'])),
        fonteId: fonte.id,
      };
    })
    .filter(Boolean);
}

export function parseHtmlNoticias(html, fonte) {
  const seletores = fonte.seletores;
  if (!seletores?.item) {
    throw new Error(`Fonte HTML ${fonte.id} sem seletores configurados.`);
  }

  const $ = load(html);
  const base = fonte.url;
  const itens = [];

  $(seletores.item).each((_, elemento) => {
    const item = $(elemento);
    const noTitulo = item.find(seletores.titulo).first();
    const titulo = limparTexto(noTitulo.text()).replace(/\s*\(\.pdf[^)]*\)\s*$/i, '');
    const noLink = seletores.link ? item.find(seletores.link).first() : noTitulo;
    const href =
      noLink.attr('href') ?? noTitulo.attr('href') ?? item.find('a').first().attr('href') ?? '';
    const url = urlSegura(new URL(href, base).toString());
    if (!titulo || !url) return;

    let dataTexto = '';
    if (seletores.data) {
      dataTexto = limparTexto(item.find(seletores.data).first().text());
    } else if (seletores.dataRegex) {
      const encontrado = item.text().match(new RegExp(seletores.dataRegex, 'i'));
      dataTexto = encontrado?.[1] ?? '';
    }

    const categoriaOficial = seletores.categoriaOficial
      ? limparTexto(item.find(seletores.categoriaOficial).first().text())
      : '';

    let resumoOriginal = '';
    if (seletores.resumo) {
      const clone = item.find(seletores.resumo).first().clone();
      if (seletores.data) clone.find(seletores.data).remove();
      resumoOriginal = truncar(limparTexto(clone.text()), 1200);
    }

    // Atos normativos trazem a data do ato no título. A data exibida pelo
    // portal costuma ser a de disponibilização do PDF, às vezes dias depois.
    const publicadoEm = (fonte.dataDoTitulo && dataDoTitulo(titulo)) || dataISO(dataTexto);
    itens.push({
      titulo: truncar(titulo, 240),
      url,
      urlCanonica: canonizarUrl(url),
      chaveTitulo: chaveTitulo(titulo),
      resumoOriginal,
      publicadoEm,
      categoriaOficial,
      autor: '',
      fonteId: fonte.id,
    });
  });

  if (itens.length === 0) {
    throw new Error(`Nenhum item encontrado na página HTML ${fonte.id}. Seletores podem ter mudado.`);
  }

  return itens;
}

export function parsePlone(dados, fonte) {
  // Plone 6 (gov.br) expõe a pasta como JSON em /++api++/...?expand=items.
  // Pastas internas aparecem como "Document"; só notícias interessam.
  const itens = lista(dados?.items).filter((item) => item && item['@type'] === 'News Item');

  if (itens.length === 0) {
    throw new Error(`Nenhum item encontrado na API ${fonte.id}.`);
  }

  return itens
    .map((item) => {
      const titulo = limparTexto(item.title ?? item.nav_title ?? '');
      const url = urlSegura(item['@id'] ?? '');
      if (!titulo || !url) return null;
      return {
        titulo: truncar(titulo, 240),
        url,
        urlCanonica: canonizarUrl(url),
        chaveTitulo: chaveTitulo(titulo),
        resumoOriginal: truncar(limparTexto(item.description ?? ''), 1200),
        publicadoEm: dataISO(item.effective ?? item.created ?? null),
        categoriaOficial: limparTexto(item.type_title ?? ''),
        autor: limparTexto(item.creators?.[0] ?? ''),
        fonteId: fonte.id,
      };
    })
    .filter(Boolean);
}

export function parseFonte(conteudo, fonte) {
  if (fonte.tipo === 'rss' || fonte.tipo === 'atom') return parseFeed(conteudo, fonte);
  if (fonte.tipo === 'json') {
    let dados;
    try {
      dados = JSON.parse(conteudo);
    } catch (erro) {
      throw new Error(`JSON inválido em ${fonte.id}: ${erro.message}`);
    }
    return parsePlone(dados, fonte);
  }
  return parseHtmlNoticias(conteudo, fonte);
}
