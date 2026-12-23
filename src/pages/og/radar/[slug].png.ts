import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { getCollection } from 'astro:content';
import { montarSvgOg } from '../../../lib/compartilhamento';

/**
 * Imagem social exclusiva para cada notícia do Radar.
 * O título e a categoria identificam o assunto; a arte usa a identidade WLF.
 */
export const getStaticPaths: GetStaticPaths = async () => {
  const noticias = await getCollection('noticias');
  return noticias.map((noticia) => ({
    params: { slug: noticia.id },
    props: {
      titulo: noticia.data.titulo,
      categoria: noticia.data.categoria,
    },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const titulo = String(props.titulo ?? 'Radar Tributário');
  const categoria = String(props.categoria ?? 'Atualização fiscal');
  const svg = montarSvgOg(titulo, `Radar Tributário · ${categoria}`);
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
