import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';
import { pesquisarFontesOficiais } from '../ia-proxy/search.mjs';

test('POST /pesquisar consulta fontes externas separadamente e sem geração de respostas', async () => {
  let consultaRecebida = '';
  const handler = criarHandler({
    env: { ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online', WEB_SEARCH_ENABLED: 'true' },
    pesquisarImpl: async (consulta) => {
      consultaRecebida = consulta;
      return [{
        titulo: 'Receita Federal — Reforma Tributária',
        texto: 'Orientações oficiais sobre a implantação da reforma tributária e as obrigações dos contribuintes.',
        fonteNome: 'Receita Federal',
        fonteUrl: 'https://www.gov.br/receitafederal/orientacoes',
        fonteContexto: 'conteúdo textual da página recuperado',
      }];
    },
  });
  const response = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://wlfsolucoesfiscais.online' },
    body: JSON.stringify({ consulta: 'Como a CBS e o IBS afetam uma empresa em 2027?' }),
  }));
  assert.equal(response.status, 200);
  const json = await response.json();
  assert.equal(consultaRecebida, 'Como a CBS e o IBS afetam uma empresa em 2027?');
  assert.equal(json.pesquisaExecutada, true);
  assert.equal(json.total, 1);
  assert.equal(json.resultados[0].categoria, 'oficial');
});

test('rotas generativas e rota smoke não existem, mesmo com variáveis antigas definidas', async () => {
  const handler = criarHandler({
    env: {
      ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online',
      WEB_SEARCH_ENABLED: 'true',
      AI_PUBLIC_ENABLED: 'true',
      AI_PROVIDER: 'cloudflare',
      AI_MODEL: 'modelo-antigo',
    },
  });
  for (const path of ['/', '/assistente', '/__ai_smoke']) {
    const response = await handler(new Request('https://worker.example' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://wlfsolucoesfiscais.online' },
      body: JSON.stringify({ pergunta: 'IBS' }),
    }));
    assert.equal(response.status, 404);
  }
});

test('fallback de pesquisa recupera texto de atos primários oficiais quando o índice não retorna resultados', async () => {
  const chamadas: string[] = [];
  const fetchRealista = async (url: string | URL | Request) => {
    const destino = String(url);
    chamadas.push(destino);
    if (destino.includes('duckduckgo.com/html')) {
      return new Response('<html><body>sem resultados</body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
    }
    return new Response('<html><body><main><h1>Lei Complementar nº 214/2025</h1><p>Art. 1º Ficam instituídos o IBS e a CBS, nos termos da Constituição Federal e desta Lei Complementar. Texto normativo oficial para recuperação e consulta pública. Esta reprodução textual extensa permite verificar a extração do conteúdo principal da norma, a preservação do contexto jurídico e a identificação da origem documental efetivamente consultada pelo sistema.</p></main></body></html>', {
      status: 200, headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  };
  const fontes = await pesquisarFontesOficiais('Diferenças entre IBS e CBS na Reforma Tributária', fetchRealista as typeof fetch);
  assert.ok(fontes.length >= 1);
  assert.ok(fontes.some((fonte) => fonte.id === 'web-normativa-lc214'));
  assert.ok(fontes.some((fonte) => fonte.id === 'web-rfb-orientacoes-reforma'));
  assert.ok(fontes.every((fonte) => fonte.fonteContexto === 'conteúdo textual da página recuperado'));
  assert.ok(chamadas.some((url) => url.includes('lcp214compilado.htm')));
});
