import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { site } from '../../config/site';
import { gerarRss } from '../../lib/radar-rss';

export const GET: APIRoute = async () => {
  const noticias = (await getCollection('noticias'))
    .sort(
      (a, b) =>
        Date.parse(b.data.publicadoEm ?? b.data.coletadoEm) -
        Date.parse(a.data.publicadoEm ?? a.data.coletadoEm),
    )
    .slice(0, 50);

  const xml = gerarRss({
    siteUrl: site.url,
    siteNome: site.nome,
    titulo: `${site.nome} — Radar Tributário`,
    descricao:
      'Publicações oficiais e, identificadas como fonte externa, análises jurídicas complementares sobre reforma tributária, IBS, CBS, NF-e, NFS-e, ICMS e obrigações acessórias, com fonte, data e link original.',
    link: `${site.url}/radar-tributario`,
    selfLink: `${site.url}/radar-tributario/rss.xml`,
    noticias: noticias.map((noticia) => ({
      id: noticia.id,
      titulo: noticia.data.titulo,
      categoria: noticia.data.categoria,
      publicadoEm: noticia.data.publicadoEm,
      coletadoEm: noticia.data.coletadoEm,
      resumoOficial: noticia.data.resumoOficial,
      resumo: noticia.data.resumo,
      naturezaFonte: noticia.data.naturezaFonte,
      origemResumo: noticia.data.origemResumo,
      fonte: noticia.data.fonte,
      orgao: noticia.data.orgao,
      url: noticia.data.url,
      quemAfetado: noticia.data.quemAfetado,
    })),
  });

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
