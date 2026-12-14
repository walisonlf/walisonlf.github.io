import { site } from '../config/site';
import {
  mensagensWhatsApp,
  mensagemFerramenta,
  type ContextoWhatsApp,
} from '../config/whatsapp';

const encoder = encodeURIComponent;

/** Monta o link de WhatsApp com mensagem contextual. */
export function urlWhatsApp(contexto: ContextoWhatsApp = 'geral'): string {
  return `${site.whatsapp.base}?text=${encoder(mensagensWhatsApp[contexto])}`;
}

/** Link de WhatsApp com mensagem livre (usado por ferramentas). */
export function urlWhatsAppComTexto(texto: string): string {
  return `${site.whatsapp.base}?text=${encoder(texto)}`;
}

/** Link de WhatsApp contextualizado pelo nome da ferramenta. */
export function urlWhatsAppFerramenta(nomeFerramenta: string): string {
  return urlWhatsAppComTexto(mensagemFerramenta(nomeFerramenta));
}

export type { ContextoWhatsApp };
export { mensagensWhatsApp };
