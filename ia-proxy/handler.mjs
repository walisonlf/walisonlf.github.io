/**
 * WLF Assistente Fiscal — pesquisa pública consentida e status do Model Router.
 * Inferência generativa permanece bloqueada sem provedor autorizado e custo zero comprovado.
 */
import { classificarUrl, pesquisarFontesOficiais } from './search.mjs';
import { createModelRouter, MODEL_ROUTER_PROTOCOL } from '../wlf-ai-os/model-router.mjs';
import { json, flagLigada, originHeaders, lerCorpoLimitado } from './http.mjs';
import { sanitizarConsulta, contemDadoPessoal, validarTrechosPublicos } from './privacy.mjs';
import { criarLimitadorLocal, limitar } from './rate-limit.mjs';
// REQUIRE_DURABLE_RATE_LIMITER is enforced in rate-limit.mjs (fail-closed by default).

export function criarHandler({
  fetchImpl = globalThis.fetch,
  env = {},
  agora = Date.now,
  pesquisarImpl = pesquisarFontesOficiais,
  cryptoImpl = globalThis.crypto,
  limitadorLocal = criarLimitadorLocal({ agora }),
} = {}) {
  const modelRouter = createModelRouter({ policy: { enabled: false, maxCostMicros: 0, maxDailyTokens: 0, authorizedProviderIds: [] }, providers: [] });
  return async function handler(request) {
    const pathname = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    if (pathname !== '/pesquisar' && pathname !== '/responder-ia' && pathname !== '/model-router/status') return json(404, { erro: 'nao_encontrado' });

    const cors = originHeaders(request, env);
    if (!cors) return json(403, { erro: 'origem_nao_permitida' });

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors,
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '600',
        },
      });
    }
    if (pathname === '/model-router/status') {
      if (request.method !== 'GET') return json(405, { erro: 'metodo_nao_permitido' }, { ...cors, allow: 'GET, OPTIONS' });
      return json(200, {
        protocol: MODEL_ROUTER_PROTOCOL,
        generatedAt: new Date(agora()).toISOString(),
        router: modelRouter.getStatus(),
        inference: {
          modelRouterFlagEnabled: flagLigada(env.MODEL_ROUTER_ENABLED),
          configuredCostCeilingMicros: Number.isFinite(Number(env.MODEL_ROUTER_MAX_COST_MICROS ?? 0)) ? Number(env.MODEL_ROUTER_MAX_COST_MICROS ?? 0) : null,
          publicRouteEnabled: flagLigada(env.AI_ENABLED),
          groqFallbackEnabled: flagLigada(env.GROQ_ENABLED),
        },
      }, cors);
    }
    if (request.method !== 'POST') {
      return json(405, { erro: 'metodo_nao_permitido' }, { ...cors, allow: 'POST, OPTIONS' });
    }
    const endpointIa = pathname === '/responder-ia';
    if (endpointIa && !flagLigada(env.AI_ENABLED)) {
      return json(503, { erro: 'resposta_ia_desativada' }, cors);
    }
    if (!endpointIa && !flagLigada(env.WEB_SEARCH_ENABLED)) {
      return json(503, { erro: 'pesquisa_externa_desativada' }, cors);
    }

    const contentType = request.headers.get('content-type') ?? '';
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      return json(415, { erro: 'tipo_de_conteudo_nao_suportado' }, cors);
    }
    const declared = Number(request.headers.get('content-length') ?? '0');
    const limiteCorpo = endpointIa ? 10240 : 2048;
    if (Number.isFinite(declared) && declared > limiteCorpo) return json(413, { erro: 'consulta_muito_grande' }, cors);
    const lido = await lerCorpoLimitado(request, limiteCorpo);
    if (!lido.ok) {
      return json(lido.grande ? 413 : 400, { erro: lido.grande ? 'consulta_muito_grande' : 'corpo_ilegivel' }, cors);
    }
    const raw = lido.texto;

    let body;
    try { body = JSON.parse(raw); } catch { return json(400, { erro: 'json_invalido' }, cors); }

    if (endpointIa) {
      if (!body || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).sort().join(',') !== 'consentimento,pergunta,trechos'
        || body.consentimento !== true) {
        return json(400, {
          erro: 'autorizacao_ou_contrato_invalido',
          mensagem: 'A resposta assistida exige autorização explícita e somente pergunta atual com trechos públicos selecionados.',
        }, cors);
      }
      const pergunta = sanitizarConsulta(body.pergunta);
      if (!pergunta) return json(400, { erro: 'pergunta_invalida', mensagem: 'Use uma pergunta de 3 a 400 caracteres.' }, cors);
      if (contemDadoPessoal(pergunta)) {
        return json(400, {
          erro: 'pergunta_com_dado_pessoal',
          mensagem: 'Remova CPF, CNPJ, e-mail, telefone, chave ou identificador antes de usar a resposta assistida.',
        }, cors);
      }
      const validacaoTrechos = validarTrechosPublicos(body.trechos);
      if (!validacaoTrechos.ok) return json(400, { erro: 'trechos_publicos_invalidos', mensagem: validacaoTrechos.mensagem }, cors);
      const fontesGuiadas = validacaoTrechos.trechos.map((trecho, indice) => ({
        numero: indice + 1, titulo: trecho.titulo, orgao: trecho.orgao, data: trecho.data, url: trecho.url,
      }));
      const routeRequest = {
        protocol: 'WLF-MODEL/1.0',
        requestId: 'assistant-' + String(agora()),
        messages: [{ role: 'user', content: [pergunta, ...validacaoTrechos.trechos.map((trecho) => trecho.trecho)].join('\n\n') }],
        parameters: { maxOutputTokens: 800, temperature: 0.2, responseFormat: 'text' },
      };
      const decision = await modelRouter.route(routeRequest, { requiredCapabilities: ['text-generation'] });
      if (decision.status !== 'completed') {
        return json(503, {
          erro: 'provedor_ia_nao_autorizado',
          mensagem: decision.fallback.message,
          fallback: decision.fallback.kind,
          fontes: fontesGuiadas,
        }, cors);
      }
      return json(200, {
        respostaGerada: true,
        provedor: decision.providerId,
        modelo: decision.modelId,
        resposta: decision.response.content,
        fontes: fontesGuiadas,
        geradoEm: new Date(agora()).toISOString(),
        aviso: 'Rascunho assistido por IA com base apenas nos trechos públicos enviados. Revise as fontes e a legislação vigente antes de usar. Não substitui consultoria fiscal.',
      }, cors);
    }

    // Consentimento da pesquisa verificável no servidor: campo explícito
    // consentimento === true. Isto NÃO é prova
    // criptográfica de que a pessoa marcou a caixa (um cliente fora do
    // navegador pode enviar o campo); é a exigência de declaração explícita
    // por uso, sem persistir nada, combinada a origem, PII e rate limit.
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).sort().join(',') !== 'consentimento,consulta'
      || body.consentimento !== true) {
      return json(400, {
        erro: 'autorizacao_ou_contrato_invalido',
        mensagem: 'A pesquisa externa exige autorização explícita para esta consulta. Marque a autorização e tente novamente.',
      }, cors);
    }

    const consulta = sanitizarConsulta(body.consulta);
    if (!consulta) return json(400, { erro: 'consulta_invalida', detalhe: 'Use uma pergunta com até 400 caracteres.' }, cors);
    if (contemDadoPessoal(consulta)) {
      return json(400, {
        erro: 'consulta_com_dado_pessoal',
        mensagem: 'Remova CPF, CNPJ, e-mail, telefone, chave ou identificador antes de pesquisar.',
      }, cors);
    }

    const rate = await limitar({ request, env, agora, cryptoImpl, limitadorLocal });
    if (rate.unavailable) {
      return json(503, {
        erro: 'limitador_indisponivel',
        mensagem: 'A pesquisa externa está temporariamente indisponível por segurança.',
      }, cors);
    }
    if (!rate.allowed) {
      return json(429, { erro: 'limite_pesquisa_excedido', mensagem: 'Aguarde antes de fazer outra pesquisa.' },
        { ...cors, 'retry-after': String(rate.retryAfter ?? 60) });
    }
    // Teto diário da pesquisa: protege o índice externo gratuito de abuso
    // contínuo (bloqueio do IP do Worker) sem afetar o uso legítimo.
    const rateDiarioPesquisa = await limitar({
      request, env, agora, cryptoImpl, limitadorLocal,
      route: 'pesquisa-dia', porCliente: 40, global: 600, windowMs: 86400000,
    });
    if (rateDiarioPesquisa.unavailable) {
      return json(503, {
        erro: 'limitador_diario_indisponivel',
        mensagem: 'A pesquisa externa está temporariamente indisponível por segurança.',
      }, cors);
    }
    if (!rateDiarioPesquisa.allowed) {
      return json(429, { erro: 'limite_pesquisa_diario_excedido', mensagem: 'O limite diário de pesquisas externas foi atingido. Tente novamente no próximo dia.' },
        { ...cors, 'retry-after': String(rateDiarioPesquisa.retryAfter ?? 86400) });
    }

    let fontes;
    try { fontes = await pesquisarImpl(consulta, fetchImpl); }
    catch { return json(502, { erro: 'pesquisa_externa_indisponivel' }, cors); }

    const resultados = [];
    const vistos = new Set();
    for (const item of (Array.isArray(fontes) ? fontes : []).slice(0, 8)) {
      const validada = classificarUrl(item?.fonteUrl);
      if (!validada || validada.url !== item.fonteUrl || vistos.has(validada.url)) continue;
      const titulo = String(item.titulo ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
      const resumo = String(item.texto ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1100);
      const nome = String(item.fonteNome ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!titulo || !nome || !resumo) continue;
      vistos.add(validada.url);
      resultados.push({
        id: 'fonte-' + (resultados.length + 1),
        titulo,
        resumo,
        nome,
        url: validada.url,
        categoria: validada.oficial ? 'oficial' : 'complementar',
        recuperacao: item.fonteContexto === 'conteúdo textual da página recuperado'
          ? 'Texto da página consultado'
          : 'Título e resumo do índice de pesquisa',
      });
      if (resultados.length >= 4) break;
    }

    return json(200, {
      pesquisaExecutada: true,
      consultadoEm: new Date(agora()).toISOString(),
      total: resultados.length,
      resultados,
      mensagem: resultados.length
        ? 'Resultados de pesquisa pública. Confira a data de publicação, vigência e texto integral na fonte original antes de aplicar.'
        : 'Nenhuma fonte permitida foi localizada para esta consulta. Tente reformular o tema ou consulte os portais oficiais diretamente.',
    }, cors);
  };
}

export default criarHandler();
