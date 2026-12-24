import {
  mensagensWhatsApp,
  mensagensPorFerramenta,
  mensagemFerramenta,
  type ContextoWhatsApp,
} from '../config/whatsapp';

/**
 * Medição de clique no WhatsApp sem identificar o visitante (22/12/2026).
 *
 * O Cloudflare Web Analytics não oferece evento customizado nem registra
 * parâmetros de campanha (UTM/query string): ele conta apenas visualizações
 * de página, de forma agregada e sem cookies. Por isso, todo CTA de WhatsApp
 * passa antes por uma página intermediária própria, /ir/whatsapp/<contexto>/,
 * cuja visualização é contada no Web Analytics (dimensão "páginas mais
 * acessadas") e que redireciona em seguida para o wa.me com a mesma mensagem
 * contextual de sempre. O número e as mensagens não mudam.
 *
 * Mensagens dinâmicas (resultado de ferramenta, resumo do plano etc.) viajam
 * no fragmento da URL (#t=...): o fragmento nunca é enviado ao servidor do
 * site, é removido do endereço pela página intermediária antes da medição e
 * só então a mensagem segue para o WhatsApp, como já acontecia no link direto.
 */

/** Converte a chave do contexto (camelCase) no slug da rota intermediária. */
export function slugContextoWhatsApp(contexto: ContextoWhatsApp): string {
  return contexto.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/** Rota intermediária de um contexto conhecido. */
export function urlIrWhatsApp(slug: string): string {
  return `/ir/whatsapp/${slug}/`;
}

/** Link de WhatsApp com mensagem contextual, via página intermediária contada. */
export function urlWhatsApp(contexto: ContextoWhatsApp = 'geral'): string {
  return urlIrWhatsApp(slugContextoWhatsApp(contexto));
}

/**
 * Link de WhatsApp com mensagem livre (usado por ferramentas).
 * A mensagem vai no fragmento (#t=), que não chega ao servidor nem à medição.
 */
export function urlWhatsAppComTexto(texto: string, contexto = 'personalizado'): string {
  return `${urlIrWhatsApp(contexto)}#t=${encodeURIComponent(texto)}`;
}

/** Link de WhatsApp contextualizado pelo nome (e, quando houver, pelo slug) da ferramenta. */
export function urlWhatsAppFerramenta(nomeFerramenta: string, slug?: string): string {
  if (slug && mensagensPorFerramenta[slug]) {
    return urlIrWhatsApp(`ferramenta-${slug}`);
  }
  return urlWhatsAppComTexto(mensagemFerramenta(nomeFerramenta, slug));
}

export type { ContextoWhatsApp };
export { mensagensWhatsApp };
