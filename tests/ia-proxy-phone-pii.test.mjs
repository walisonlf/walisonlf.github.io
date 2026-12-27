import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

const ORIGIN = 'https://wlfsolucoesfiscais.online';
const ENV = {
  ALLOWED_ORIGIN: ORIGIN,
  WEB_SEARCH_ENABLED: 'true',
  AI_ENABLED: 'true',
  REQUIRE_DURABLE_RATE_LIMITER: 'false',
};

function request(path, body) {
  return new Request(`https://worker.example${path}`, {
    method: 'POST',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('rejeita números telefônicos brasileiros com DDD, DDI e separadores usuais', async () => {
  const telefones = [
    '(31) 99999-9999',
    '31 99999-9999',
    '+55 (31) 99999-9999',
    '+55 31 99999-9999',
    '+55(31)99999-9999',
    '(31) 9 9999-9999',
    '+55 (31) 9 9999-9999',
    '(031) 99999-9999',
    '031999999999',
    '31/99999/9999',
    '31–99999–9999',
    '55 31 99999-9999',
    '31.99999-9999',
    '3133334444',
    '(31) 3333-4444',
    '+55 31 3333-4444',
  ];

  for (const consulta of telefones) {
    let buscas = 0;
    const handler = criarHandler({
      env: ENV,
      pesquisarImpl: async () => { buscas++; return []; },
    });
    const response = await handler(request('/pesquisar', { consentimento: true, consulta: `Contato: ${consulta}` }));
    assert.equal(response.status, 400, consulta);
    assert.equal((await response.json()).erro, 'consulta_com_dado_pessoal', consulta);
    assert.equal(buscas, 0, `não deve pesquisar ${consulta}`);
  }
});

test('rejeita telefone na rota de IA antes de chamar o modelo', async () => {
  let chamadasIA = 0;
  const handler = criarHandler({
    env: { ...ENV, AI: { run: async () => { chamadasIA++; return {}; } } },
  });
  const response = await handler(request('/responder-ia', {
    consentimento: true,
    pergunta: 'Preciso falar no (31) 99999-9999 sobre o IBS',
    trechos: [{
      id: 'lc214', titulo: 'Lei Complementar 214/2025', orgao: 'Planalto', data: '2025-01-16',
      url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
      trecho: 'Trecho público de referência suficientemente longo para validar a origem do material.',
    }],
  }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).erro, 'pergunta_com_dado_pessoal');
  assert.equal(chamadasIA, 0);
});

test('bloqueia telefone em trecho público selecionado antes de chamar a IA', async () => {
  let chamadasIA = 0;
  const handler = criarHandler({
    env: { ...ENV, AI: { run: async () => { chamadasIA++; return {}; } } },
  });
  const response = await handler(request('/responder-ia', {
    consentimento: true,
    pergunta: 'Resuma a regra de IBS deste trecho público',
    trechos: [{
      id: 'fonte-lei-1', titulo: 'Referência tributária pública', orgao: 'WLF', data: '2025-01-16',
      url: 'https://wlfsolucoesfiscais.online/fontes-e-tabelas',
      trecho: 'Contato para dúvidas: (31) 9 9999-9999. A LC 214/2025 trata de IBS e CBS.',
    }],
  }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).erro, 'trechos_publicos_invalidos');
  assert.equal(chamadasIA, 0);
});

test('não confunde referência fiscal, datas e alíquotas com telefone; mantém regra existente de CNPJ', async () => {
  const consultasPermitidas = [
    'LC 214/2025 e EC 132/2023',
    'Vigência em 01/01/2027; art. 15, II',
    'Alíquota de 12,5% e redução para 0,9%',
    'CNPJ é o cadastro fiscal da empresa; IBS e CBS',
    'LC 214/2025, art. 31; alíquota 9,25% e vigência 01/01/2027',
    'NCM 12345678, CFOP 5102, CST 010; PIS 1,65% e COFINS 7,6%',
  ];
  for (const consulta of consultasPermitidas) {
    let buscas = 0;
    const handler = criarHandler({ env: ENV, pesquisarImpl: async () => { buscas++; return []; } });
    const response = await handler(request('/pesquisar', { consentimento: true, consulta }));
    assert.equal(response.status, 200, consulta);
    assert.equal(buscas, 1, consulta);
  }

  // CNPJ numérico continua tratado pelo padrão específico preexistente;
  // não é um falso positivo introduzido pelo padrão de telefone.
  const handler = criarHandler({ env: ENV, pesquisarImpl: async () => [] });
  const cnpj = await handler(request('/pesquisar', {
    consentimento: true, consulta: 'Consultar CNPJ 12.345.678/0001-90',
  }));
  assert.equal(cnpj.status, 400);
  assert.equal((await cnpj.json()).erro, 'consulta_com_dado_pessoal');
});
