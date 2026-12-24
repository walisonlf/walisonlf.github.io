import test from 'node:test';
import assert from 'node:assert/strict';

import { criarControladorRateLimit, limparContadoresRateLimit } from '../ia-proxy/rate-limiter.mjs';

function criarEstadoSqlFake() {
  const linhas = new Map<string, { route: string; windowStart: number; count: number }>();
  let alarmAt: number | null = null;
  const storage = {
    setAlarm: async (timestamp: number) => { alarmAt = timestamp; },
    sql: {
      exec(query: string, ...bindings: unknown[]) {
        const sql = query.replace(/\s+/g, ' ').trim().toUpperCase();
        if (sql.startsWith('CREATE TABLE')) return { toArray: () => [] };
        if (sql.startsWith('DELETE FROM RATE_WINDOWS')) {
          if (bindings.length === 1) {
            const antesDe = Number(bindings[0]);
            for (const [key, row] of linhas) {
              if (row.windowStart < antesDe) linhas.delete(key);
            }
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
  };
  return {
    linhas,
    get alarmAt() { return alarmAt; },
    storage,
  };
}

test('Durable Object: limita contagem por janela e informa Retry-After', async () => {
  const estado = criarEstadoSqlFake();
  const consumir = criarControladorRateLimit(estado.storage);
  const payload = { route: 'pesquisa', now: 120000, windowMs: 60000, limit: 2 };

  assert.deepEqual(await consumir(payload), { allowed: true, count: 1 });
  assert.deepEqual(await consumir(payload), { allowed: true, count: 2 });
  assert.deepEqual(await consumir(payload), { allowed: false, retryAfter: 60 });
  assert.equal(estado.linhas.get('pesquisa:120000')?.count, 2);
  assert.ok(typeof estado.alarmAt === 'number');
  assert.ok(estado.alarmAt > Date.now());
});

test('Durable Object: aceita somente pesquisa e preserva contadores vigentes', async () => {
  const estado = criarEstadoSqlFake();
  const consumir = criarControladorRateLimit(estado.storage);

  await consumir({ route: 'pesquisa', now: 120000, windowMs: 60000, limit: 1 });
  await assert.rejects(() => consumir({ route: 'desconhecida', now: 120000, windowMs: 60000, limit: 1 }), /invalid_rate_limit_request/);
  const novaJanela = await consumir({
    route: 'pesquisa', now: 180000, windowMs: 60000, limit: 1,
  });

  assert.deepEqual(novaJanela, { allowed: true, count: 1 });
  assert.equal(estado.linhas.get('pesquisa:180000')?.count, 1);
  assert.equal(estado.linhas.get('pesquisa:120000')?.count, 1);
  assert.equal(estado.linhas.size, 2);
  assert.equal([...estado.linhas.values()].some((row) => row.route === 'generativa'), false);
});

test('Durable Object: alarme remove janelas antigas sem zerar limite diário ativo', async () => {
  const estado = criarEstadoSqlFake();
  const consumir = criarControladorRateLimit(estado.storage);
  const agora = 10 * 86400000;
  await consumir({ route: 'assistente-ia-dia', now: agora, windowMs: 86400000, limit: 5 });
  await consumir({ route: 'pesquisa-dia', now: agora, windowMs: 86400000, limit: 40 });
  await consumir({ route: 'assistente-ia-dia', now: agora - 3 * 86400000, windowMs: 86400000, limit: 5 });
  await consumir({ route: 'pesquisa', now: agora, windowMs: 60000, limit: 4 });
  assert.equal(estado.linhas.size, 4);

  limparContadoresRateLimit(estado.storage, agora);
  assert.equal(estado.linhas.size, 3);
  assert.equal(estado.linhas.has('assistente-ia-dia:' + agora), true);
  assert.equal(estado.linhas.has('pesquisa-dia:' + agora), true);
  assert.equal(estado.linhas.has('pesquisa:' + agora), true);
  assert.equal(estado.linhas.has('assistente-ia-dia:' + (agora - 3 * 86400000)), false);
});

test('Durable Object: valida rota, janela e limites antes de executar SQL', async () => {
  const estado = criarEstadoSqlFake();
  const consumir = criarControladorRateLimit(estado.storage);

  await assert.rejects(() => consumir({
    route: 'unknown', now: 120000, windowMs: 60000, limit: 1,
  }), /invalid_rate_limit_request/);
  await assert.rejects(() => consumir({
    route: 'pesquisa', now: 120000, windowMs: 0, limit: 1,
  }), /invalid_rate_limit_request/);
  await assert.rejects(() => consumir({
    route: 'pesquisa', now: 120000, windowMs: 60000, limit: 0,
  }), /invalid_rate_limit_request/);
});
