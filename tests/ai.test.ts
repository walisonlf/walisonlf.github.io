import test from 'node:test';
import assert from 'node:assert/strict';

import * as ai from '../radar/lib/ai.mjs';

test('ai: extrairJson aceita JSON direto, com markdown e com texto ao redor', () => {
  assert.deepEqual(ai.extrairJson('{"resumo":"ok"}'), { resumo: 'ok' });
  assert.deepEqual(ai.extrairJson('```json\n{"resumo":"ok"}\n```'), { resumo: 'ok' });
  assert.deepEqual(ai.extrairJson('Texto antes {"a":1,"b":"x"} texto depois'), { a: 1, b: 'x' });
  assert.equal(ai.extrairJson('sem json'), null);
  assert.equal(ai.extrairJson(''), null);
});

test('ai: modelosIA lê lista separada por vírgula ou ponto e vírgula', () => {
  const originalModel = process.env.AI_MODEL;
  const originalModels = process.env.AI_MODELS;
  try {
    delete process.env.AI_MODELS;
    process.env.AI_MODEL = 'modelo-a, modelo-b;modelo-a\nmodelo-c';
    assert.deepEqual(ai.modelosIA(), ['modelo-a', 'modelo-b', 'modelo-c']);
    process.env.AI_MODEL = '';
    assert.deepEqual(ai.modelosIA(), ['gpt-4o-mini']);
  } finally {
    if (originalModel === undefined) delete process.env.AI_MODEL;
    else process.env.AI_MODEL = originalModel;
    if (originalModels === undefined) delete process.env.AI_MODELS;
    else process.env.AI_MODELS = originalModels;
  }
});

