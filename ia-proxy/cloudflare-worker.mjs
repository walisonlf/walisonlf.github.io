/**
 * Adaptador Cloudflare Workers para o handler seguro do Assistente Fiscal WLF.
 * O modelo Workers AI usa o binding env.AI; o rate limit usa Durable Objects.
 */
import { criarHandler } from './handler.mjs';
import { WlfRateLimiter } from './rate-limiter.mjs';

export { WlfRateLimiter };

export default {
  fetch(request, env) {
    return criarHandler({ env })(request);
  },
};
