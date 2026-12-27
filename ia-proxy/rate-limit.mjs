// Limitador em memória SOMENTE para desenvolvimento/teste, quando
// REQUIRE_DURABLE_RATE_LIMITER="false" explícito. Respeita rota, janela e
// limites pedidos (antes ignorava janela/limites e misturava o total global
// das rotas). Em produção o Durable Object é obrigatório (ver limitar()).
export function criarLimitadorLocal({ agora = Date.now } = {}) {
  const baldes = new Map();
  return ({ route, cliente, porCliente, global, windowMs }) => {
    const now = agora();
    const cutoff = now - windowMs;
    const chaveCliente = route + ':cliente:' + cliente;
    const chaveGlobal = route + ':global';
    const listaCliente = (baldes.get(chaveCliente) ?? []).filter((v) => v > cutoff);
    const listaGlobal = (baldes.get(chaveGlobal) ?? []).filter((v) => v > cutoff);
    if (listaCliente.length >= porCliente || listaGlobal.length >= global) {
      baldes.set(chaveCliente, listaCliente);
      baldes.set(chaveGlobal, listaGlobal);
      const maisAntiga = Math.min(listaCliente[0] ?? now, listaGlobal[0] ?? now);
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((maisAntiga + windowMs - now) / 1000)) };
    }
    listaCliente.push(now);
    listaGlobal.push(now);
    baldes.set(chaveCliente, listaCliente);
    baldes.set(chaveGlobal, listaGlobal);
    return { allowed: true };
  };
}

async function sha256(value, cryptoImpl) {
  if (!cryptoImpl?.subtle?.digest) throw new Error('webcrypto_unavailable');
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function ipCliente(request) {
  return (request.headers.get('cf-connecting-ip') || 'anon').slice(0, 80);
}

export async function limitar({ request, env, agora, cryptoImpl, limitadorLocal, route = 'pesquisa', porCliente = 4, global = 30, windowMs = 60000 }) {
  const namespace = env.WLF_RATE_LIMITER;
  // Fail-closed por padrão: só o opt-out explícito "false" (dev/teste) usa o
  // limitador em memória. Se a variável sumir do painel/wrangler, a rota
  // responde indisponível em vez de operar sem limite durável.
  const required = String(env.REQUIRE_DURABLE_RATE_LIMITER ?? '').trim().toLowerCase() !== 'false';
  if (!namespace || typeof namespace.idFromName !== 'function' || typeof namespace.get !== 'function') {
    if (required) return { allowed: false, unavailable: true };
    return limitadorLocal({ route, cliente: ipCliente(request), porCliente, global, windowMs });
  }
  try {
    const key = await sha256(ipCliente(request), cryptoImpl);
    const consume = async (name, limit) => {
      const stub = namespace.get(namespace.idFromName(name));
      return stub.consume({ route, now: agora(), windowMs, limit });
    };
    const client = await consume('v1:' + route + ':cliente:' + key, porCliente);
    if (!client?.allowed) return { allowed: false, retryAfter: client?.retryAfter ?? 60 };
    const all = await consume('v1:' + route + ':global', global);
    if (!all?.allowed) return { allowed: false, retryAfter: all?.retryAfter ?? 60 };
    return { allowed: true };
  } catch {
    return { allowed: false, unavailable: true };
  }
}