test('ai: sem AI_API_KEY a IA não está configurada', () => {
  const original = process.env.AI_API_KEY;
  try {
    delete process.env.AI_API_KEY;
    assert.equal(ai.iaConfigurada(), false);
    process.env.AI_API_KEY = 'teste';
    assert.equal(ai.iaConfigurada(), true);
  } finally {
    if (original === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = original;
  }
});

test('ai: timeouts e orçamento respeitam limites mínimos', () => {
  assert.ok(ai.iaTimeoutMs() >= 5000);
  assert.ok(ai.iaOrcamentoMs() >= 30000);
});

test('ai: normalizarComparacao ignora acento, caixa e pontuação', () => {
  assert.equal(ai.normalizarComparacao('Reforma Tributária — IBS/CBS'), 'reforma tributaria ibs cbs');
  assert.equal(ai.normalizarComparacao(null), '');
});

test('ai: trechoConfere exige trecho literal presente no texto oficial', () => {
  const oficial =
    'A Receita Federal publicou a Instrução Normativa RFB nº 2.200, que altera o prazo de entrega da EFD-Contribuições.';
  assert.equal(
    ai.trechoConfere('Instrução Normativa RFB nº 2.200', oficial),
    true,
    'deve aceitar trecho literal',
  );
  assert.equal(
    ai.trechoConfere('INSTRUCAO NORMATIVA RFB Nº 2.200', oficial),
    true,
    'deve aceitar diferença de acento, caixa e pontuação',
  );
  assert.equal(
    ai.trechoConfere('Instrução Normativa RFB nº 9.999', oficial),
    false,
    'não deve aceitar trecho inventado',
  );
  assert.equal(ai.trechoConfere('curto', oficial), false, 'não deve aceitar trecho curto');
  assert.equal(ai.trechoConfere('', oficial), false);
});

test('ai: trechoConfere aceita citação com elipse entre partes reais', () => {
  const oficial =
    'O prazo de entrega da EFD-Contribuições foi alterado. A nova data passa a valer para fatos geradores a partir de janeiro.';
  assert.equal(
    ai.trechoConfere('O prazo de entrega da EFD-Contribuições foi alterado … para fatos geradores a partir de janeiro', oficial),
    true,
  );
});

test('ai: normalizarFicha usa vocabulário controlado e descarta prazo vazio', () => {
  const ficha = ai.normalizarFicha({
    oQueMudou: '  Alterou o prazo da EFD.  ',
    quemAfetado: ['Indústria', 'industria', 'Serviços', 'Pessoas físicas', 'Lucro Real'],
    prazo: 'não informado',
    acaoSugerida: 'Revisar o calendário interno.',
    trechoApoio: 'trecho',
  });
  assert.equal(ficha.oQueMudou, 'Alterou o prazo da EFD.');
  assert.deepEqual(ficha.quemAfetado, ['Indústria', 'Serviços', 'Lucro Real']);
  assert.equal(ficha.prazo, null);
  assert.equal(ficha.acaoSugerida, 'Revisar o calendário interno.');
  assert.equal(ficha.trechoApoio, 'trecho');
});

test('ai: normalizarFicha aceita string de afetados separada por vírgula', () => {
  const ficha = ai.normalizarFicha({ quemAfetado: 'Comércio; Serviços' });
  assert.deepEqual(ficha.quemAfetado, ['Comércio', 'Serviços']);
});

test('ai: avaliarVerificacao só confirma com trecho localizado', () => {
  const textoOficial =
    'A Instrução Normativa RFB nº 2.200 altera o prazo de entrega da EFD-Contribuições para os fatos geradores de 2027.';

  const confirmada = ai.avaliarVerificacao({
    verificacao: {
      fidelidade: 'confirmada',
      confianca: 'alta',
      problemas: [],
      trechoApoio: 'altera o prazo de entrega da EFD-Contribuições',
    },
    textoOficial,
  });
  assert.equal(confirmada.verificado, true);
  assert.equal(confirmada.iaVerificacao, 'confirmada');
  assert.equal(confirmada.confianca, 'alta');

  const semTrecho = ai.avaliarVerificacao({
    verificacao: { fidelidade: 'confirmada', confianca: 'alta', problemas: [] },
    textoOficial,
  });
  assert.equal(semTrecho.verificado, false);
  assert.equal(semTrecho.iaVerificacao, 'parcial');
  assert.ok(semTrecho.problemas.some((p) => /trecho de apoio/i.test(p)));

  const trechoInventado = ai.avaliarVerificacao({
    verificacao: {
      fidelidade: 'confirmada',
      confianca: 'alta',
      trechoApoio: 'A alíquota do IBS será de 12% em 2027 para todos os setores.',
    },
    textoOficial,
  });
  assert.equal(trechoInventado.verificado, false);
  assert.equal(trechoInventado.trechoApoio, null);
});

test('ai: avaliarVerificacao trata parcial, não confirmada e ausência de resposta', () => {
  const parcial = ai.avaliarVerificacao({
    verificacao: { fidelidade: 'parcial', confianca: 'media', problemas: ['omite prazo'] },
    textoOficial: 'texto oficial',
  });
  assert.equal(parcial.iaVerificacao, 'parcial');
  assert.equal(parcial.verificado, false);
  assert.deepEqual(parcial.problemas, ['omite prazo']);

  const naoConfirmada = ai.avaliarVerificacao({
    verificacao: { fidelidade: 'nao_confirmada', confianca: 'baixa', problemas: ['inventa data'] },
    textoOficial: 'texto oficial',
  });
  assert.equal(naoConfirmada.iaVerificacao, 'nao_verificada');
  assert.equal(naoConfirmada.verificado, false);

  const ausente = ai.avaliarVerificacao({});
  assert.equal(ausente.iaVerificacao, 'nao_verificada');
  assert.equal(ausente.verificado, false);
});

test('ai: cache de verificação registra, consulta e limita entradas', () => {
  const chave = ai.chaveFidelidade(
    { url: 'https://exemplo.gov.br/a', titulo: 'T', resumoOriginal: 'R' },
    { resumo: 'resumo', analiseWlf: 'analise', modelo: 'modelo-a' },
  );
  assert.equal(chave.length, 24);

  let cache: { versao: number; atualizadoEm: string | null; entradas: Record<string, unknown> } = {
    versao: 1,
    atualizadoEm: null,
    entradas: {},
  };
  assert.equal(ai.consultarCache(cache, chave), null);

  cache = ai.registrarCache(cache, chave, { iaVerificacao: 'confirmada', verificado: true });
  const entrada = ai.consultarCache(cache, chave);
  assert.ok(entrada);
  assert.equal(entrada.iaVerificacao, 'confirmada');
  assert.ok(entrada.verificadoEm);

  for (let i = 0; i < 5; i++) {
    cache = ai.registrarCache(cache, `chave-${i}`, { iaVerificacao: 'parcial' }, `2026-01-0${i + 1}T00:00:00.000Z`);
  }
  assert.equal(Object.keys(cache.entradas).length, 6);
});

test('ai: modelosVerificacao evita o modelo gerador como primeira opção', () => {
  const originalModel = process.env.AI_MODEL;
  const originalVerify = process.env.AI_VERIFY_MODEL;
  try {
    delete process.env.AI_VERIFY_MODEL;
    process.env.AI_MODEL = 'modelo-a,modelo-b';
    assert.deepEqual(ai.modelosVerificacao('modelo-a'), ['modelo-b', 'modelo-a']);
    assert.deepEqual(ai.modelosVerificacao(null), ['modelo-a', 'modelo-b']);
    process.env.AI_VERIFY_MODEL = 'verificador-fixo';
    assert.deepEqual(ai.modelosVerificacao('modelo-a'), ['verificador-fixo']);
  } finally {
    if (originalModel === undefined) delete process.env.AI_MODEL;
    else process.env.AI_MODEL = originalModel;
    if (originalVerify === undefined) delete process.env.AI_VERIFY_MODEL;
    else process.env.AI_VERIFY_MODEL = originalVerify;
  }
});

test('ai: limite de verificações acompanha AI_MAX_ITEMS e aceita zero', () => {
  const originalItens = process.env.AI_MAX_ITEMS;
  const originalVerif = process.env.AI_MAX_VERIFICACOES;
  try {
    delete process.env.AI_MAX_VERIFICACOES;
    process.env.AI_MAX_ITEMS = '4';
    assert.equal(ai.iaMaxVerificacoes(), 4);
    process.env.AI_MAX_VERIFICACOES = '0';
    assert.equal(ai.iaMaxVerificacoes(), 0);
    process.env.AI_MAX_VERIFICACOES = '7';
    assert.equal(ai.iaMaxVerificacoes(), 7);
  } finally {
    if (originalItens === undefined) delete process.env.AI_MAX_ITEMS;
    else process.env.AI_MAX_ITEMS = originalItens;
    if (originalVerif === undefined) delete process.env.AI_MAX_VERIFICACOES;
    else process.env.AI_MAX_VERIFICACOES = originalVerif;
  }
});

test('ai: estimarCustoUsd só calcula com preços configurados e tokens informados', () => {
  const originalEntrada = process.env.AI_PRECO_ENTRADA_USD_MILHAO;
  const originalSaida = process.env.AI_PRECO_SAIDA_USD_MILHAO;
  try {
    delete process.env.AI_PRECO_ENTRADA_USD_MILHAO;
    delete process.env.AI_PRECO_SAIDA_USD_MILHAO;
    assert.equal(ai.precosIA(), null);
    assert.equal(ai.estimarCustoUsd({ tokensEntrada: 1000, tokensSaida: 500 }), null);

    process.env.AI_PRECO_ENTRADA_USD_MILHAO = '0.5';
    process.env.AI_PRECO_SAIDA_USD_MILHAO = '1.5';
    assert.deepEqual(ai.precosIA(), { entrada: 0.5, saida: 1.5 });
    assert.equal(
      ai.estimarCustoUsd({ tokensEntrada: 2_000_000, tokensSaida: 1_000_000 }),
      2.5,
    );
    assert.equal(ai.estimarCustoUsd({ tokensEntrada: 0, tokensSaida: 0 }), null);
  } finally {
    if (originalEntrada === undefined) delete process.env.AI_PRECO_ENTRADA_USD_MILHAO;
    else process.env.AI_PRECO_ENTRADA_USD_MILHAO = originalEntrada;
    if (originalSaida === undefined) delete process.env.AI_PRECO_SAIDA_USD_MILHAO;
    else process.env.AI_PRECO_SAIDA_USD_MILHAO = originalSaida;
  }
});

test('ai: melhorarComIA e verificarComIA reportam fallback, tokens e uso da API', async () => {
  const chaves = [
    'AI_API_KEY',
    'AI_MODEL',
    'AI_MODELS',
    'AI_VERIFY_MODEL',
    'AI_BASE_URL',
    'AI_PRECO_ENTRADA_USD_MILHAO',
    'AI_PRECO_SAIDA_USD_MILHAO',
    'AI_MIN_INTERVAL_MS',
    'AI_HTTP_RETRIES',
    'AI_RETRY_BASE_MS',
  ] as const;
  const originais = Object.fromEntries(chaves.map((chave) => [chave, process.env[chave]])) as Record<
    (typeof chaves)[number],
    string | undefined
  >;
  const fetchOriginal = globalThis.fetch;
  let modo = 'resumo';
  let chamadas = 0;

  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    chamadas += 1;
    const corpo = JSON.parse(String(init?.body ?? '{}')) as { model: string };
    if (modo === 'resumo' && corpo.model === 'modelo-a') {
      return new Response('indisponível', { status: 503 });
    }
    const conteudo =
      modo === 'resumo'
        ? {
            resumo:
              'A Receita Federal publicou norma de teste com prazo de entrega definido para 2027.',
            analiseWlf:
              'O que observar: o prazo citado na norma. Limites: confirme o texto oficial completo.',
            categoria: 'Legislação federal',
            relevancia: 'Relevante',
            motivoRelevancia: 'A norma altera prazo de entrega.',
            oQueMudou: 'Alterou o prazo de entrega.',
            quemAfetado: ['Indústria', 'Lucro Real'],
            prazo: '2027',
            acaoSugerida: 'Revisar o calendário interno.',
            trechoApoio: 'altera o prazo de entrega da EFD-Contribuições',
          }
        : {
            fidelidade: 'confirmada',
            confianca: 'alta',
            problemas: [],
            trechoApoio: 'altera o prazo de entrega da EFD-Contribuições',
          };
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(conteudo) } }],
        usage: { prompt_tokens: 120, completion_tokens: 45 },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    process.env.AI_API_KEY = 'chave-de-teste';
    process.env.AI_MODEL = 'modelo-a,modelo-b';
    delete process.env.AI_MODELS;
    delete process.env.AI_VERIFY_MODEL;
    process.env.AI_BASE_URL = 'https://exemplo.test/v1';
    delete process.env.AI_PRECO_ENTRADA_USD_MILHAO;
    delete process.env.AI_PRECO_SAIDA_USD_MILHAO;
    process.env.AI_MIN_INTERVAL_MS = '0';
    process.env.AI_HTTP_RETRIES = '0';
    process.env.AI_RETRY_BASE_MS = '0';
    ai.redefinirEstadoIA();

    const item = {
      titulo: 'Instrução Normativa RFB nº 2.200',
      url: 'https://exemplo.gov.br/norma',
      fonteNome: 'Receita Federal',
      orgao: 'Receita Federal do Brasil',
      resumoOriginal:
        'A Instrução Normativa RFB nº 2.200 altera o prazo de entrega da EFD-Contribuições para os fatos geradores de 2027.',
    };
    const base = { categoria: 'Legislação federal', relevancia: 'Informativo' };

    const gerado = await ai.melhorarComIA(item, base);
    assert.ok(gerado);
    assert.equal(gerado.modelo, 'modelo-b');
    assert.equal(gerado.tentativas, 2);
    assert.equal(gerado.fallbacks, 1);
    assert.equal(gerado.tokensEntrada, 120);
    assert.equal(gerado.tokensSaida, 45);
    assert.equal(gerado.custoUsd, null);
    assert.deepEqual(gerado.quemAfetado, ['Indústria', 'Lucro Real']);

    modo = 'verificacao';
    const verificacao = await ai.verificarComIA(item, gerado);
    assert.ok(verificacao);
    assert.equal(verificacao.iaVerificacao, 'confirmada');
    assert.equal(verificacao.verificado, true);
    assert.equal(verificacao.modelo, 'modelo-a');
    assert.equal(verificacao.fallbacks, 0);
    assert.equal(verificacao.tokensEntrada, 120);
    assert.equal(verificacao.custoUsd, null);
    assert.ok(chamadas >= 3);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const chave of chaves) {
      if (originais[chave] === undefined) delete process.env[chave];
      else process.env[chave] = originais[chave];
    }
    ai.redefinirEstadoIA();
  }
});

