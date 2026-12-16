import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analisarRespostaChat,
  consultarCatalogo,
  probarModelo,
  sanitizarTexto,
  truncarSeguro,
} from '../radar/lib/ai-diagnostico.mjs';

test('diagnóstico IA: sanitiza segredo e trunca prévias', () => {
  const segredo = 'chave-super-secreta-123';
  assert.equal(
    sanitizarTexto('erro ao validar ' + segredo + ' no provedor', segredo),
    'erro ao validar [redigido] no provedor',
  );
  assert.equal(sanitizarTexto('texto normal', ''), 'texto normal');
  assert.equal(truncarSeguro('a'.repeat(300), 50).length, 51);
  assert.equal(truncarSeguro('  linha 1\nlinha 2  ', 100), 'linha 1 linha 2');
});

test('diagnóstico IA: analisa JSON em content e em reasoning_content', () => {
  const emContent = analisarRespostaChat({
    choices: [
      {
        finish_reason: 'stop',
        message: { content: '{\"ok\":true,\"itens\":[\"IBS\"]}', reasoning_content: 'pensei' },
      },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 5 },
  });
  assert.equal(emContent.jsonValido, true);
  assert.equal(emContent.jsonOrigem, 'content');
  assert.equal(emContent.tokensEntrada, 10);
  assert.equal(emContent.tokensSaida, 5);
  assert.equal(emContent.finishReason, 'stop');

  const emRaciocinio = analisarRespostaChat({
    choices: [
      {
        finish_reason: 'stop',
        message: { content: '', reasoning_content: 'texto antes {\"ok\":true} depois' },
      },
    ],
  });
  assert.equal(emRaciocinio.jsonValido, true);
  assert.equal(emRaciocinio.jsonOrigem, 'reasoning_content');
  assert.equal(emRaciocinio.tokensEntrada, 0);

  const truncado = analisarRespostaChat({
    choices: [{ finish_reason: 'length', message: { content: 'sem json' } }],
  });
  assert.equal(truncado.jsonValido, false);
  assert.equal(truncado.jsonOrigem, null);
  assert.equal(truncado.finishReason, 'length');
});

function respostaFalsa(status: number, corpo: string) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => corpo,
  } as Response;
}

test('diagnóstico IA: probarModelo reporta sucesso, HTTP, JSON inválido e timeout', async () => {
  const chave = 'chave-de-teste-secreta';
  let chamada: { url: string; init?: RequestInit } | null = null;

  const sucesso = await probarModelo({
    modelo: 'provedor/modelo-bom',
    baseUrl: 'https://exemplo.test/v1',
    chave,
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      chamada = { url: String(url), init };
      return respostaFalsa(
        200,
        JSON.stringify({
          choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }],
          usage: { prompt_tokens: 12, completion_tokens: 8 },
        }),
      );
    }) as typeof fetch,
  });
  assert.equal(sucesso.ok, true);
  assert.equal(sucesso.httpStatus, 200);
  assert.equal(sucesso.jsonOrigem, 'content');
  assert.equal(sucesso.tokensEntrada, 12);
  assert.equal(sucesso.tokensSaida, 8);
  assert.match(chamada!.url, /\/v1\/chat\/completions$/);
  assert.equal((chamada!.init?.headers as Record<string, string>).authorization, `Bearer ${chave}`);
  assert.equal(JSON.stringify(sucesso).includes(chave), false);

  const erroHttp = await probarModelo({
    modelo: 'provedor/modelo-503',
    baseUrl: 'https://exemplo.test/v1',
    chave,
    fetchImpl: (async () =>
      respostaFalsa(503, `serviço indisponível para ${chave}`)) as typeof fetch,
  });
  assert.equal(erroHttp.ok, false);
  assert.equal(erroHttp.httpStatus, 503);
  assert.equal(erroHttp.erro, 'HTTP 503');
  assert.ok(erroHttp.detalheErro?.includes('[redigido]'));
  assert.equal(JSON.stringify(erroHttp).includes(chave), false);

  const semJson = await probarModelo({
    modelo: 'provedor/modelo-sem-json',
    baseUrl: 'https://exemplo.test/v1',
    chave,
    fetchImpl: (async () =>
      respostaFalsa(
        200,
        JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: 'texto qualquer' } }],
        }),
      )) as typeof fetch,
  });
  assert.equal(semJson.ok, false);
  assert.equal(semJson.erro, 'resposta truncada sem JSON válido');
  assert.equal(semJson.finishReason, 'length');

  const falhaRede = await probarModelo({
    modelo: 'provedor/modelo-timeout',
    baseUrl: 'https://exemplo.test/v1',
    chave,
    timeoutMs: 15000,
    fetchImpl: (async () => {
      const erro = new Error('tempo esgotado');
      erro.name = 'TimeoutError';
      throw erro;
    }) as typeof fetch,
  });
  assert.equal(falhaRede.ok, false);
  assert.equal(falhaRede.erro, 'timeout após 15000ms');
});

test('diagnóstico IA: consultarCatalogo lista e normaliza ids', async () => {
  const ok = await consultarCatalogo({
    baseUrl: 'https://exemplo.test/v1',
    chave: 'teste',
    fetchImpl: (async () =>
      respostaFalsa(
        200,
        JSON.stringify({
          data: [{ id: 'b/modelo' }, { id: 'a/modelo' }, { id: 'b/modelo' }, { id: '  ' }],
        }),
      )) as typeof fetch,
  });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.modelos, ['a/modelo', 'b/modelo']);

  const erro = await consultarCatalogo({
    baseUrl: 'https://exemplo.test/v1',
    chave: 'teste',
    fetchImpl: (async () => respostaFalsa(401, 'não autorizado')) as typeof fetch,
  });
  assert.equal(erro.ok, false);
  assert.equal(erro.erro, 'HTTP 401');
  assert.deepEqual(erro.modelos, []);
});
