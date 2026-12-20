/**
 * WLF — handler serverless de referência para o modo IA assistida.
 *
 * Publicado como Cloudflare Worker. O segredo `AI_API_KEY` é lido apenas no
 * ambiente do Worker; o navegador nunca recebe a chave.
 *
 * Compatível com ambientes que expõem Request/Response (Netlify Functions,
 * Vercel Edge, Cloudflare Workers, Node 22+). O adaptador do provedor deve
 * encaminhar a requisição para `criarHandler()`.
 */

import { classificarUrl, pesquisarFontesOficiais } from './search.mjs';

import {
  criarLimitador,
  contemDadoPessoal,
  extrairJson,
  montarPrompt,
  validarPayload,
  validarSaidaIA,
  LIMITE_CORPO,
  sanitizarPergunta,
} from './lib.mjs';

const SCHEMA_RESPOSTA_FISCAL = {
  type: 'json_schema',
  json_schema: {
    name: 'wlf_resposta_fiscal',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        resposta: { type: 'string' },
        fundamentacao: {
          type: 'array', maxItems: 4,
          items: { type: 'object', additionalProperties: false, properties: {
            titulo: { type: 'string' }, descricao: { type: 'string' },
            fontes: { type: 'array', items: { type: 'string' } },
          }, required: ['titulo', 'descricao', 'fontes'] },
        },
        aplicacaoPratica: {
          type: 'array', maxItems: 4,
          items: { type: 'object', additionalProperties: false, properties: {
            acao: { type: 'string' }, detalhe: { type: 'string' },
            fontes: { type: 'array', items: { type: 'string' } },
          }, required: ['acao', 'detalhe', 'fontes'] },
        },
        pontosAtencao: {
          type: 'array', maxItems: 4,
          items: { type: 'object', additionalProperties: false, properties: {
            nivel: { type: 'string', enum: ['alto', 'medio', 'baixo', 'informativo'] },
            descricao: { type: 'string' }, fontes: { type: 'array', items: { type: 'string' } },
          }, required: ['nivel', 'descricao', 'fontes'] },
        },
        informacoesPendentes: { type: 'array', maxItems: 5, items: { type: 'string' } },
        fontes: { type: 'array', items: { type: 'string' } },
        tipo: { type: 'string', enum: ['legislacao', 'regulamentacao', 'guia', 'glossario', 'analise_juridica', 'radar', 'caso', 'plano', 'central'] },
        certeza: { type: 'string', enum: ['alta', 'media', 'baixa'] },
        limitacoes: { type: 'array', maxItems: 5, items: { type: 'string' } },
        validacaoHumana: { type: 'boolean', enum: [true] },
      },
      required: ['resposta', 'fundamentacao', 'aplicacaoPratica', 'pontosAtencao', 'informacoesPendentes', 'fontes', 'tipo', 'certeza', 'limitacoes', 'validacaoHumana'],
    },
  },
};

function cabecalhosBase() {
  return {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  };
}

function responder(status, corpo, extras = {}) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cabecalhosBase(), ...extras },
  });
}