function respostaJson(conteudo: Record<string, unknown>, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(conteudo) } }],
      usage: { prompt_tokens: 100, completion_tokens: 30 },
    }),
    { status, headers: { 'content-type': 'application/json' } },
  );
}

const conteudoResumo = {
  resumo: 'A Receita Federal publicou norma de teste com prazo de entrega definido para 2027.',
  analiseWlf: 'O que observar: o prazo citado na norma. Limites: confirme o texto oficial completo.',
  categoria: 'Legislação federal',
  relevancia: 'Relevante',
  motivoRelevancia: 'A norma altera prazo de entrega.',
  oQueMudou: 'Alterou o prazo de entrega.',
  quemAfetado: ['Indústria'],
  prazo: '2027',
  acaoSugerida: 'Revisar o calendário interno.',
  trechoApoio: 'altera o prazo de entrega da EFD-Contribuições',
};

const itemTeste = {
  titulo: 'Instrução Normativa RFB nº 2.200',
  url: 'https://exemplo.gov.br/norma',
  fonteNome: 'Receita Federal',
  orgao: 'Receita Federal do Brasil',
  resumoOriginal:
    'A Instrução Normativa RFB nº 2.200 altera o prazo de entrega da EFD-Contribuições para os fatos geradores de 2027.',
};

