/**
 * Durable, SQLite-backed limiter for the public WLF Worker.
 *
 * Object names are derived from a SHA-256 hash in the Worker. No prompt,
 * document, raw IP address, or other request content is stored here.
 */
const ROTAS_VALIDAS = new Set(['pesquisa', 'generativa']);

export class WlfRateLimiter {
  constructor(state) {
    this.state = state;
    this.sql = state.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS rate_windows (
        route TEXT NOT NULL,
        window_start INTEGER NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (route, window_start)
      )
    `);
  }

  async fetch(request) {
    if (request.method !== 'POST') {
      return Response.json({ error: 'method_not_allowed' }, { status: 405 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: 'invalid_json' }, { status: 400 });
    }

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
    ) {
      return Response.json({ error: 'invalid_request' }, { status: 400 });
    }

    const windowStart = Math.floor(body.now / body.windowMs) * body.windowMs;
    const pruneBefore = windowStart - body.windowMs * 2;

    // Every statement is synchronous and the DO serializes requests for this
    // object. The read + write sequence therefore has no await/interleaving.
    this.sql.exec(
      'DELETE FROM rate_windows WHERE route = ? AND window_start < ?',
      body.route,
      pruneBefore,
    );
    const rows = this.sql.exec(
      'SELECT count FROM rate_windows WHERE route = ? AND window_start = ?',
      body.route,
      windowStart,
    ).toArray();
    const count = Number(rows[0]?.count ?? 0);

    if (count >= body.limit) {
      await this.state.storage.setAlarm(Date.now() + 180000);
      const retryAfter = Math.max(1, Math.ceil((windowStart + body.windowMs - body.now) / 1000));
      return Response.json({ allowed: false, retryAfter });
    }

    this.sql.exec(
      `INSERT INTO rate_windows (route, window_start, count)
       VALUES (?, ?, 1)
       ON CONFLICT(route, window_start) DO UPDATE SET count = count + 1`,
      body.route,
      windowStart,
    );
    await this.state.storage.setAlarm(Date.now() + 180000);

    return Response.json({ allowed: true, count: count + 1 });
  }

  async alarm() {
    // All rate windows are shorter than the inactivity TTL; no active counter
    // can still be relevant after three quiet minutes.
    this.sql.exec('DELETE FROM rate_windows');
  }
}
