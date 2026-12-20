import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
const ENV = { ALLOWED_ORIGIN: ORIGIN, WEB_SEARCH_ENABLED: 'true' };
const pedir = (consulta: unknown, options: { method?: string; origin?: string; ip?: string; url?: string } = {}) =>
  new Request(options.url ?? 'https://worker.example/pesquisar', {
    method: options.method ?? 'POST',
    headers: {
      'content-type': 'application/json',
      ...(options.origin === undefined ? { origin: ORIGIN } : options.origin ? { origin: options.origin } : {}),
      ...(options.ip ? { 'cf-connecting-ip': options.ip } : {}),
    },
    body: options.method === 'GET' || options.method === 'OPTIONS' ? undefined : JSON.stringify(consulta),
  });

test('Worker só expõe POST /pesquisar; caminhos antigos de IA retornam 404', async () => {
  const handler = criarHandler({ env: { ...ENV, AI_PUBLIC_ENABLED: 'true', AI_PROVIDER: 'cloudflare', AI_MODEL: 'qualquer' } });
  for (const path of ['/', '/assistente', '/__ai_smoke', '/generate']) {
    const response = await handler(pedir({ pergunta: 'IBS' }, { url: 'https://worker.example' + path }));
    assert.equal(response.status, 404, path);
  }
});

test('pesquisa pública retorna fontes permitidas e classifica oficiais e complementares', async () => {
  let consultaRecebida = '';
  const handler = criarHandler({
    env: ENV,
    pesquisarImpl: async (consulta) => {
      consultaRecebida = consulta;
      return [
        { titulo: 'Receita Federal — IBS', texto: 'Orientação oficial sobre IBS e CBS com regras para contribuintes.', fonteNome: 'Receita Federal', fonteUrl: 'https://www.gov.br/receitafederal/noticia' },
        { titulo: 'Análise tributária', texto: 'Análise complementar sobre o impacto fiscal para empresas.', fonteNome: 'Contábeis', fonteUrl: 'https://www.contabeis.com.br/artigos/reforma' },
        { titulo: 'Destino malicioso', texto: 'Não deve aparecer.', fonteNome: 'Externo', fonteUrl: 'https://malicioso.example/' },
      ];
    },
    agora: () => Date.parse('2026-12-20T12:00:00Z'),
  });
  const response = await handler(pedir({ consulta: 'Como a CBS e o IBS afetam uma empresa em 2027?' }));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(consultaRecebida, 'Como a CBS e o IBS afetam uma empresa em 2027?');
  assert.equal(data.pesquisaExecutada, true);
  assert.equal(data.total, 2);
  assert.equal(data.resultados[0].categoria, 'oficial');
  assert.equal(data.resultados[1].categoria, 'complementar');
  assert.equal(data.resultados.some((x: any) => x.nome === 'Externo'), false);
});

test('pesquisa rejeita campos extras, dados pessoais, origem inválida e método incorreto', async () => {
  const handler = criarHandler({ env: ENV, pesquisarImpl: async () => [] });
  assert.equal((await handler(pedir({ consulta: 'IBS', historico: [] }))).status, 400);
  assert.equal((await handler(pedir({ consulta: 'Contato walison@example.com' }))).status, 400);
  assert.equal((await handler(pedir({ consulta: 'Consulta fiscal' }, { origin: 'https://evil.example' }))).status, 403);
  assert.equal((await handler(pedir(null, { method: 'GET' }))).status, 405);
  assert.equal((await handler(pedir(null, { url: 'https://worker.example/' }))).status, 404);
  const tipoInvalido = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'text/plain' },
    body: '{"consulta":"IBS"}',
  }));
  assert.equal(tipoInvalido.status, 415);
  const corpoGrande = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ consulta: 'x'.repeat(3000) }),
  }));
  assert.equal(corpoGrande.status, 413);
});

test('limita consultas e falha fechada se Durable Object obrigatório estiver ausente', async () => {
  let count = 0;
  const handler = criarHandler({ env: ENV, pesquisarImpl: async () => { count++; return []; } });
  for (let i = 0; i < 4; i++) assert.equal((await handler(pedir({ consulta: 'Consulta tributária' }, { ip: '203.0.113.10' }))).status, 200);
  const blocked = await handler(pedir({ consulta: 'Consulta tributária' }, { ip: '203.0.113.10' }));
  assert.equal(blocked.status, 429);
  assert.equal(count, 4);

  const failClosed = criarHandler({
    env: { ...ENV, REQUIRE_DURABLE_RATE_LIMITER: 'true' },
    pesquisarImpl: async () => { throw new Error('não deveria executar'); },
  });
  const unavailable = await failClosed(pedir({ consulta: 'IBS e CBS' }));
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).erro, 'limitador_indisponivel');
});

test('rate limit durável usa hash do IP e limite global', async () => {
  const ids: string[] = [];
  const counts = new Map<string, number>();
  const namespace = {
    idFromName(id: string) { ids.push(id); return id; },
    get(id: string) {
      return { consume: async (payload: any) => {
        const key = id + ':' + payload.route;
        const count = counts.get(key) ?? 0;
        if (count >= payload.limit) return { allowed: false, retryAfter: 60 };
        counts.set(key, count + 1);
        return { allowed: true };
      }};
    },
  };
  const handler = criarHandler({
    env: { ...ENV, REQUIRE_DURABLE_RATE_LIMITER: 'true', WLF_RATE_LIMITER: namespace },
    pesquisarImpl: async () => [],
  });
  const response = await handler(pedir({ consulta: 'IBS' }, { ip: '203.0.113.11' }));
  assert.equal(response.status, 200);
  assert.ok(ids.some((id) => /cliente:[a-f0-9]{64}$/.test(id)));
  assert.ok(ids.some((id) => id === 'v1:pesquisa:global'));
  assert.ok(ids.every((id) => !id.includes('203.0.113.11')));
});