test('ai: valida chave e base URL (HTTPS, sem credenciais, query ou fragmento)', () => {
  const originalBase = process.env.AI_BASE_URL;
  const originalChave = process.env.AI_API_KEY;
  try {
    assert.equal(ai.chaveApiValida('chave-valida'), true);
    assert.equal(ai.chaveApiValida('  chave  '), true);
    assert.equal(ai.chaveApiValida('linha1\nlinha2'), false);
    assert.equal(ai.chaveApiValida('   '), false);
    assert.equal(ai.chaveApiValida(undefined), false);

    process.env.AI_API_KEY = 'chave-com-quebra\n';
    assert.equal(ai.iaConfigurada(), false);
    process.env.AI_API_KEY = 'chave-valida';

    process.env.AI_BASE_URL = 'https://integrate.api.nvidia.com/v1/';
    assert.equal(ai.urlBaseIA(), 'https://integrate.api.nvidia.com/v1');
    process.env.AI_BASE_URL = 'http://integrate.api.nvidia.com/v1';
    assert.equal(ai.urlBaseIA(), null);
    process.env.AI_BASE_URL = 'https://usuario:senha@exemplo.test/v1';
    assert.equal(ai.urlBaseIA(), null);
    process.env.AI_BASE_URL = 'https://exemplo.test/v1?chave=1';
    assert.equal(ai.urlBaseIA(), null);
    process.env.AI_BASE_URL = 'https://exemplo.test/v1#frag';
    assert.equal(ai.urlBaseIA(), null);
    process.env.AI_BASE_URL = 'nao-e-url';
    assert.equal(ai.urlBaseIA(), null);
  } finally {
    if (originalBase === undefined) delete process.env.AI_BASE_URL;
    else process.env.AI_BASE_URL = originalBase;
    if (originalChave === undefined) delete process.env.AI_API_KEY;
    else process.env.AI_API_KEY = originalChave;
  }
});

