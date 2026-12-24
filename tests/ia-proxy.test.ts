import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
// REQUIRE=false explícito: testes usam o limitador em memória (dev/teste).
const ENV = { ALLOWED_ORIGIN: ORIGIN, WEB_SEARCH_ENABLED: 'true', REQUIRE_DURABLE_RATE_LIMITER: 'false' };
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

test('Worker mantém as rotas antigas de IA fechadas e exige configuração para a nova rota', async () => {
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
  const response = await handler(pedir({ consentimento: true, consulta: 'Como a CBS e o IBS afetam uma empresa em 2027?' }));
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
  assert.equal((await handler(pedir({ consentimento: true, consulta: 'IBS', historico: [] }))).status, 400);
  assert.equal((await handler(pedir({ consentimento: true, consulta: 'Contato walison@example.com' }))).status, 400);
  assert.equal((await handler(pedir({ consentimento: true, consulta: 'Consulta fiscal' }, { origin: 'https://evil.example' }))).status, 403);
  assert.equal((await handler(pedir(null, { method: 'GET' }))).status, 405);
  assert.equal((await handler(pedir(null, { url: 'https://worker.example/' }))).status, 404);
  const tipoInvalido = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'text/plain' },
    body: '{"consentimento":true,"consulta":"IBS"}',
  }));
  assert.equal(tipoInvalido.status, 415);
  const corpoGrande = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify({ consentimento: true, consulta: 'x'.repeat(3000) }),
  }));
  assert.equal(corpoGrande.status, 413);
});

test('pesquisa exige consentimento explícito no servidor e não pesquisa sem ele', async () => {
  let chamadas = 0;
  const handler = criarHandler({ env: ENV, pesquisarImpl: async () => { chamadas++; return []; } });
  for (const corpo of [
    { consulta: 'IBS e CBS' },
    { consentimento: false, consulta: 'IBS e CBS' },
    { consentimento: 'true', consulta: 'IBS e CBS' },
    { consentimento: true, consulta: 'IBS e CBS', historico: [] },
  ]) {
    const resposta = await handler(pedir(corpo));
    assert.equal(resposta.status, 400, JSON.stringify(corpo));
    assert.equal((await resposta.json()).erro, 'autorizacao_ou_contrato_invalido');
  }
  assert.equal(chamadas, 0);
  const ok = await handler(pedir({ consentimento: true, consulta: 'IBS e CBS' }));
  assert.equal(ok.status, 200);
  assert.equal(chamadas, 1);
});

test('sem REQUIRE explícito o limitador durável é obrigatório (fail-closed)', async () => {
  const handler = criarHandler({
    env: { ALLOWED_ORIGIN: ORIGIN, WEB_SEARCH_ENABLED: 'true' },
    pesquisarImpl: async () => { throw new Error('não deveria executar'); },
  });
  const resposta = await handler(pedir({ consentimento: true, consulta: 'IBS e CBS' }));
  assert.equal(resposta.status, 503);
  assert.equal((await resposta.json()).erro, 'limitador_indisponivel');
});

test('limita consultas e falha fechada se Durable Object obrigatório estiver ausente', async () => {
  let count = 0;
  const handler = criarHandler({ env: ENV, pesquisarImpl: async () => { count++; return []; } });
  for (let i = 0; i < 4; i++) assert.equal((await handler(pedir({ consentimento: true, consulta: 'Consulta tributária' }, { ip: '203.0.113.10' }))).status, 200);
  const blocked = await handler(pedir({ consentimento: true, consulta: 'Consulta tributária' }, { ip: '203.0.113.10' }));
  assert.equal(blocked.status, 429);
  assert.equal(count, 4);

  const failClosed = criarHandler({
    env: { ...ENV, REQUIRE_DURABLE_RATE_LIMITER: 'true' },
    pesquisarImpl: async () => { throw new Error('não deveria executar'); },
  });
  const unavailable = await failClosed(pedir({ consentimento: true, consulta: 'IBS e CBS' }));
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
  const response = await handler(pedir({ consentimento: true, consulta: 'IBS' }, { ip: '203.0.113.11' }));
  assert.equal(response.status, 200);
  assert.ok(ids.some((id) => /cliente:[a-f0-9]{64}$/.test(id)));
  assert.ok(ids.some((id) => id === 'v1:pesquisa:global'));
  assert.ok(ids.some((id) => id === 'v1:pesquisa-dia:global'));
  assert.ok(ids.every((id) => !id.includes('203.0.113.11')));
});

