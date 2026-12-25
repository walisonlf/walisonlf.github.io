import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';
import { gerarRespostaAssistida } from '../ia-proxy/generation.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
const TRECHOS = [{
  id: 'lc214',
  titulo: 'Lei Complementar 214/2025',
  orgao: 'Planalto',
  data: '2025-01-16',
  url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
  trecho: 'O texto institui o IBS e a CBS nos termos da legislação complementar aplicável.',
}];
const CORPO = { consentimento: true, pergunta: 'O que a LC 214 institui?', trechos: TRECHOS };

const pedirIa = (corpo: unknown) => new Request('https://worker.example/responder-ia', {
  method: 'POST',
  headers: { origin: ORIGIN, 'content-type': 'application/json' },
  body: JSON.stringify(corpo),
});

const respostaModelo = (texto: string) => ({
  choices: [{ message: { role: 'assistant', content: texto } }],
});

test('principal Cloudflare responde e a reserva Groq não é chamada', async () => {
  let chamadasGroq = 0;
  const resultado = await gerarRespostaAssistida({
    ai: { run: async () => respostaModelo('Resposta do principal com base no trecho público. [1]') },
    pergunta: CORPO.pergunta,
    trechos: TRECHOS,
    groqApiKey: 'chave-de-teste-sem-valor-real',
    fetchImpl: (async () => { chamadasGroq += 1; throw new Error('não deveria chamar'); }) as unknown as typeof fetch,
  });
  assert.equal(resultado.provedor, 'cloudflare-workers-ai');
  assert.equal(resultado.modelo, '@cf/google/gemma-4-26b-a4b-it');
  assert.equal(chamadasGroq, 0);
});

test('principal falha e a reserva Groq responde com o mesmo contrato', async () => {
  const chamadas: any[] = [];
  const resultado = await gerarRespostaAssistida({
    ai: { run: async () => { throw new Error('workers_ai_indisponivel'); } },
    pergunta: CORPO.pergunta,
    trechos: TRECHOS,
    groqApiKey: 'chave-de-teste-sem-valor-real',
    groqEnabled: true,
    fetchImpl: (async (url: string, options: any) => {
      chamadas.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => respostaModelo('Resposta da reserva com base no trecho público. [1]'),
      };
    }) as unknown as typeof fetch,
  });
  assert.equal(resultado.provedor, 'groq-reserva');
  assert.equal(resultado.modelo, 'openai/gpt-oss-120b');
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, 'https://api.groq.com/openai/v1/chat/completions');
  const corpo = JSON.parse(chamadas[0].options.body);
  assert.equal(corpo.model, 'openai/gpt-oss-120b');
  assert.equal(corpo.max_completion_tokens, 800);
  assert.equal(corpo.temperature, 0.2);
  assert.equal(chamadas[0].options.redirect, 'manual');
  const mensagens = JSON.stringify(corpo.messages);
  assert.ok(mensagens.includes('O que a LC 214 institui?'));
  assert.ok(mensagens.includes('O texto institui o IBS e a CBS'));
});

test('a chave Groq sozinha não habilita fallback; a flag explícita é obrigatória', async () => {
  let chamadasGroq = 0;
  await assert.rejects(
    gerarRespostaAssistida({
      ai: { run: async () => { throw new Error('workers_ai_indisponivel'); } },
      pergunta: CORPO.pergunta,
      trechos: TRECHOS,
      groqApiKey: 'chave-de-teste-sem-valor-real',
      fetchImpl: (async () => { chamadasGroq += 1; throw new Error('não deveria chamar'); }) as unknown as typeof fetch,
    }),
    /workers_ai_indisponivel/,
  );
  assert.equal(chamadasGroq, 0);
});

test('sem secret GROQ_API_KEY a reserva fica dormente e o erro do principal prevalece', async () => {
  let chamadasGroq = 0;
  await assert.rejects(
    gerarRespostaAssistida({
      ai: { run: async () => { throw new Error('workers_ai_indisponivel'); } },
      pergunta: CORPO.pergunta,
      trechos: TRECHOS,
      groqApiKey: undefined,
      fetchImpl: (async () => { chamadasGroq += 1; throw new Error('não deveria chamar'); }) as unknown as typeof fetch,
    }),
    /workers_ai_indisponivel/,
  );
  assert.equal(chamadasGroq, 0);
});

test('principal e reserva falham: handler devolve resposta guiada com trechos, aviso e CTA', async () => {
  const handler = criarHandler({
    env: {
      ALLOWED_ORIGIN: ORIGIN,
      WEB_SEARCH_ENABLED: 'true',
      AI_ENABLED: 'true',
      REQUIRE_DURABLE_RATE_LIMITER: 'false',
      GROQ_ENABLED: 'true',
      GROQ_API_KEY: 'chave-de-teste-sem-valor-real',
      AI: { run: async () => { throw new Error('workers_ai_indisponivel'); } },
    },
    fetchImpl: (async () => ({ ok: false, status: 429, json: async () => ({}) })) as unknown as typeof fetch,
    agora: () => Date.parse('2026-12-22T10:00:00Z'),
  });
  const response = await handler(pedirIa(CORPO));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.respostaGerada, false);
  assert.equal(data.respostaGuiada, true);
  assert.ok(data.resposta.includes('[1] Lei Complementar 214/2025'));
  assert.ok(data.resposta.includes('WhatsApp'));
  assert.equal(data.fontes.length, 1);
  assert.equal(data.cta.tipo, 'whatsapp');
  assert.ok(data.aviso.includes('Não substitui consultoria'));
});

test('sem principal e sem secret o handler mantém indisponibilidade segura', async () => {
  const handler = criarHandler({
    env: { ALLOWED_ORIGIN: ORIGIN, WEB_SEARCH_ENABLED: 'true', AI_ENABLED: 'true', REQUIRE_DURABLE_RATE_LIMITER: 'false' },
  });
  const response = await handler(pedirIa(CORPO));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).erro, 'modelo_indisponivel');
});

test('sem principal, a chave Groq sem GROQ_ENABLED não libera o provedor externo', async () => {
  const handler = criarHandler({
    env: {
      ALLOWED_ORIGIN: ORIGIN,
      WEB_SEARCH_ENABLED: 'true',
      AI_ENABLED: 'true',
      REQUIRE_DURABLE_RATE_LIMITER: 'false',
      GROQ_API_KEY: 'chave-de-teste-sem-valor-real',
    },
  });
  const response = await handler(pedirIa(CORPO));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).erro, 'modelo_indisponivel');
});

test('principal travado estoura o timeout e a reserva Groq responde', async () => {
  const resultado = await gerarRespostaAssistida({
    ai: { run: () => new Promise(() => {}) },
    pergunta: CORPO.pergunta,
    trechos: TRECHOS,
    groqApiKey: 'chave-de-teste-sem-valor-real',
    groqEnabled: true,
    timeoutPrincipalMs: 10,
    fetchImpl: (async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(respostaModelo('Resposta da reserva após timeout do principal. [1]')),
    })) as unknown as typeof fetch,
  });
  assert.equal(resultado.provedor, 'groq-reserva');
});
