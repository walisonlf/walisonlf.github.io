import test from 'node:test';
import assert from 'node:assert/strict';
import { permitidoPorRobots } from '../radar/lib/fetch.mjs';

const fetchOriginal = globalThis.fetch;

test('robots: resposta 4xx indisponível permite acesso, exceto rate limit', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  try {
    const resultado = await permitidoPorRobots('https://robots-404.example.test/noticias');
    assert.equal(resultado.permitido, true);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});

test('robots: erro 429 não libera coleta durante rate limit', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 429 });
  try {
    const resultado = await permitidoPorRobots('https://robots-429.example.test/noticias');
    assert.equal(resultado.permitido, false);
    assert.match(resultado.motivo, /indisponível/i);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});

test('robots: erro 5xx bloqueia coleta até a política voltar a ser verificável', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  try {
    const resultado = await permitidoPorRobots('https://robots-503.example.test/noticias');
    assert.equal(resultado.permitido, false);
    assert.match(resultado.motivo, /indisponível/i);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});

test('robots: falha de rede não libera coleta por ausência de confirmação', async () => {
  globalThis.fetch = async () => { throw new Error('network unavailable'); };
  try {
    const resultado = await permitidoPorRobots('https://robots-network.example.test/noticias');
    assert.equal(resultado.permitido, false);
    assert.match(resultado.motivo, /indisponível/i);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});

test('robots: regras disallow continuam sendo aplicadas', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () => 'User-agent: *\\nDisallow: /privado',
  });
  try {
    const resultado = await permitidoPorRobots('https://robots-rules.example.test/privado/ato');
    assert.equal(resultado.permitido, false);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
