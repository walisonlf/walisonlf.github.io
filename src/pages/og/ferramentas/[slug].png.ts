import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { ferramentas } from '../../../config/ferramentas';
import { montarSvgOg } from '../../../lib/compartilhamento';

/**
 * Imagem de compartilhamento própria de cada ferramenta, gerada no
 * build (1200x630, identidade azul-marinho/dourado). Ferramenta nova
 * no catálogo ganha imagem automaticamente.
 */
export const getStaticPaths: GetStaticPaths = () =>
  ferramentas.map((ferramenta) => ({
    params: { slug: ferramenta.slug },
    props: { titulo: ferramenta.nome },
  }));

export const GET: APIRoute = async ({ props }) => {
  const png = await sharp(Buffer.from(montarSvgOg(props.titulo as string, 'Ferramenta gratuita')))
    .png({ compressionLevel: 9 })
    .toBuffer();
  return new Response(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png' },
  });
};
