/**
 * Adaptador Cloudflare Workers para o handler seguro do Assistente Fiscal WLF.
 * Usa RPC nativo no Durable Object; não abre uma rota HTTP interna no objeto.
 */
import { DurableObject } from 'cloudflare:workers';
import { criarHandler } from './handler.mjs';
import { criarControladorRateLimit, limparContadoresRateLimit } from './rate-limiter.mjs';

export class WlfRateLimiter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.consumirRateLimit = criarControladorRateLimit(ctx.storage);
  }

  async consume(payload) {
    return this.consumirRateLimit(payload);
  }

  async alarm() {
    limparContadoresRateLimit(this.ctx.storage);
  }
}

export default {
  fetch(request, env) {
    return criarHandler({ env })(request);
  },
};
