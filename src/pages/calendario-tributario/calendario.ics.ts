import type { APIRoute } from 'astro';
import { site } from '../../config/site';
import { eventosCalendario } from '../../data/calendario';
import { gerarIcs } from '../../lib/calendario';

export const GET: APIRoute = () => {
  const ics = gerarIcs(eventosCalendario, {
    nome: 'Calendário Tributário WLF',
    descricao:
      'Datas de referência da Reforma Tributária e obrigações monitoradas pela WLF Soluções Fiscais. Confirme sempre nas fontes oficiais.',
    siteUrl: site.url,
  });

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="calendario-tributario-wlf.ics"',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
