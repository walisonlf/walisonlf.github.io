/**
 * Adaptador Cloudflare Workers para o handler seguro do Assistente Fiscal WLF.
 * A chave NVIDIA é lida exclusivamente de env.AI_API_KEY (Secret do Worker).
 */
import { criarHandler } from './handler.mjs';

export default {
  fetch(request, env) {
    return criarHandler({ env })(request);
  },
};
