import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { guias } from '../../../data/guias';
import { montarSvgOg } from '../../../lib/compartilhamento';

/**
 * Imagem de compartilhamento própria de cada guia, gerada no build
 * (1200x630, identidade azul-marinho/dourado). Sem arquivo manual:
 * guia novo ganha imagem automaticamente.
 */
export const getStaticPaths: GetStaticPaths = () =>
  guias.map((guia) => ({
    params: { slug: guia.caminho.replace('/guias/', '') },
    props: { titulo: guia.titulo },
  }));

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(montarSvgOg(props.titulo as string, 'Guia aberto')))
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
