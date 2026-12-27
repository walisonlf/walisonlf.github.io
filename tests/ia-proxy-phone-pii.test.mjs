import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
const ENV = {
  ALLOWED_ORIGIN: ORIGIN,
  WEB_SEARCH_ENABLED: 'true',
  REQUIRE_DURABLE_RATE_LIMITER: 'false',
};

function pedir(path, body, { method = 'POST', envOrigin = ORIGIN } = {}) {
  return new Request(`https://worker.example${path}`, {
    method,
    headers: {
      ...(envOrigin ? { origin: envOrigin } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test('rota ativa /pesquisar bloqueia telefones brasileiros e mantém pesquisa em zero chamadas', async () => {
  let chamadasPesquisa = 0;
  const handler = criarHandler({
    env: ENV,
    pesquisarImpl: async () => { chamadasPesquisa += 1; return []; },
  });
  const consultasComTelefone = [
    '(31) 99999‑9999',
    '(31) 99999—9999',
    '(31) 99999−9999',
    '(31) 99999－9999',
    '+55 (31) 99999-9999',
    '31/99999/9999',
    '31 3333-4444',
    '31' + String.fromCharCode(0x200b) + '99999-9999',
    '（31） 99999-9999',
  ];
  for (const consulta of consultasComTelefone) {
    const response = await handler(pedir('/pesquisar', { consentimento: true, consulta }));
    assert.equal(response.status, 400, consulta);
    assert.equal((await response.json()).erro, 'consulta_com_dado_pessoal', consulta);
  }
  assert.equal(chamadasPesquisa, 0);
});

test('rota ativa /pesquisar não confunde números fiscais com telefone e continua funcional', async () => {
  let consultaRecebida = '';
  const handler = criarHandler({
    env: ENV,
    pesquisarImpl: async (consulta) => { consultaRecebida = consulta; return []; },
  });
  const consulta = 'LC 214/2025, EC 132/2023 e lote 31/3333/4444';
  const response = await handler(pedir('/pesquisar', { consentimento: true, consulta }));
  assert.equal(response.status, 200);
  assert.equal(consultaRecebida, consulta);
  assert.equal((await response.json()).pesquisaExecutada, true);
});

test('/responder-ia aceita referências fiscais sem confundi-las com telefone', async () => {
  const handler = criarHandler({ env: { ...ENV, AI_ENABLED: 'true' } });
  const response = await handler(pedir('/responder-ia', {
    consentimento: true,
    pergunta: 'Explique a LC 214/2025 e EC 132/2023',
    trechos: [{
      id: 'guia-fiscal',
      titulo: 'Guia público da reforma',
      orgao: 'WLF',
      data: '2026-12-21',
      url: 'https://wlfsolucoesfiscais.online/fontes-e-tabelas',
      trecho: 'A LC 214/2025 regulamenta a EC 132/2023; lote 31/3333/4444 é referência fiscal pública.',
    }],
  }));
  // Provider remains disabled by policy; reaching this fallback confirms PII validation passed.
  assert.equal(response.status, 503);
  assert.equal((await response.json()).erro, 'provedor_ia_nao_autorizado');
});

test('rota ativa /model-router/status segue somente de leitura e não habilita inferência', async () => {
  const handler = criarHandler({ env: ENV, agora: () => Date.parse('2026-12-27T12:00:00Z') });
  const response = await handler(pedir('/model-router/status', undefined, { method: 'GET' }));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.inference.publicRouteEnabled, false);
  assert.equal(data.inference.modelRouterFlagEnabled, false);
  assert.equal(data.router.state, 'disabled_by_policy');
  assert.equal(data.router.configuredProviderCount, 0);
});

test('/responder-ia continua desativada por padrão sem processar conteúdo nem chamar IA', async () => {
  let chamadasPesquisa = 0;
  const handler = criarHandler({
    env: { ...ENV, AI: { run: async () => { throw new Error('IA não deve ser chamada'); } } },
    pesquisarImpl: async () => { chamadasPesquisa += 1; return []; },
  });
  const response = await handler(pedir('/responder-ia', {
    consentimento: true,
    pergunta: 'Explique a regra',
    trechos: [],
  }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).erro, 'resposta_ia_desativada');
  assert.equal(chamadasPesquisa, 0);
});

test('validação de URL rejeita telefone em query form-urlencoded com + como espaço', async () => {
  const handler = criarHandler({ env: { ...ENV, AI_ENABLED: 'true' } });
  for (const contato of [
    '%2831%29+99999-9999',
    '%252831%2529%252099999-9999',
    '%2831%29%2099999-9999',
    '31%E2%80%8B99999-9999',
    '%EF%BC%8831%EF%BC%89+99999-9999',
  ]) {
    const response = await handler(pedir('/responder-ia', {
      consentimento: true,
      pergunta: 'Resuma a regra pública de IBS',
      trechos: [{
        id: 'guia-publico',
        titulo: 'Guia público WLF',
        orgao: 'WLF',
        data: '2026-12-21',
        url: `https://wlfsolucoesfiscais.online/fontes-e-tabelas?contato=${contato}`,
        trecho: 'Trecho público suficientemente longo para validar a origem e tratar o tema tributário solicitado.',
      }],
    }));
    assert.equal(response.status, 400, contato);
    assert.equal((await response.json()).erro, 'trechos_publicos_invalidos', contato);
  }
});
