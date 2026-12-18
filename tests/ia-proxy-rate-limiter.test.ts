import test from 'node:test';
import assert from 'node:assert/strict';

import { WlfRateLimiter } from '../ia-proxy/rate-limiter.mjs';

function criarEstadoSqlFake() {
  const linhas = new Map<string, { route: string; windowStart: number; count: number }>();
  let alarmAt: number | null = null;
  return {
    linhas,
    get alarmAt() { return alarmAt; },
    storage: {
      setAlarm: async (timestamp: number) => { alarmAt = timestamp; },
      sql: {
        exec(query: string, ...bindings: unknown[]) {
          const sql = query.replace(/\s+/g, ' ').trim().toUpperCase();

          if (sql.startsWith('CREATE TABLE')) {
            return { toArray: () => [] };
          }

          if (sql.startsWith('DELETE FROM RATE_WINDOWS')) {
            if (bindings.length === 0) {
              linhas.clear();
              return { toArray: () => [] };
            }
            const rota = String(bindings[0]);
            const antesDe = Number(bindings[1]);
            for (const [key, row] of linhas) {
              if (row.route === rota && row.windowStart < antesDe) linhas.delete(key);
            }
            return { toArray: () => [] };
          }

          if (sql.startsWith('SELECT COUNT FROM RATE_WINDOWS')) {
            const rota = String(bindings[0]);
            const inicio = Number(bindings[1]);
            const row = linhas.get(rota + ':' + inicio);
            return { toArray: () => row ? [{ count: row.count }] : [] };
          }

          if (sql.startsWith('INSERT INTO RATE_WINDOWS')) {
            const rota = String(bindings[0]);
            const inicio = Number(bindings[1]);
            const key = rota + ':' + inicio;
            const row = linhas.get(key);
            linhas.set(key, { route: rota, windowStart: inicio, count: (row?.count ?? 0) + 1 });
            return { toArray: () => [] };
          }

          throw new Error('SQL inesperado no teste: ' + query);
        },
      },
    },
  };
}

async function consumir(
  limiter: WlfRateLimiter,
  payload: { route: string; now: number; windowMs: number; limit: number },
): Promise<Response> {
  return limiter.fetch(new Request('https://rate-limit.test/consume', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  }));
}

test('Durable Object: limita contagem por janela e informa Retry-After', async () => {
  const estado = criarEstadoSqlFake();
  const limiter = new WlfRateLimiter(estado);
  const payload = { route: 'pesquisa', now: 120000, windowMs: 60000, limit: 2 };

  const primeira = await consumir(limiter, payload);
  const segunda = await consumir(limiter, payload);
  const terceira = await consumir(limiter, payload);

  assert.equal(primeira.status, 200);
  assert.deepEqual(await primeira.json(), { allowed: true, count: 1 });
  assert.deepEqual(await segunda.json(), { allowed: true, count: 2 });
  assert.deepEqual(await terceira.json(), { allowed: false, retryAfter: 60 });
  assert.equal(estado.linhas.get('pesquisa:120000')?.count, 2);
  assert.ok(typeof estado.alarmAt === 'number');
  assert.ok(estado.alarmAt > Date.now());
});

test('Durable Object: inicia nova janela sem apagar indevidamente outra rota', async () => {
  const estado = criarEstadoSqlFake();
  const limiter = new WlfRateLimiter(estado);

  await consumir(limiter, { route: 'pesquisa', now: 120000, windowMs: 60000, limit: 1 });
  await consumir(limiter, { route: 'generativa', now: 120000, windowMs: 60000, limit: 1 });
  const novaJanela = await consumir(limiter, {
    route: 'pesquisa', now: 180000, windowMs: 60000, limit: 1,
  });

  assert.deepEqual(await novaJanela.json(), { allowed: true, count: 1 });
  assert.equal(estado.linhas.get('pesquisa:180000')?.count, 1);
  assert.equal(estado.linhas.get('generativa:120000')?.count, 1);
});


test('Durable Object: limpa contadores após três minutos sem atividade', async () => {
  const estado = criarEstadoSqlFake();
  const limiter = new WlfRateLimiter(estado);
  await consumir(limiter, { route: 'pesquisa', now: 120000, windowMs: 60000, limit: 2 });
  assert.equal(estado.linhas.size, 1);

  await limiter.alarm();

  assert.equal(estado.linhas.size, 0);
});

test('Durable Object: valida método, rota, janela e limites', async () => {
  const limiter = new WlfRateLimiter(criarEstadoSqlFake());

  const get = await limiter.fetch(new Request('https://rate-limit.test/consume'));
  assert.equal(get.status, 405);

  const invalid = await consumir(limiter, {
    route: 'unknown', now: 120000, windowMs: 60000, limit: 1,
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(await invalid.json(), { error: 'invalid_request' });

  const invalidWindow = await consumir(limiter, {
    route: 'pesquisa', now: 120000, windowMs: 0, limit: 1,
  });
  assert.equal(invalidWindow.status, 400);
});