test('ai: retenta erro transitório (429/5xx) respeitando Retry-After', async () => {
  const chaves = ['AI_API_KEY', 'AI_MODEL', 'AI_MODELS', 'AI_BASE_URL', 'AI_MIN_INTERVAL_MS', 'AI_HTTP_RETRIES', 'AI_RETRY_BASE_MS'] as const;
  const originais = Object.fromEntries(chaves.map((c) => [c, process.env[c]])) as Record<(typeof chaves)[number], string | undefined>;
  const fetchOriginal = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = (async () => {
    chamadas += 1;
    if (chamadas === 1) {
      return new Response('limite', { status: 429, headers: { 'retry-after': '0' } });
    }
    return respostaJson(conteudoResumo);
  }) as typeof fetch;
  try {
    process.env.AI_API_KEY = 'chave-teste';
    process.env.AI_MODEL = 'modelo-a';
    delete process.env.AI_MODELS;
    process.env.AI_BASE_URL = 'https://exemplo.test/v1';
    process.env.AI_MIN_INTERVAL_MS = '0';
    process.env.AI_HTTP_RETRIES = '1';
    process.env.AI_RETRY_BASE_MS = '0';
    ai.redefinirEstadoIA();

    const gerado = await ai.melhorarComIA(itemTeste, { categoria: 'Legislação federal', relevancia: 'Informativo' });
    assert.ok(gerado);
    assert.equal(chamadas, 2);
    assert.equal(gerado.modelo, 'modelo-a');
    assert.equal(gerado.tentativas, 1);
    assert.equal(gerado.fallbacks, 0);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const c of chaves) {
      if (originais[c] === undefined) delete process.env[c];
      else process.env[c] = originais[c];
    }
    ai.redefinirEstadoIA();
  }
});

