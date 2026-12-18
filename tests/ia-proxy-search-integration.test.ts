import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

test('POST /pesquisar consulta fontes externas separadamente e não chama IA', async () => {
  let consultaRecebida = '';
  let chamadasModelo = 0;
  const handler = criarHandler({
    fetchImpl: async () => {
      chamadasModelo += 1;
      throw new Error('Pesquisa pública não deve chamar um modelo.');
    },
    env: {
      ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online',
      WEB_SEARCH_ENABLED: 'true',
      AI_PUBLIC_ENABLED: 'false',
    },
    pesquisarImpl: async (consulta) => {
      consultaRecebida = consulta;
      return [
        {
          id: 'web-rfb-orientacoes-reforma',
          titulo: 'Receita Federal — Reforma Tributária',
          texto: 'Orientações oficiais sobre a implantação da reforma tributária e as obrigações dos contribuintes.',
          tipo: 'regulamentacao',
          data: '2026-12-17',
          fonteNome: 'Receita Federal',
          fonteUrl: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria',
          fonteContexto: 'conteúdo textual da página recuperado',
        },
        {
          id: 'web-2',
          titulo: 'Portal Contábeis — análise da Reforma Tributária',
          texto: 'Análise técnica para profissionais contábeis sobre impactos operacionais e fiscais da reforma tributária.',
          tipo: 'guia',
          data: '2026-12-17',
          fonteNome: 'Portal Contábeis',
          fonteUrl: 'https://www.contabeis.com.br/artigos/reforma-tributaria',
          fonteContexto: 'conteúdo textual da página recuperado',
        },
      ];
    },
    agora: () => Date.parse('2026-12-18T12:00:00.000Z'),
  });

  const response = await handler(new Request('https://worker.example/pesquisar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://wlfsolucoesfiscais.online',
    },
    body: JSON.stringify({ consulta: 'Como a CBS e o IBS afetam uma empresa em 2027?' }),
  }));

  assert.equal(response.status, 200);
  const json = await response.json();
  assert.equal(consultaRecebida, 'Como a CBS e o IBS afetam uma empresa em 2027?');
  assert.equal(json.pesquisaExecutada, true);
  assert.equal(json.total, 2);
  assert.equal(json.resultados[0].categoria, 'oficial');
  assert.equal(json.resultados[0].url, 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria');
  assert.equal(json.resultados[1].categoria, 'complementar');
  assert.equal(json.resultados[1].url, 'https://www.contabeis.com.br/artigos/reforma-tributaria');
  assert.equal(chamadasModelo, 0);
});

test('payload aceita trechos de análise jurídica complementar da base WLF', async () => {
  const handler = criarHandler({
    fetchImpl: async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        resposta: 'A análise jurídica complementar deve ser conferida com a legislação oficial aplicável ao caso concreto.',
        fundamentacao: [{
          titulo: 'Natureza da fonte',
          descricao: 'O texto é análise jurídica complementar e não substitui o ato normativo oficial.',
          fontes: ['wlf-analise-1'],
        }],
        aplicacaoPratica: [{
          acao: 'Conferir a norma primária',
          detalhe: 'Localize o ato legal citado e confirme vigência e aplicação.',
          fontes: ['wlf-analise-1'],
        }],
        pontosAtencao: [{
          nivel: 'medio',
          descricao: 'Não tratar análise de fonte secundária como publicação oficial.',
          fontes: ['wlf-analise-1'],
        }],
        informacoesPendentes: [],
        fontes: ['wlf-analise-1'],
        tipo: 'guia',
        certeza: 'media',
        limitacoes: ['Confirme a fonte normativa vigente.'],
        validacaoHumana: true,
      }) } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } }),
    env: {
      AI_PROVIDER: 'nvidia',
      AI_NVIDIA_PRODUCTION_SUBSCRIPTION_CONFIRMED: 'true',
      AI_API_KEY: 'chave-teste',
      AI_BASE_URL: 'https://integrate.api.nvidia.com/v1',
      AI_MODEL: 'modelo-teste',
      ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online',
      WEB_SEARCH_ENABLED: 'false',
      AI_PUBLIC_ENABLED: 'true',
    },
  });
  const response = await handler(new Request('https://worker.example/assistente', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://wlfsolucoesfiscais.online' },
    body: JSON.stringify({
      pergunta: 'Como interpretar esta análise jurídica tributária?',
      trechos: [{
        id: 'wlf-analise-1',
        titulo: 'Análise jurídica complementar',
        texto: 'Análise jurídica complementar para contextualização tributária.',
        tipo: 'analise_juridica',
        data: '2026-12-17',
        fonteNome: 'WLF Soluções Fiscais',
        fonteUrl: 'https://wlfsolucoesfiscais.online/analises/tributaria',
      }],
      locale: 'pt-BR',
      schemaVersao: 1,
    }),
  }));
  assert.equal(response.status, 200);
});

test('kill switch impede pesquisa externa e chamada ao provedor mesmo com WEB_SEARCH_ENABLED=true', async () => {
  let chamadas = 0;
  const fetchProibido = async () => {
    chamadas += 1;
    throw new Error('nenhuma chamada externa deveria ocorrer com a IA suspensa');
  };
  const handler = criarHandler({
    fetchImpl: fetchProibido as unknown as typeof fetch,
    env: {
      AI_API_KEY: 'chave-teste',
      AI_BASE_URL: 'https://integrate.api.nvidia.com/v1',
      AI_MODEL: 'modelo-teste',
      ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online',
      WEB_SEARCH_ENABLED: 'true',
      AI_PUBLIC_ENABLED: 'false',
    },
  });
  const response = await handler(new Request('https://worker.example/assistente', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://wlfsolucoesfiscais.online' },
    body: JSON.stringify({ pergunta: 'Reforma Tributária', trechos: [], locale: 'pt-BR', schemaVersao: 1 }),
  }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).erro, 'ia_temporariamente_desativada');
  assert.equal(chamadas, 0);
});

test('fallback de pesquisa recupera texto de atos primários oficiais quando o índice não retorna resultados', async () => {
  const { pesquisarFontesOficiais } = await import('../ia-proxy/search.mjs');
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
