import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchWithRetry,
  mapWithConcurrency,
} from '../scripts/public-smoke-http.mjs';

test('public smoke: bounds concurrent work and preserves input order', async () => {
  let active = 0;
  let maxActive = 0;
  const input = Array.from({ length: 17 }, (_, index) => index);

  const result = await mapWithConcurrency(input, 3, async (value) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 2));
    active -= 1;
    return value * 2;
  });

  assert.equal(maxActive, 3);
  assert.deepEqual(result, input.map((value) => value * 2));
  assert.equal(active, 0);
});

test('public smoke: retries transient HTTP statuses and succeeds on a later attempt', async () => {
  const statuses = [503, 502, 200];
  const delays: number[] = [];
  let calls = 0;

  const response = await fetchWithRetry(
    'https://site.example.test/radar-tributario',
    () => ({ headers: { 'cache-control': 'no-cache' } }),
    {
      fetchImpl: async () => new Response('ok', { status: statuses[calls++] }),
      attempts: 3,
      baseDelayMs: 250,
      sleep: async (ms: number) => { delays.push(ms); },
    },
  );

  assert.equal(response.status, 200);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [250, 500]);
});

test('public smoke: retries only the Model Router 404 propagation window when explicitly requested', async () => {
  const statuses = [404, 404, 200];
  const delays: number[] = [];
  let calls = 0;
  const response = await fetchWithRetry(
    'https://worker.example.test/model-router/status',
    () => ({ headers: { origin: 'https://site.example.test', 'cache-control': 'no-cache' } }),
    {
      fetchImpl: async () => {
        const status = statuses[calls++];
        return new Response(status === 200 ? '{"protocol":"WLF-ROUTER/1.0"}' : '{"erro":"nao_encontrado"}', { status });
      },
      attempts: 10,
      baseDelayMs: 500,
      maxDelayMs: 5000,
      retryStatuses: [404],
      sleep: async (ms: number) => { delays.push(ms); },
    },
  );
  assert.equal(response.status, 200);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test('public smoke: persistent Model Router 404 remains a hard failure after bounded propagation retries', async () => {
  let calls = 0;
  const delays: number[] = [];
  const response = await fetchWithRetry(
    'https://worker.example.test/model-router/status',
    {},
    {
      fetchImpl: async () => { calls += 1; return new Response('not found', { status: 404 }); },
      attempts: 4,
      baseDelayMs: 500,
      maxDelayMs: 5000,
      retryStatuses: [404],
      sleep: async (ms: number) => { delays.push(ms); },
    },
  );
  assert.equal(response.status, 404);
  assert.equal(calls, 4);
  assert.deepEqual(delays, [500, 1000, 2000]);
});

test('public smoke: explicit 404 propagation retry never retries authorization failures', async () => {
  let calls = 0;
  const response = await fetchWithRetry(
    'https://worker.example.test/model-router/status',
    {},
    {
      fetchImpl: async () => { calls += 1; return new Response('forbidden', { status: 403 }); },
      attempts: 10,
      retryStatuses: [404],
      sleep: async () => {},
    },
  );
  assert.equal(response.status, 403);
  assert.equal(calls, 1);
});

test('public smoke: does not retry permanent HTTP failures', async () => {
  let calls = 0;
  const delays: number[] = [];

  const response = await fetchWithRetry(
    'https://site.example.test/missing',
    {},
    {
      fetchImpl: async () => {
        calls += 1;
        return new Response('missing', { status: 404 });
      },
      attempts: 4,
      sleep: async (ms: number) => { delays.push(ms); },
    },
  );

  assert.equal(response.status, 404);
  assert.equal(calls, 1);
  assert.deepEqual(delays, []);
});

test('public smoke: retries a transient network error with fresh request options', async () => {
  let calls = 0;
  let optionBuilds = 0;

  const response = await fetchWithRetry(
    'https://site.example.test/',
    () => ({ headers: { 'x-attempt': String(++optionBuilds) } }),
    {
      fetchImpl: async (_url: RequestInfo | URL, options?: RequestInit) => {
        calls += 1;
        if (new Headers(options?.headers).get('x-attempt') === '1') throw new Error('temporary network error');
        return new Response('ok', { status: 200 });
      },
      attempts: 2,
      sleep: async (_ms: number) => {},
    },
  );

  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.equal(optionBuilds, 2);
});

test('public smoke: validates concurrency and retry configuration', async () => {
  await assert.rejects(mapWithConcurrency([], 0, async () => null), /invalid_concurrency_limit/);
  await assert.rejects(mapWithConcurrency([], 1.5, async () => null), /invalid_concurrency_limit/);
  await assert.rejects(mapWithConcurrency([1], 2, null as unknown as (item: number, index: number) => number), /invalid_mapper/);
  await assert.rejects(
    fetchWithRetry('https://site.example.test/', {}, { attempts: 0 }),
    /invalid_retry_configuration/,
  );
  await assert.rejects(
    fetchWithRetry('https://site.example.test/', {}, { retryStatuses: [99] }),
    /invalid_retry_configuration/,
  );
});
