import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../../../config/site';
import {
  categoriasRadar,
  categoriaSlug,
  segmentosAfetados,
  segmentoSlug,
} from '../../../data/radar';
import { gerarRss, type NoticiaRss } from '../../../lib/radar-rss';

interface TemaProps {
  titulo: string;
  descricao: string;
  link: string;
  selfLink: string;
  noticias: NoticiaRss[];
}

function paraRss(noticia: CollectionEntry<'noticias'>): NoticiaRss {
  return {
    id: noticia.id,
    titulo: noticia.data.titulo,
    categoria: noticia.data.categoria,
    publicadoEm: noticia.data.publicadoEm,
    coletadoEm: noticia.data.coletadoEm,
    resumoOficial: noticia.data.resumoOficial,
    resumo: noticia.data.resumo,
    naturezaFonte: noticia.data.naturezaFonte,
    quemAfetado: noticia.data.quemAfetado,
  };
}

export async function getStaticPaths() {
  const noticias = (await getCollection('noticias')).sort(
    (a, b) =>
      Date.parse(b.data.publicadoEm ?? b.data.coletadoEm) -
      Date.parse(a.data.publicadoEm ?? a.data.coletadoEm),
  );

  const caminhos: Array<{ params: { tema: string }; props: TemaProps }> = [];

  for (const categoria of categoriasRadar) {
    const slug = categoriaSlug(categoria);
    const filtradas = noticias.filter((noticia) => noticia.data.categoria === categoria);
    caminhos.push({
      params: { tema: slug },
      props: {
        titulo: `${site.nome} — Radar Tributário · ${categoria}`,
        descricao: `Publicações oficiais da categoria ${categoria} monitoradas pelo Radar Tributário, com fonte, data e link original.`,
        link: `${site.url}/radar-tributario/categoria/${slug}`,
        selfLink: `${site.url}/radar-tributario/rss/${slug}.xml`,
        noticias: filtradas.map(paraRss),
      },
    });
  }

  for (const segmento of segmentosAfetados) {
    const slug = `afetado-${segmentoSlug(segmento)}`;
    const filtradas = noticias.filter((noticia) =>
      noticia.data.quemAfetado.includes(segmento),
    );
    caminhos.push({
      params: { tema: slug },
      props: {
        titulo: `${site.nome} — Radar Tributário · ${segmento}`,
        descricao: `Publicações oficiais que afetam ${segmento}, monitoradas pelo Radar Tributário, com fonte, data e link original.`,
        link: `${site.url}/radar-tributario?afetado=${segmentoSlug(segmento)}`,
        selfLink: `${site.url}/radar-tributario/rss/${slug}.xml`,
        noticias: filtradas.map(paraRss),
      },
    });
  }

  return caminhos;
}

export const GET: APIRoute = ({ props }) => {
  const tema = props as TemaProps;
  const xml = gerarRss({
    siteUrl: site.url,
    siteNome: site.nome,
    titulo: tema.titulo,
    descricao: tema.descricao,
    link: tema.link,
    selfLink: tema.selfLink,
    noticias: tema.noticias,
  });
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