test('resposta assistida exige autorização explícita e rejeita campos extras', async () => {
  let chamadas = 0;
  const handler = criarHandler({
    env: { ...ENV, AI_ENABLED: 'true' },
    pesquisarImpl: async () => [],
  });
  const trechos = [{
    id: 'lc214',
    titulo: 'Lei Complementar 214/2025',
    orgao: 'Planalto',
    data: '2025-01-16',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    trecho: 'Trecho público de referência sobre a instituição do IBS e da CBS.',
  }];
  const semConsentimento = await handler(pedir({
    consentimento: false,
    pergunta: 'Explique o IBS',
    trechos,
  }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(semConsentimento.status, 400);
  assert.equal((await semConsentimento.json()).erro, 'autorizacao_ou_contrato_invalido');

  const campoExtra = await handler(pedir({
    consentimento: true,
    pergunta: 'Explique o IBS',
    trechos,
    arquivoXml: '<NFe>privado</NFe>',
  }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(campoExtra.status, 400);
  assert.equal(chamadas, 0);
});

test('resposta assistida envia somente pergunta e trechos públicos validados ao Workers AI', async () => {
  const chamadas: any[] = [];
  const handler = criarHandler({
    env: {
      ...ENV,
      AI_ENABLED: 'true',
      AI: {
        run: async (modelo: string, payload: any, options: any) => {
          chamadas.push({ modelo, payload, options });
          return {
            choices: [{ message: { role: 'assistant', content: 'O trecho informa que IBS e CBS foram instituídos pela LC 214/2025. [1]\\nConfirme a redação vigente no texto oficial.' } }],
          };
        },
      },
    },
    agora: () => Date.parse('2026-12-21T10:30:00Z'),
  });
  const trechos = [{
    id: 'lc214',
    titulo: 'Lei Complementar 214/2025',
    orgao: 'Planalto',
    data: '2025-01-16',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
    trecho: 'O texto institui o IBS e a CBS nos termos da legislação complementar aplicável.',
  }];
  const response = await handler(pedir({
    consentimento: true,
    pergunta: 'O que a LC 214 institui?',
    trechos,
  }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.respostaGerada, true);
  assert.ok(data.resposta.includes('[1]'));
  assert.equal(data.modelo, '@cf/google/gemma-4-26b-a4b-it');
  assert.equal(data.fontes.length, 1);
  assert.equal(data.fontes[0].url, trechos[0]!.url);
  assert.equal(data.geradoEm, '2026-12-21T10:30:00.000Z');
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].modelo, '@cf/google/gemma-4-26b-a4b-it');
  assert.equal(chamadas[0].payload.store, false);
  assert.equal(chamadas[0].payload.max_completion_tokens, 800);
  assert.equal(chamadas[0].options.rejectIfBusy, true);
  const mensagens = JSON.stringify(chamadas[0].payload.messages);
  assert.ok(mensagens.includes('O que a LC 214 institui?'));
  assert.ok(mensagens.includes('O texto institui o IBS e a CBS'));
  assert.equal(mensagens.includes('arquivoXml'), false);
  assert.equal(mensagens.includes('historico'), false);
  assert.equal(mensagens.includes('CNPJ'), true, 'As instruções do modelo devem incluir cautela com identificadores pessoais.');
});

test('resposta assistida bloqueia PII na pergunta e URLs não autorizadas nos trechos', async () => {
  let chamadas = 0;
  const handler = criarHandler({
    env: {
      ...ENV,
      AI_ENABLED: 'true',
      AI: { run: async () => { chamadas += 1; return { choices: [{ message: { content: 'Resposta de teste suficientemente longa.' } }] }; } },
    },
  });
  const base = {
    consentimento: true,
    pergunta: 'Explique a reforma',
    trechos: [{
      id: 'wlf1',
      titulo: 'Guia público WLF',
      orgao: 'WLF',
      data: '2026-12-21',
      url: 'https://wlfsolucoesfiscais.online/fontes-e-tabelas',
      trecho: 'Trecho público suficientemente longo que explica a classificação fiscal e indica os limites desta referência.',
    }],
  };
  const perguntaPessoal = await handler(pedir({ ...base, pergunta: 'Consultar CNPJ 12.345.678/0001-90' }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(perguntaPessoal.status, 400);
  const urlMaliciosa = await handler(pedir({
    ...base,
    trechos: [{ ...base.trechos[0], url: 'https://exemplo-malicioso.invalid/documento' }],
  }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(urlMaliciosa.status, 400);
  assert.equal(chamadas, 0);
});

test('trecho público com números de leis e datas não é dado pessoal', async () => {
  const handler = criarHandler({
    env: {
      ...ENV,
      AI_ENABLED: 'true',
      AI: { run: async () => ({ choices: [{ message: { content: 'Resposta fundamentada no trecho público fornecido. [1]' } }] }) },
    },
  });
  const resposta = await handler(pedir({
    consentimento: true,
    pergunta: 'O que a LC 214/2025 institui?',
    trechos: [{
      id: 'lc214-2025',
      titulo: 'Lei Complementar 214/2025 e EC 132/2023',
      orgao: 'Planalto',
      data: '2025-01-16',
      url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
      trecho: 'A LC 214/2025, regulamentando a EC 132/2023, institui o IBS e a CBS a partir de 2027, com transição até 2033 e teste em 2026.',
    }],
  }, { url: 'https://worker.example/responder-ia' }));
  assert.equal(resposta.status, 200);
});

test('resposta assistida aplica rate limit separado e fail-closed do Durable Object', async () => {
  const ids: string[] = [];
  const routes: string[] = [];
  const limits: number[] = [];
  const windows: number[] = [];
  const namespace = {
    idFromName(id: string) { ids.push(id); return id; },
    // O id já foi registrado em idFromName; aqui só o payload de consume é conferido.
    get(_id: string) {
      return { consume: async (payload: any) => {
        routes.push(payload.route);
        limits.push(payload.limit);
        windows.push(payload.windowMs);
        return { allowed: true };
      }};
    },
  };
  const handler = criarHandler({
    env: { ...ENV, AI_ENABLED: 'true', REQUIRE_DURABLE_RATE_LIMITER: 'true', WLF_RATE_LIMITER: namespace,
      AI: { run: async () => ({ choices: [{ message: { content: 'Resposta assistida com tamanho suficiente para teste.' } }] }) } },
  });
  const resposta = await handler(pedir({
    consentimento: true,
    pergunta: 'Explique o IBS',
    trechos: [{
      id: 'wlf1', titulo: 'Guia WLF', orgao: 'WLF', data: '2026-12-21',
      url: 'https://wlfsolucoesfiscais.online/fontes-e-tabelas',
      trecho: 'Trecho público suficientemente longo para fundamentar a resposta assistida sem expor informações privadas.',
    }],
  }, { url: 'https://worker.example/responder-ia', ip: '203.0.113.12' }));
  assert.equal(resposta.status, 200);
  assert.deepEqual(routes, ['assistente-ia', 'assistente-ia', 'assistente-ia-dia', 'assistente-ia-dia']);
  assert.deepEqual(limits, [2, 12, 5, 50]);
  assert.deepEqual(windows, [60000, 60000, 86400000, 86400000]);
  assert.ok(ids.includes('v1:assistente-ia:global'));
  assert.ok(ids.includes('v1:assistente-ia-dia:global'));
  assert.ok(ids.some((id) => /v1:assistente-ia:cliente:[a-f0-9]{64}$/.test(id)));
});
