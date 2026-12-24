/**
 * Core do limitador persistente. Não depende do runtime Cloudflare para poder
 * ser testado com uma implementação SQL determinística.
 */
const ROTAS_VALIDAS = new Set(['pesquisa', 'pesquisa-dia', 'assistente-ia', 'assistente-ia-dia']);

export function validarEntradaRateLimit(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).sort().join(',') !== 'limit,now,route,windowMs' ||
    !ROTAS_VALIDAS.has(body.route) ||
    !Number.isSafeInteger(body.now) ||
    !Number.isSafeInteger(body.windowMs) ||
    body.windowMs < 1000 ||
    body.windowMs > 86400000 ||
    !Number.isSafeInteger(body.limit) ||
    body.limit < 1 ||
    body.limit > 100000
  ) return false;
  return true;
}

export function criarControladorRateLimit(storage) {
  const sql = storage?.sql;
  if (!sql || typeof sql.exec !== 'function') {
    throw new Error('sqlite_storage_unavailable');
  }

  sql.exec(`
    CREATE TABLE IF NOT EXISTS rate_windows (
      route TEXT NOT NULL,
      window_start INTEGER NOT NULL,
      count INTEGER NOT NULL,
      PRIMARY KEY (route, window_start)
    )
  `);

  return async function consumir(body) {
    if (!validarEntradaRateLimit(body)) {
      throw new Error('invalid_rate_limit_request');
    }

    const windowStart = Math.floor(body.now / body.windowMs) * body.windowMs;
    const pruneBefore = windowStart - body.windowMs * 2;

    sql.exec(
      'DELETE FROM rate_windows WHERE route = ? AND window_start < ?',
      body.route,
      pruneBefore,
    );
    const rows = sql.exec(
      'SELECT count FROM rate_windows WHERE route = ? AND window_start = ?',
      body.route,
      windowStart,
    ).toArray();
    const count = Number(rows[0]?.count ?? 0);

    if (count >= body.limit) {
      await storage.setAlarm(Date.now() + 180000);
      const retryAfter = Math.max(1, Math.ceil((windowStart + body.windowMs - body.now) / 1000));
      return { allowed: false, retryAfter };
    }

    sql.exec(
      `INSERT INTO rate_windows (route, window_start, count)
       VALUES (?, ?, 1)
       ON CONFLICT(route, window_start) DO UPDATE SET count = count + 1`,
      body.route,
      windowStart,
    );
    await storage.setAlarm(Date.now() + 180000);

    return { allowed: true, count: count + 1 };
  };
}

export function limparContadoresRateLimit(storage, now = Date.now()) {
  // Preserva janelas ativas de 24h; remove apenas registros com mais de 48h.
  // Limpar a tabela inteira no alarme permitiria contornar o limite diário após 3 minutos sem tráfego.
  const limite = Math.max(0, Math.floor(now) - 172800000);
  storage.sql.exec('DELETE FROM rate_windows WHERE window_start < ?', limite);
}