test('ai: prioriza o último modelo que funcionou nas chamadas seguintes', async () => {
  const chaves = ['AI_API_KEY', 'AI_MODEL', 'AI_MODELS', 'AI_BASE_URL', 'AI_MIN_INTERVAL_MS', 'AI_HTTP_RETRIES', 'AI_RETRY_BASE_MS'] as const;
  const originais = Object.fromEntries(chaves.map((c) => [c, process.env[c]])) as Record<(typeof chaves)[number], string | undefined>;
  const fetchOriginal = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const corpo = JSON.parse(String(init?.body ?? '{}')) as { model: string };
    chamadas.push(corpo.model);
    if (corpo.model === 'modelo-a') return new Response('indisponível', { status: 400 });
    return respostaJson(conteudoResumo);
  }) as typeof fetch;
  try {
    process.env.AI_API_KEY = 'chave-teste';
    process.env.AI_MODEL = 'modelo-a,modelo-b';
    delete process.env.AI_MODELS;
    process.env.AI_BASE_URL = 'https://exemplo.test/v1';
    process.env.AI_MIN_INTERVAL_MS = '0';
    process.env.AI_HTTP_RETRIES = '0';
    process.env.AI_RETRY_BASE_MS = '0';
    ai.redefinirEstadoIA();

    const primeiro = await ai.melhorarComIA(itemTeste, { categoria: 'Legislação federal', relevancia: 'Informativo' });
    assert.equal(primeiro?.modelo, 'modelo-b');
    assert.deepEqual(chamadas, ['modelo-a', 'modelo-b']);

    chamadas.length = 0;
    const segundo = await ai.melhorarComIA(itemTeste, { categoria: 'Legislação federal', relevancia: 'Informativo' });
    assert.equal(segundo?.modelo, 'modelo-b');
    assert.equal(segundo?.tentativas, 1);
    assert.deepEqual(chamadas, ['modelo-b']);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const c of chaves) {
      if (originais[c] === undefined) delete process.env[c];
      else process.env[c] = originais[c];
    }
    ai.redefinirEstadoIA();
  }
});


test('ai: iaEsforcoRaciocinio valida vocabulário de reasoning_effort', () => {
  const original = process.env.AI_REASONING_EFFORT;
  try {
    delete process.env.AI_REASONING_EFFORT;
    assert.equal(ai.iaEsforcoRaciocinio(), null);
    process.env.AI_REASONING_EFFORT = ' low ';
    assert.equal(ai.iaEsforcoRaciocinio(), 'low');
    process.env.AI_REASONING_EFFORT = 'HIGH';
    assert.equal(ai.iaEsforcoRaciocinio(), 'high');
    process.env.AI_REASONING_EFFORT = 'extremo';
    assert.equal(ai.iaEsforcoRaciocinio(), null);
  } finally {
    if (original === undefined) delete process.env.AI_REASONING_EFFORT;
    else process.env.AI_REASONING_EFFORT = original;
  }
});

test('ai: envia reasoning_effort e repete sem o campo quando o modelo o rejeita', async () => {
  const chaves = ['AI_API_KEY', 'AI_MODEL', 'AI_MODELS', 'AI_BASE_URL', 'AI_MIN_INTERVAL_MS', 'AI_HTTP_RETRIES', 'AI_RETRY_BASE_MS', 'AI_REASONING_EFFORT'] as const;
  const originais = Object.fromEntries(chaves.map((c) => [c, process.env[c]])) as Record<(typeof chaves)[number], string | undefined>;
  const fetchOriginal = globalThis.fetch;
  const corpos: Array<Record<string, unknown>> = [];
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const corpo = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    corpos.push(corpo);
    if ('reasoning_effort' in corpo) {
      return new Response(
        JSON.stringify({ error: { message: 'Unrecognized request argument supplied: reasoning_effort' } }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    }
    return respostaJson(conteudoResumo);
  }) as typeof fetch;
  try {
    process.env.AI_API_KEY = 'chave-teste';
    process.env.AI_MODEL = 'modelo-a';
    delete process.env.AI_MODELS;
    process.env.AI_BASE_URL = 'https://exemplo.test/v1';
    process.env.AI_MIN_INTERVAL_MS = '0';
    process.env.AI_HTTP_RETRIES = '0';
    process.env.AI_RETRY_BASE_MS = '0';
    process.env.AI_REASONING_EFFORT = 'low';
    ai.redefinirEstadoIA();

    const gerado = await ai.melhorarComIA(itemTeste, { categoria: 'Legislação federal', relevancia: 'Informativo' });
    assert.ok(gerado);
    assert.equal(gerado.modelo, 'modelo-a');
    assert.equal(corpos.length, 2);
    assert.equal(corpos[0]?.reasoning_effort, 'low');
    assert.equal('reasoning_effort' in (corpos[1] ?? {}), false);
  } finally {
    globalThis.fetch = fetchOriginal;
    for (const c of chaves) {
      if (originais[c] === undefined) delete process.env[c];
      else process.env[c] = originais[c];
    }
    ai.redefinirEstadoIA();
  }
});
