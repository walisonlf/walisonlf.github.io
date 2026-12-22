import type { APIRoute } from 'astro';
import { NCM_CODIGOS_BRUTO, NCM_OFICIAL } from '../../data/tabelas/ncm-oficial';

/**
 * Códigos NCM oficiais (8 dígitos) em JSON estático, baixado pela ferramenta
 * de busca somente quando a pessoa pesquisa — a página não carrega a tabela
 * inteira no primeiro acesso. A base versionada não traz descrições.
 */
export const GET: APIRoute = () => {
  const codigos = NCM_CODIGOS_BRUTO.split('\n')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return new Response(
    JSON.stringify({
      fonte: NCM_OFICIAL.fonteNome,
      fonteUrl: NCM_OFICIAL.fonteUrl,
      vigencia: NCM_OFICIAL.vigenciaTexto,
      ato: NCM_OFICIAL.ato,
      atualizadoEm: NCM_OFICIAL.atualizadoEm,
      totalCodigos: codigos.length,
      codigos,
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=86400',
      },
    },
  );
};
