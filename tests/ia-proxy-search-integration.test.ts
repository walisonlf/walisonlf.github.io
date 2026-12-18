import test from 'node:test';
import assert from 'node:assert/strict';
import { criarHandler } from '../ia-proxy/handler.mjs';

test('pesquisa externa prioriza fontes oficiais e também inclui publicações técnicas confiáveis', async () => {
  const locais = Array.from({ length: 6 }, (_, i) => ({
    id: `wlf-fonte-${i + 1}`,
    titulo: `Conteúdo WLF ${i + 1}`,
    texto: 'Conteúdo técnico local de apoio à análise fiscal e tributária.',
    tipo: 'guia',
    data: '2026-12-17',
    fonteNome: 'WLF Soluções Fiscais',
    fonteUrl: `https://wlfsolucoesfiscais.online/conteudo/${i + 1}`,
  }));
  const payload = {
    pergunta: 'Como a CBS e o IBS afetam uma empresa em 2027?',
    trechos: locais,
    locale: 'pt-BR',
    schemaVersao: 1,
  };
  let corpoEnviado: any;
  const fetchSimulado = async (url: string, init?: RequestInit) => {
    if (url.includes('duckduckgo.com/html')) {
      return new Response(`
        <div class="result">
          <a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.gov.br%2Freceitafederal%2Fpt-br%2Fassuntos%2Freforma-tributaria">Receita Federal — Reforma Tributária</a>
          <a class="result__snippet">Orientações oficiais sobre a implantação da reforma tributária e as obrigações dos contribuintes.</a>
        </div>
        <div class="result">
          <a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fwww.contabeis.com.br%2Fartigos%2Freforma-tributaria">Portal Contábeis — análise da Reforma Tributária</a>
          <a class="result__snippet">Análise técnica para profissionais contábeis sobre impactos operacionais e fiscais da reforma tributária.</a>
        </div>`);
    }
    if (!init?.body) {
      return new Response('<html><main><h1>Orientações oficiais da Reforma Tributária</h1><p>' +
        'Conteúdo oficial de apoio sobre IBS e CBS, alíquotas de referência, atribuições institucionais e etapas previstas na legislação complementar. ' +
        'A página explica o processo de definição das alíquotas de referência e remete à Lei Complementar nº 214/2025. ' +
        'Texto de referência suficiente para comprovar a recuperação do conteúdo da publicação oficial.</p></main></html>', {
        status: 200, headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
    corpoEnviado = JSON.parse(String(init.body));
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        resposta: 'A implantação deve ser avaliada conforme as regras oficiais e a situação da empresa. A aplicação depende dos documentos, da operação e do período.',
        fundamentacao: [{
          titulo: 'Regra e enquadramento',
          descricao: 'A Receita Federal apresenta orientação institucional sobre a definição das alíquotas de referência; a competência e a regra legal devem ser conferidas nos atos primários.',
          fontes: ['web-rfb-orientacoes-reforma'],
        }],
        aplicacaoPratica: [{
          acao: 'Conferir os documentos fiscais',
          detalhe: 'Mapeie os documentos e cadastros para comparar o cenário atual com a regra aplicável.',
          fontes: ['web-rfb-orientacoes-reforma'],
        }],
        pontosAtencao: [{
          nivel: 'medio',
          descricao: 'A orientação administrativa complementa, mas não substitui, a leitura dos atos normativos primários.',
          fontes: ['web-2'],
        }],
        informacoesPendentes: ['Regime e tipo de operação da empresa.'],
        fontes: ['web-rfb-orientacoes-reforma', 'web-2'],
        tipo: 'regulamentacao',
        certeza: 'media',
        limitacoes: ['A aplicação da orientação depende da conferência da operação e da norma vigente.'],
        validacaoHumana: true,
      }) } }],
      usage: { prompt_tokens: 200, completion_tokens: 100 },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const handler = criarHandler({
    fetchImpl: fetchSimulado as unknown as typeof fetch,
    env: {
      AI_API_KEY: 'chave-teste',
      AI_BASE_URL: 'https://integrate.api.nvidia.com/v1',
      AI_MODEL: 'modelo-teste',
      ALLOWED_ORIGIN: 'https://wlfsolucoesfiscais.online',
      WEB_SEARCH_ENABLED: 'true',
      AI_PUBLIC_ENABLED: 'true',
    },
  });
  const response = await handler(new Request('https://worker.example/assistente', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://wlfsolucoesfiscais.online',
    },
    body: JSON.stringify(payload),
  }));
  assert.equal(response.status, 200);
  assert.equal(corpoEnviado.messages[1].content.includes('Receita Federal — Reforma Tributária'), true);
  const trechos = JSON.parse(corpoEnviado.messages[1].content.match(/\{[\s\S]*\}/)?.[0] ?? '{}').fontesDisponiveis;
  assert.equal(trechos.length, 8);
  assert.equal(trechos.filter((item: any) => item.id.startsWith('wlf-')).length, 4);
  assert.equal(trechos.some((item: any) => item.id === 'web-rfb-orientacoes-reforma' && item.tipo === 'guia'), true);
  assert.equal(trechos.some((item: any) => item.id === 'web-2' && item.tipo === 'guia'), true);
  const json = await response.json();
  assert.equal(json.pesquisaExterna, true);
  assert.equal(json.fontesExternasEncontradas.length, 4);
  const fonteRfb = json.fontesExternasEncontradas.find((fonte: any) => fonte.id === 'web-rfb-orientacoes-reforma');
  assert.equal(fonteRfb.url, 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/orientacoes-da-reforma-tributaria');
  assert.equal(fonteRfb.fonteContexto, 'conteúdo textual da página recuperado');
  assert.equal(json.fontesExternas[0].url, fonteRfb.url);
  assert.equal(json.fontesExternas[1].url, 'https://www.contabeis.com.br/artigos/reforma-tributaria');
  assert.equal(json.fontesExternas[0].fonteContexto, 'conteúdo textual da página recuperado');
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
