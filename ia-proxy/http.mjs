export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

// Flags de governança: somente o texto exato "true" (sem espaços/caixa) liga
// um recurso. Ausência ou qualquer outro valor mantém a rota desligada.
export function flagLigada(valor) {
  return valor === 'true';
}

export function originHeaders(request, env) {
  const origin = request.headers.get('origin') ?? '';
  const allowed = String(env.ALLOWED_ORIGIN ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return { 'access-control-allow-origin': origin, vary: 'Origin' };
}

export async function lerCorpoLimitado(request, limiteBytes) {
  if (!request.body) return { ok: true, texto: '' };
  const reader = request.body.getReader();
  const partes = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limiteBytes) {
        await reader.cancel();
        return { ok: false, grande: true };
      }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const parte of partes) {
      bytes.set(parte, offset);
      offset += parte.byteLength;
    }
    return { ok: true, texto: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    try { await reader.cancel(); } catch {}
    return { ok: false, grande: false };
  }
}