function origensPermitidas(env) {
  return String(env.ALLOWED_ORIGIN ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function verificarOrigem(origem, request, env) {
  // Fail-closed: POST/OPTIONS precisam trazer Origin permitida. CORS/Origin
  // reduz abuso de navegador, mas não substitui autenticação nem rate limit.
  if (!origem) return { ok: false, headers: {} };
  const permitidas = origensPermitidas(env);
  if (permitidas.includes(origem)) {
    return {
      ok: true,
      headers: { 'access-control-allow-origin': origem, vary: 'Origin' },
    };
  }
  if (permitidas.length === 0) {
    try {
      if (new URL(request.url).origin === origem) {
        return { ok: true, headers: { vary: 'Origin' } };
      }
    } catch {
      // URL inválida cai no bloqueio abaixo.
    }
  }
  return { ok: false, headers: {} };
}

function chaveDoCliente(request) {
  // Em Cloudflare, cf-connecting-ip é preenchido pela borda e deve prevalecer
  // sobre X-Forwarded-For, que pode conter valores enviados pelo próprio cliente.
  const ip = request.headers.get('cf-connecting-ip')
    || request.headers.get('x-real-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (ip || 'anon').slice(0, 80);
}

/**
 * Lê a resposta do endpoint NVIDIA em JSON tradicional ou Server-Sent Events.
 * O fluxo incremental mantém a conexão ativa durante o raciocínio; o conteúdo
 * completo só é validado e devolvido ao navegador ao final.
 */
async function lerRespostaProvedor(resposta) {
  const tipo = resposta.headers.get('content-type') ?? '';

  if (tipo.includes('application/json')) {
    const dados = await resposta.json();
    const escolha = dados?.choices?.[0];
    return {
      conteudo: escolha?.message?.content ?? '',
      finishReason: escolha?.finish_reason ?? null,
      usage: dados?.usage ?? null,
    };
  }

  if (!resposta.body) throw new Error('resposta_provedor_sem_corpo');

  const leitor = resposta.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let conteudo = '';
  let finishReason = null;
  let usage = null;
  let finalizado = false;

  function processarEvento(evento) {
    for (const linha of evento.split(/\r?\n/)) {
      if (!linha.startsWith('data:')) continue;
      const bruto = linha.slice(5).trim();
      if (bruto === '[DONE]') {
        finalizado = true;
        continue;
      }
      if (!bruto) continue;

      let dado;
      try {
        dado = JSON.parse(bruto);
      } catch {
        continue;
      }

      if (dado?.usage) usage = dado.usage;
      const escolha = dado?.choices?.[0];
      if (!escolha) continue;
      if (escolha.finish_reason) finishReason = escolha.finish_reason;

      const fragmento = escolha?.delta?.content
        ?? escolha?.message?.content
        ?? '';
      if (typeof fragmento === 'string') conteudo += fragmento;
    }
  }

  while (!finalizado) {
    const { value, done } = await leitor.read();
    if (value) buffer += decoder.decode(value, { stream: !done });
    if (done) {
      if (buffer.trim()) processarEvento(buffer);
      break;
    }

    const eventos = buffer.split(/\r?\n\r?\n/);
    buffer = eventos.pop() ?? '';
    for (const evento of eventos) {
      processarEvento(evento);
      if (finalizado) break;
    }
  }

  try { await leitor.cancel(); } catch { /* fluxo já encerrado */ }
  return { conteudo, finishReason, usage };
}

function diagnosticarEstruturaSaida(valor, conteudo) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) {
    return {
      jsonParseado: false,
      conteudoCaracteres: typeof conteudo === 'string' ? conteudo.length : 0,
      conteudoInicio: typeof conteudo === 'string' ? conteudo.slice(0, 240) : '',
    };
  }

  const primeiro = (lista) => Array.isArray(lista) && lista.length
    ? {
        chaves: Object.keys(lista[0] ?? {}),
        fontesTipo: Array.isArray(lista[0]?.fontes) ? 'array' : typeof lista[0]?.fontes,
        fontesPrimeiras: Array.isArray(lista[0]?.fontes) ? lista[0].fontes.slice(0, 3) : null,
      }
    : null;
  const resumoCampoTexto = (campo, limite) => ({
    tipo: typeof campo,
    caracteres: typeof campo === 'string' ? campo.trim().length : null,
    excedeLimite: typeof campo === 'string' ? campo.trim().length > limite : null,
    vazio: typeof campo === 'string' ? campo.trim().length === 0 : null,
    contemUrl: typeof campo === 'string' ? /https?:\/\/\S+/i.test(campo) : null,
    contemHtml: typeof campo === 'string' ? /<[^>]+>/.test(campo) : null,
  });
  const resumoAplicacoes = Array.isArray(valor.aplicacaoPratica)
    ? valor.aplicacaoPratica.slice(0, 4).map((item, indice) => ({
        item: indice + 1,
        chaves: item && typeof item === 'object' ? Object.keys(item).slice(0, 10) : [],
        acao: resumoCampoTexto(item?.acao ?? item?.titulo, 180),
        detalhe: resumoCampoTexto(item?.detalhe ?? item?.descricao, 800),
      }))
    : null;

  return {
    jsonParseado: true,
    chavesRecebidas: Object.keys(valor).slice(0, 30),
    resposta: {
      tipo: typeof valor.resposta,
      caracteres: typeof valor.resposta === 'string' ? valor.resposta.length : null,
    },
    fundamentacao: {
      tipo: Array.isArray(valor.fundamentacao) ? 'array' : typeof valor.fundamentacao,
      quantidade: Array.isArray(valor.fundamentacao) ? valor.fundamentacao.length : null,
      primeiroItem: primeiro(valor.fundamentacao),
    },
    aplicacaoPratica: {
      tipo: Array.isArray(valor.aplicacaoPratica) ? 'array' : typeof valor.aplicacaoPratica,
      quantidade: Array.isArray(valor.aplicacaoPratica) ? valor.aplicacaoPratica.length : null,
      primeiroItem: primeiro(valor.aplicacaoPratica),
      itens: resumoAplicacoes,
    },
    pontosAtencao: {
      tipo: Array.isArray(valor.pontosAtencao) ? 'array' : typeof valor.pontosAtencao,
      quantidade: Array.isArray(valor.pontosAtencao) ? valor.pontosAtencao.length : null,
      primeiroItem: primeiro(valor.pontosAtencao),
    },
    informacoesPendentes: {
      tipo: Array.isArray(valor.informacoesPendentes) ? 'array' : typeof valor.informacoesPendentes,
      quantidade: Array.isArray(valor.informacoesPendentes) ? valor.informacoesPendentes.length : null,
    },
    fontes: {
      tipo: Array.isArray(valor.fontes) ? 'array' : typeof valor.fontes,
      quantidade: Array.isArray(valor.fontes) ? valor.fontes.length : null,
      primeiras: Array.isArray(valor.fontes) ? valor.fontes.slice(0, 8) : null,
    },
    tipoValor: valor.tipo,
    certezaValor: valor.certeza,
    limitacoes: {
      tipo: Array.isArray(valor.limitacoes) ? 'array' : typeof valor.limitacoes,
      quantidade: Array.isArray(valor.limitacoes) ? valor.limitacoes.length : null,
    },
    validacaoHumana: valor.validacaoHumana,
  };
}


/**
 * @param {string} texto
 * @param {Crypto} cryptoImpl
 */
async function sha256Hex(texto, cryptoImpl = globalThis.crypto) {
  if (!cryptoImpl?.subtle?.digest) throw new Error('webcrypto_unavailable');
  const bytes = new TextEncoder().encode(texto);
  const digest = await cryptoImpl.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {any} namespace
 * @param {string} nome
 * @param {{route: string; now: number; windowMs: number; limit: number}} dados
 */
async function consumirNoDurableObject(namespace, nome, dados) {
  const id = namespace.idFromName(nome);
  const stub = namespace.get(id);
  const resultado = await stub.consume(dados);
  if (!resultado || typeof resultado.allowed !== 'boolean') {
    throw new Error('durable_rate_limiter_invalid_response');
  }
  return resultado;
}
/**
 * @param {{
 *   env: Record<string, any>,
 *   request: Request,
 *   rota: 'pesquisa' | 'generativa',
 *   agora: number,
 *   limiteLocal: { permitir: (chave: string) => boolean },
 *   limitePorCliente: number,
 *   limiteGlobal: number,
 *   cryptoImpl: Crypto
 * }} parametros
 */
function classificarFalhaRateLimit(erro) {
  const mensagem = String(erro?.message ?? erro ?? '').toLowerCase();
  const nome = String(erro?.name ?? '').toLowerCase();
  if (mensagem.includes('webcrypto_unavailable')) return 'crypto_indisponivel';
  if (mensagem.includes('invalid_response')) return 'resposta_durable_invalida';
  if (mensagem.includes('sqlite') || mensagem.includes('sql') || mensagem.includes('storage')) {
    return 'armazenamento_sqlite_indisponivel';
  }
  if (mensagem.includes('consume') || mensagem.includes('rpc') || nome.includes('rpc')) {
    return 'metodo_rpc_indisponivel';
  }
  if (mensagem.includes('durable object') || mensagem.includes('class') || mensagem.includes('namespace')) {
    return 'classe_durable_indisponivel';
  }
  return 'rpc_durable_indisponivel';
}

async function verificarLimiteRota({
  env, request, rota, agora, limiteLocal, limitePorCliente, limiteGlobal, cryptoImpl,
  ignorarCotaDiaria = false,
}) {
  const namespace = env.WLF_RATE_LIMITER;
  const obrigatorio = String(env.REQUIRE_DURABLE_RATE_LIMITER ?? 'false').toLowerCase() === 'true';

  if (!namespace || typeof namespace.idFromName !== 'function' || typeof namespace.get !== 'function') {
    if (obrigatorio) return { permitido: false, indisponivel: true, motivo: 'binding_duravel_ausente' };
    return {
      permitido: limiteLocal.permitir(chaveDoCliente(request)),
      retryAfter: 60,
      indisponivel: false,
      duravel: false,
    };
  }

  try {
    const chaveCliente = await sha256Hex(chaveDoCliente(request), cryptoImpl);
    const janela = 60000;
    const cliente = await consumirNoDurableObject(
      namespace,
      'v1:' + rota + ':cliente:' + chaveCliente,
      { route: rota, now: agora, windowMs: janela, limit: limitePorCliente },
    );
    if (!cliente.allowed) {
      return { permitido: false, retryAfter: cliente.retryAfter ?? 60, indisponivel: false, duravel: true };
    }

    const global = await consumirNoDurableObject(
      namespace,
      'v1:' + rota + ':global',
      { route: rota, now: agora, windowMs: janela, limit: limiteGlobal },
    );
    if (!global.allowed) {
      return { permitido: false, retryAfter: global.retryAfter ?? 60, indisponivel: false, duravel: true };
    }

    // Cota diária global conservadora para proteger a franquia gratuita de
    // Workers AI. Só a rota generativa consome esta janela; pesquisa pública
    // continua com seu próprio limite por minuto.
    if (rota === 'generativa' && !ignorarCotaDiaria) {
      const limiteDiario = Math.max(1, Math.min(
        100000,
        Math.floor(Number(env.AI_DAILY_GLOBAL_LIMIT ?? 20) || 20),
      ));
      const diario = await consumirNoDurableObject(
        namespace,
        'v1:generativa:daily:global',
        { route: rota, now: agora, windowMs: 86400000, limit: limiteDiario },
      );
      if (!diario.allowed) {
        return {
          permitido: false,
          retryAfter: diario.retryAfter ?? 86400,
          indisponivel: false,
          duravel: true,
          diario: true,
        };
      }
    }

    return { permitido: true, retryAfter: 60, indisponivel: false, duravel: true };
  } catch (erro) {
    // Apenas uma categoria técnica controlada é devolvida; nunca inclui URL,
    // IP, pergunta, payload, stack trace ou texto do erro do runtime.
    return { permitido: false, indisponivel: true, motivo: classificarFalhaRateLimit(erro) };
  }
}

/**
 * Cria o handler com dependências injetáveis para teste.
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   env?: Record<string, any>,
 *   agora?: () => number,
 *   limitador?: { permitir: (chave: string) => boolean },
 *   limitadorPesquisa?: { permitir: (chave: string) => boolean },
 *   pesquisarImpl?: (consulta: string, fetchImpl: typeof fetch) => Promise<unknown[]>,
 *   timeoutMs?: number,
 *   cryptoImpl?: Crypto,
 * }} [deps]
 * @returns {(request: Request) => Promise<Response>}
 */
export function criarHandler({
  fetchImpl = globalThis.fetch,
  env = typeof process !== 'undefined' ? process.env : {},
  agora = Date.now,
  limitador,
  limitadorPesquisa,
  cryptoImpl = globalThis.crypto,
  pesquisarImpl = pesquisarFontesOficiais,
  timeoutMs,
} = {}) {
  const limite = limitador ?? criarLimitador({ agora });
  const limitePesquisa = limitadorPesquisa ?? criarLimitador({
    limitePorChave: 4,
    limiteGlobal: 30,
    janelaMs: 60000,
    agora,
  });

  return async function handler(request) {
    const pathname = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    const rotaPesquisa = pathname === '/pesquisar';
    const rotaSmoke = pathname === '/__ai_smoke';
    const origem = request.headers.get('origin') ?? '';
    const cors = verificarOrigem(origem, request, env);
    if (!cors.ok) return responder(403, { erro: 'origem_nao_permitida' });

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...cors.headers,
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '600',
        },
      });
    }

    if (request.method !== 'POST') {
      return responder(405, { erro: 'metodo_nao_permitido' }, { ...cors.headers, allow: 'POST, OPTIONS' });
    }

    // Rota privada de smoke: só responde enquanto o segredo aleatório estiver
    // instalado pelo workflow; não habilita a geração pública.
    if (rotaSmoke) {
      const segredo = String(env.AI_SMOKE_TOKEN ?? '');
      if (!segredo || request.headers.get('x-wlf-smoke-token') !== segredo) {
        return responder(404, { erro: 'nao_encontrado' }, cors.headers);
      }
    }

    // Endpoint separado para pesquisa pública: não chama IA generativa.
    if (rotaPesquisa) {
      if (String(env.WEB_SEARCH_ENABLED ?? 'false').toLowerCase() !== 'true') {
        return responder(503, { erro: 'pesquisa_externa_desativada' }, cors.headers);
      }

      const tamanhoDeclarado = Number(request.headers.get('content-length') ?? '0');
      if (Number.isFinite(tamanhoDeclarado) && tamanhoDeclarado > 2048) {
        return responder(413, { erro: 'consulta_muito_grande' }, cors.headers);
      }

      let textoBusca;
      try {
        textoBusca = await request.text();
      } catch {
        return responder(400, { erro: 'corpo_ilegivel' }, cors.headers);
      }
      if (new TextEncoder().encode(textoBusca).byteLength > 2048) {
        return responder(413, { erro: 'consulta_muito_grande' }, cors.headers);
      }

      let corpoBusca;
      try {
        corpoBusca = JSON.parse(textoBusca);
      } catch {
        return responder(400, { erro: 'json_invalido' }, cors.headers);
      }
      if (!corpoBusca || typeof corpoBusca !== 'object' || Array.isArray(corpoBusca)
        || Object.keys(corpoBusca).length !== 1 || !Object.hasOwn(corpoBusca, 'consulta')) {
        return responder(400, { erro: 'consulta_invalida' }, cors.headers);
      }

      const consulta = sanitizarPergunta(corpoBusca.consulta);
      if (!consulta || consulta.length > 400) {
        return responder(400, { erro: 'consulta_invalida', detalhe: 'Use uma pergunta com até 400 caracteres.' }, cors.headers);
      }
      if (contemDadoPessoal(consulta)) {
        return responder(400, {
          erro: 'consulta_com_dado_pessoal',
          mensagem: 'Remova CPF, CNPJ, e-mail, telefone, chave ou identificador antes de pesquisar.',
        }, cors.headers);
      }
        const controleLimite = await verificarLimiteRota({
        env, request, rota: 'pesquisa', agora: agora(),
        limiteLocal: limitePesquisa, limitePorCliente: 4, limiteGlobal: 30, cryptoImpl,
      });
      if (controleLimite.indisponivel) {
        return responder(503, {
          erro: 'limitador_indisponivel',
          detalhe: controleLimite.motivo ?? 'falha_duravel',
          mensagem: 'A pesquisa externa está temporariamente indisponível por segurança.',
        }, cors.headers);
      }
      if (!controleLimite.permitido) {
        return responder(429, {
          erro: 'limite_pesquisa_excedido',
          mensagem: 'Aguarde antes de fazer outra pesquisa.',
        }, { ...cors.headers, 'retry-after': String(controleLimite.retryAfter ?? 60) });
      }

      let fontes;
      try {
        fontes = await pesquisarImpl(consulta, fetchImpl);
      } catch {
        return responder(502, { erro: 'pesquisa_externa_indisponivel' }, cors.headers);
      }

      const resultados = [];
      const urlsVistas = new Set();
      for (const item of (Array.isArray(fontes) ? fontes : []).slice(0, 8)) {
        const classificacao = classificarUrl(item?.fonteUrl);
        if (!classificacao || classificacao.url !== item.fonteUrl || urlsVistas.has(classificacao.url)) continue;
        const titulo = String(item.titulo ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
        const resumo = String(item.texto ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 1100);
        const nome = String(item.fonteNome ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
        if (!titulo || !nome || !resumo) continue;
        urlsVistas.add(classificacao.url);
        resultados.push({
          id: 'fonte-' + (resultados.length + 1),
          titulo,
          resumo,
          nome,
          url: classificacao.url,
          categoria: classificacao.oficial ? 'oficial' : 'complementar',
          recuperacao: item.fonteContexto === 'conteúdo textual da página recuperado'
            ? 'Texto da página consultado'
            : 'Título e resumo do índice de pesquisa',
        });
        if (resultados.length >= 4) break;
      }

      return responder(200, {
        pesquisaExecutada: true,
        consultadoEm: new Date(agora()).toISOString(),
        total: resultados.length,
        resultados,
        mensagem: resultados.length
          ? 'Resultados de pesquisa pública. Confira a data de publicação, vigência e texto integral na fonte original antes de aplicar.'
          : 'Nenhuma fonte permitida foi localizada para esta consulta. Tente reformular o tema ou consulte os portais oficiais diretamente.',
      }, cors.headers);
    }

    // Kill switch server-side fail-closed da rota generativa POST /:
    // sem AI_PUBLIC_ENABLED=true explícito, não lê corpo, não pesquisa nem chama o modelo.
    // A rota independente POST /pesquisar é controlada por WEB_SEARCH_ENABLED.
    if (!rotaSmoke && String(env.AI_PUBLIC_ENABLED ?? 'false').toLowerCase() !== 'true') {
      return responder(503, {
        erro: 'ia_temporariamente_desativada',
        mensagem: 'A análise externa assistida está temporariamente suspensa. A consulta local à base WLF continua disponível.',
      }, cors.headers);
    }

    const tamanhoDeclarado = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(tamanhoDeclarado) && tamanhoDeclarado > LIMITE_CORPO) {
      return responder(413, { erro: 'corpo_muito_grande' }, cors.headers);
    }

    let texto;
    try {
      texto = await request.text();
    } catch {
      return responder(400, { erro: 'corpo_ilegivel' }, cors.headers);
    }
    if (texto.length > LIMITE_CORPO) {
      return responder(413, { erro: 'corpo_muito_grande' }, cors.headers);
    }

    let body;
    try {
      body = JSON.parse(texto);
    } catch {
      return responder(400, { erro: 'json_invalido' }, cors.headers);
    }

    // O contrato público controlado aceita somente pergunta e trechos públicos.
    // Histórico, documentos e qualquer campo extra são rejeitados no servidor,
    // mesmo que um cliente modificado tente enviá-los.
    const camposPermitidos = new Set(['pergunta', 'trechos', 'locale', 'schemaVersao']);
    if (!body || typeof body !== 'object' || Array.isArray(body)
      || Object.keys(body).some((campo) => !camposPermitidos.has(campo))) {
      return responder(400, { erro: 'campos_nao_permitidos' }, cors.headers);
    }

    const validacao = validarPayload(body);
    if (!validacao.ok) {
      return responder(400, { erro: 'payload_invalido', detalhe: validacao.erro }, cors.headers);
    }

    const controleLimite = await verificarLimiteRota({
      env, request, rota: 'generativa', agora: agora(),
      limiteLocal: limite, limitePorCliente: 8, limiteGlobal: 40, cryptoImpl,
      ignorarCotaDiaria: rotaSmoke,
    });
    if (controleLimite.indisponivel) {
      return responder(503, {
        erro: 'limitador_indisponivel',
        detalhe: controleLimite.motivo ?? 'falha_duravel',
        mensagem: 'A análise assistida está temporariamente indisponível por segurança.',
      }, cors.headers);
    }
    if (!controleLimite.permitido) {
      return responder(429, {
        erro: controleLimite.diario ? 'limite_diario_excedido' : 'limite_excedido',
        mensagem: controleLimite.diario
          ? 'A cota diária de geração da IA foi atingida. Tente novamente após a renovação diária.'
          : 'Aguarde antes de fazer outra consulta.',
      }, {
        ...cors.headers, 'retry-after': String(controleLimite.retryAfter ?? 60),
      });
    }

    const provedor = String(env.AI_PROVIDER ?? '');
    const modelo = String(env.AI_MODEL ?? '');
    if (provedor !== 'cloudflare' && provedor !== 'nvidia') {
      return responder(503, { erro: 'provedor_nao_configurado' }, cors.headers);
    }
    if (provedor === 'cloudflare' && (!env.AI || typeof env.AI.run !== 'function')) {
      return responder(503, { erro: 'provedor_nao_configurado' }, cors.headers);
    }
    if (provedor === 'nvidia') {
      if (String(env.AI_NVIDIA_PRODUCTION_SUBSCRIPTION_CONFIRMED ?? '').toLowerCase() !== 'true') {
        return responder(503, {
          erro: 'provedor_nao_autorizado_para_producao',
          mensagem: 'O uso do endpoint de avaliação NVIDIA não está autorizado para atendimento público.',
        }, cors.headers);
      }
      const apiKey = String(env.AI_API_KEY ?? '');
        const baseUrl = String(env.AI_BASE_URL ?? '').replace(/\/+$/, '');
        if (!apiKey || !baseUrl || !/^https:\/\//.test(baseUrl)) {
        return responder(503, { erro: 'nao_configurado' }, cors.headers);
      }
      if (!/^https:\/\//.test(baseUrl)) {
        return responder(503, { erro: 'configuracao_invalida' }, cors.headers);
      }
    }
    if (!modelo) return responder(503, { erro: 'modelo_nao_configurado' }, cors.headers);

    // A rota generativa usa somente as fontes locais enviadas no próprio pedido.
    // Pesquisa pública exige ação e consentimento em POST /pesquisar; jamais
    // reutiliza histórico, dados de documentos ou contexto de conversas para busca.
    const fontesExternas = [];
    const payloadComPesquisa = validacao.payload;
    if (payloadComPesquisa.trechos.length === 0) {
      return responder(503, {
        erro: 'fontes_locais_insuficientes',
        detalhe: 'A consulta generativa exige referências da base WLF; use a pesquisa pública separada para localizar fontes.',
      }, cors.headers);
    }
    const { system, user } = montarPrompt(payloadComPesquisa);
    const maxTokens = Math.min(
      2400,
      Math.max(800, Number(env.AI_MAX_TOKENS ?? 1800) || 1800),
    );
    const inicio = agora();
    let dados;
    let temporizador;

    try {
      if (provedor === 'cloudflare') {
        // Llama 3.3 70B está na lista oficial de modelos compatíveis com
        // JSON Mode. Ainda assim, toda saída passa pela validação estrita WLF.
        const resultado = await env.AI.run(modelo, {
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          temperature: 0.2,
          top_p: 0.9,
          max_tokens: maxTokens,
          response_format: {
            type: 'json_schema',
            json_schema: SCHEMA_RESPOSTA_FISCAL.json_schema.schema,
          },
          stream: false,
        });

        const conteudoBruto = typeof resultado === 'string'
          ? resultado
          : resultado?.response ?? resultado?.choices?.[0]?.message?.content ?? null;
        const conteudo = typeof conteudoBruto === 'string'
          ? conteudoBruto
          : conteudoBruto && typeof conteudoBruto === 'object'
            ? JSON.stringify(conteudoBruto)
            : '';

        if (!conteudo) {
          return responder(502, { erro: 'resposta_provedor_invalida' }, cors.headers);
        }

        const uso = resultado?.usage ?? null;
        dados = {
          conteudo,
          finishReason: resultado?.finish_reason ?? resultado?.finishReason ?? null,
          usage: uso ? {
            prompt_tokens: uso.prompt_tokens ?? uso.input_tokens ?? null,
            completion_tokens: uso.completion_tokens ?? uso.output_tokens ?? null,
          } : null,
        };
      } else {
        const apiKey = String(env.AI_API_KEY ?? '');
        const baseUrl = String(env.AI_BASE_URL ?? '').replace(/\/+$/, '');
        if (!apiKey || !baseUrl || !/^https:\/\//.test(baseUrl)) {
          return responder(503, { erro: 'nao_configurado' }, cors.headers);
        }

        const limiteTempo = Math.max(1000, Number(timeoutMs ?? env.AI_TIMEOUT_MS ?? 120000) || 120000);
        const controlador = new AbortController();
        temporizador = setTimeout(() => controlador.abort(), limiteTempo);
        const resposta = await fetchImpl(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            accept: 'text/event-stream',
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelo,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            temperature: 0.2,
            top_p: 0.9,
            max_tokens: maxTokens,
            stream: true,
            stream_options: { include_usage: true },
            reasoning_effort: 'none',
            response_format: SCHEMA_RESPOSTA_FISCAL,
            skip_special_tokens: false,
          }),
          signal: controlador.signal,
        });

        if (!resposta.ok) {
          return responder(502, { erro: 'falha_provedor', status: resposta.status }, cors.headers);
        }

        try {
          dados = await lerRespostaProvedor(resposta);
        } catch {
          return responder(502, { erro: 'resposta_provedor_invalida' }, cors.headers);
        }
      }

      const conteudo = dados.conteudo;
      if (dados.finishReason === 'length' || dados.finishReason === 'max_tokens') {
        return responder(502, {
          erro: 'resposta_truncada',
          detalhe: 'O provedor atingiu o limite de tokens antes de finalizar a resposta.',
          finishReason: dados.finishReason,
          tokensEntrada: dados.usage?.prompt_tokens ?? null,
          tokensSaida: dados.usage?.completion_tokens ?? null,
          maxTokens,
        }, cors.headers);
      }
      const parseado = extrairJson(conteudo);
      let motivoValidacao = null;
      const saida = validarSaidaIA(parseado, payloadComPesquisa, (motivo) => {
        motivoValidacao ??= motivo;
      });
      if (!saida) {
        return responder(422, {
          erro: 'saida_invalida',
          motivoValidacao,
          diagnostico: diagnosticarEstruturaSaida(parseado, conteudo),
        }, cors.headers);
      }

      return responder(
        200,
        {
          resposta: saida,
          fontesExternas: fontesExternas.filter((fonte) => saida.fontes.includes(fonte.id)).map(({ id, titulo, fonteNome, fonteUrl, data, fonteContexto }) => ({ id, titulo, nome: fonteNome, url: fonteUrl, data, fonteContexto })),
          fontesExternasEncontradas: fontesExternas.map(({ id, titulo, fonteNome, fonteUrl, data, fonteContexto }) => ({ id, titulo, nome: fonteNome, url: fonteUrl, data, fonteContexto })),
          pesquisaExterna: fontesExternas.length > 0,
          documentoRecebido: payloadComPesquisa.documento ? {
            tipo: 'NFE_XML',
            modelo: '55',
            quantidadeItens: payloadComPesquisa.documento.quantidadeItens,
            gruposTributariosEnviados: payloadComPesquisa.documento.gruposTributarios.length,
            gruposTributariosOmitidos: payloadComPesquisa.documento.gruposTributariosOmitidos,
          } : null,
          modelo,
          uso: {
            tokensEntrada: dados?.usage?.prompt_tokens ?? null,
            tokensSaida: dados?.usage?.completion_tokens ?? null,
          },
          duracaoMs: Math.max(0, agora() - inicio),
        },
        cors.headers,
      );
    } catch (erro) {
      const abortado = erro && erro.name === 'AbortError';
      // Diagnóstico estritamente técnico apenas na rota privada de smoke.
      // Nunca devolve mensagem, stack, URL, payload, pergunta ou segredo.
      const nomeSeguro = typeof erro?.name === 'string' && /^[A-Za-z0-9_]{1,40}$/.test(erro.name)
        ? erro.name
        : 'Error';
      const codigoSeguro = Number.isSafeInteger(erro?.code)
        ? erro.code
        : typeof erro?.code === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(erro.code)
          ? erro.code
          : null;
      const statusSeguro = Number.isInteger(erro?.status) && erro.status >= 400 && erro.status <= 599
        ? erro.status
        : null;
      const mensagemTecnica = typeof erro?.message === 'string' ? erro.message.toLowerCase() : '';
      const categoriaSegura = /neuron|quota|daily allocation|free allocation/.test(mensagemTecnica)
        ? 'quota'
        : /capacity|busy|overload/.test(mensagemTecnica)
          ? 'capacity'
          : /timeout|timed out|deadline/.test(mensagemTecnica)
            ? 'timeout'
            : /model.*(not found|unknown|deprecated)|no such model/.test(mensagemTecnica)
              ? 'model'
              : /network|connection|fetch/.test(mensagemTecnica)
                ? 'network'
                : 'provider';
      const timeoutDetectado = abortado || categoriaSegura === 'timeout';
      const statusResposta = timeoutDetectado ? 504
        : categoriaSegura === 'quota' ? 429
          : categoriaSegura === 'capacity' ? 503
            : [429, 503, 504].includes(statusSeguro) ? statusSeguro
              : 502;
      const erroPublico = timeoutDetectado ? 'tempo_excedido'
        : categoriaSegura === 'quota' ? 'limite_diario_excedido'
          : categoriaSegura === 'capacity' ? 'ia_temporariamente_desativada'
            : categoriaSegura === 'model' ? 'provedor_nao_configurado'
              : statusResposta === 429 ? 'limite_excedido'
                : statusResposta === 503 ? 'ia_temporariamente_desativada'
                  : 'falha_rede';
      return responder(
        statusResposta,
        {
          erro: erroPublico,
          ...(rotaSmoke ? { diagnostico: { tipo: nomeSeguro, codigo: codigoSeguro, status: statusSeguro, categoria: categoriaSegura } } : {}),
        },
        cors.headers,
      );
    } finally {
      clearTimeout(temporizador);
    }
  };
}

export default criarHandler();