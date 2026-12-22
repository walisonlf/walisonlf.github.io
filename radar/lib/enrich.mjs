import { load } from '../../scripts/lib/dom.mjs';
import { baixar } from './fetch.mjs';
import { limparTexto, truncar } from './util.mjs';

const IGNORAR = new Set([
  'notícias',
  'noticias',
  'compartilhe',
  'tags',
  'publicado',
  'categoria',
  'conteúdo',
]);

/**
 * Busca a página original quando a listagem entrega apenas título e data.
 * Usa meta description e parágrafos do artigo. Falhas não interrompem a coleta.
 */
export async function enriquecerItem(item, fonte) {
  if (!fonte.enriquecer) return item;
  if ((item.resumoOriginal ?? '').length >= 120) return item;

  try {
    const resposta = await baixar(item.url, { respeitarRobots: true });
    const $ = load(resposta.texto);

    const meta = limparTexto(
      $('meta[name="description"]').attr('content') ||
        $('meta[property="og:description"]').attr('content') ||
        '',
    );

    const seletor = fonte.seletores?.artigo || 'article p';
    const paragrafos = [];
    $(seletor).each((_, elemento) => {
      const texto = limparTexto($(elemento).text());
      if (texto.length < 30) return;
      if (IGNORAR.has(texto.toLowerCase())) return;
      if (paragrafos.includes(texto)) return;
      paragrafos.push(texto);
    });

    const corpo = truncar(paragrafos.join(' '), 1500);
    const resumo = meta.length >= 60 ? truncar(meta, 900) : corpo;
    return resumo.length >= 60 ? { ...item, resumoOriginal: resumo } : item;
  } catch {
    return item;
  }
}
