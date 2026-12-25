/**
 * WLF Assistente Fiscal — pesquisa pública consentida e resposta assistida por IA.
 * A IA recebe somente a pergunta atual e até quatro trechos públicos WLF selecionados.
 */
import { classificarUrl, pesquisarFontesOficiais } from './search.mjs';
import { gerarRespostaAssistida } from './generation.mjs';

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  });
}

// Flags de governança: somente o texto exato "true" (sem espaços/caixa) liga
// um recurso. Ausência ou qualquer outro valor mantém a rota desligada.
function flagLigada(valor) {
  return valor === 'true';
}

function originHeaders(request, env) {
  const origin = request.headers.get('origin') ?? '';
  const allowed = String(env.ALLOWED_ORIGIN ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return { 'access-control-allow-origin': origin, vary: 'Origin' };
}

async function lerCorpoLimitado(request, limiteBytes) {
  if (!request.body) return { ok: true, texto: '' };
  const reader = request.body.getReader();
  const partes = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limiteBytes) {
        await reader.cancel();
        return { ok: false, grande: true };
      }
      partes.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const parte of partes) {
      bytes.set(parte, offset);
      offset += parte.byteLength;
    }
    return { ok: true, texto: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    try { await reader.cancel(); } catch {}
    return { ok: false, grande: false };
  }
}

function sanitizarConsulta(value) {
  if (typeof value !== 'string') return null;
  const valueClean = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return valueClean.length >= 3 && valueClean.length <= 400 ? valueClean : null;
}

function contemDadoPessoal(value) {
  // Só padrões reconhecíveis de identificador. Somar todos os dígitos do
  // texto rejeitava trechos públicos legítimos (LC 214/2025, EC 132/2023,
  // datas e artigos somam 11+ dígitos sem serem dado pessoal).
  return /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(value)
    || /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(value)
    || /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/.test(value)
    || /\b\d{5}-\d{3}\b/.test(value)
    || /\b\d{11}\b/.test(value)
    || /\b\d{14}\b/.test(value)
    || /\b\d{44}\b/.test(value);
}

function limparTextoPublico(value, limite) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limite);
}

function validarTrechosPublicos(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 4) {
    return { ok: false, mensagem: 'Selecione de 1 a 4 trechos públicos da base WLF.' };
  }
  const trechos = [];
  const vistos = new Set();
  let total = 0;
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)
      || Object.keys(item).sort().join(',') !== 'data,id,orgao,titulo,trecho,url') {
      return { ok: false, mensagem: 'Cada trecho deve conter somente origem, data, título, URL e texto público.' };
    }
    const id = limparTextoPublico(item.id, 100);
    const titulo = limparTextoPublico(item.titulo, 180);
    const orgao = limparTextoPublico(item.orgao, 120);
    const data = limparTextoPublico(item.data, 24);
    const trecho = limparTextoPublico(item.trecho, 1400);
    let url = '';
    try {
      const parsed = new URL(String(item.url ?? ''));
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || (parsed.port && parsed.port !== '443')) throw new Error('protocol');
      const host = parsed.hostname.toLowerCase();
      const wlf = host === 'wlfsolucoesfiscais.online' || host === 'www.wlfsolucoesfiscais.online';
      const externa = classificarUrl(parsed.href);
      if (!wlf && (!externa || externa.url !== parsed.href)) throw new Error('domain');
      url = parsed.href;
    } catch {
      return { ok: false, mensagem: 'Cada trecho precisa apontar para uma página pública WLF ou fonte permitida.' };
    }
    if (!id || !titulo || !orgao || !trecho || trecho.length < 25
      || (!/^\d{4}-\d{2}-\d{2}$/.test(data) && data !== 'Data não informada')) {
      return { ok: false, mensagem: 'Um dos trechos está incompleto ou contém data inválida.' };
    }
    if (contemDadoPessoal(id + ' ' + titulo + ' ' + orgao + ' ' + trecho)) {
      return { ok: false, mensagem: 'Um trecho contém identificador pessoal reconhecível e não pode ser enviado à IA.' };
    }
    if (vistos.has(id)) return { ok: false, mensagem: 'Há trechos duplicados na seleção.' };
    vistos.add(id);
    total += titulo.length + orgao.length + data.length + trecho.length;
    trechos.push({ id, titulo, orgao, data, url, trecho });
  }
  if (total > 6200) return { ok: false, mensagem: 'A seleção excede o limite de conteúdo público permitido.' };
  return { ok: true, trechos };
}

// Limitador em memória SOMENTE para desenvolvimento/teste, quando
// REQUIRE_DURABLE_RATE_LIMITER="false" explícito. Respeita rota, janela e
// limites pedidos (antes ignorava janela/limites e misturava o total global
// das rotas). Em produção o Durable Object é obrigatório (ver limitar()).
function criarLimitadorLocal({ agora = Date.now } = {}) {
  const baldes = new Map();
  return ({ route, cliente, porCliente, global, windowMs }) => {
    const now = agora();
    const cutoff = now - windowMs;
    const chaveCliente = route + ':cliente:' + cliente;
    const chaveGlobal = route + ':global';
    const listaCliente = (baldes.get(chaveCliente) ?? []).filter((v) => v > cutoff);
    const listaGlobal = (baldes.get(chaveGlobal) ?? []).filter((v) => v > cutoff);
    if (listaCliente.length >= porCliente || listaGlobal.length >= global) {
      baldes.set(chaveCliente, listaCliente);
      baldes.set(chaveGlobal, listaGlobal);
      const maisAntiga = Math.min(listaCliente[0] ?? now, listaGlobal[0] ?? now);
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((maisAntiga + windowMs - now) / 1000)) };
    }
    listaCliente.push(now);
    listaGlobal.push(now);
    baldes.set(chaveCliente, listaCliente);
    baldes.set(chaveGlobal, listaGlobal);
    return { allowed: true };
  };
}

async function sha256(value, cryptoImpl) {
  if (!cryptoImpl?.subtle?.digest) throw new Error('webcrypto_unavailable');
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function ipCliente(request) {
  return (request.headers.get('cf-connecting-ip') || 'anon').slice(0, 80);
}

async function limitar({ request, env, agora, cryptoImpl, limitadorLocal, route = 'pesquisa', porCliente = 4, global = 30, windowMs = 60000 }) {
  const namespace = env.WLF_RATE_LIMITER;
  // Fail-closed por padrão: só o opt-out explícito "false" (dev/teste) usa o
  // limitador em memória. Se a variável sumir do painel/wrangler, a rota
  // responde indisponível em vez de operar sem limite durável.
  const required = String(env.REQUIRE_DURABLE_RATE_LIMITER ?? '').trim().toLowerCase() !== 'false';
  if (!namespace || typeof namespace.idFromName !== 'function' || typeof namespace.get !== 'function') {
    if (required) return { allowed: false, unavailable: true };
    return limitadorLocal({ route, cliente: ipCliente(request), porCliente, global, windowMs });
  }
  try {
    const key = await sha256(ipCliente(request), cryptoImpl);
    const consume = async (name, limit) => {
      const stub = namespace.get(namespace.idFromName(name));
      return stub.consume({ route, now: agora(), windowMs, limit });
    };
    const client = await consume('v1:' + route + ':cliente:' + key, porCliente);
    if (!client?.allowed) return { allowed: false, retryAfter: client?.retryAfter ?? 60 };
    const all = await consume('v1:' + route + ':global', global);
    if (!all?.allowed) return { allowed: false, retryAfter: all?.retryAfter ?? 60 };
    return { allowed: true };
  } catch {
    return { allowed: false, unavailable: true };
  }
}

export function criarHandler({
  fetchImpl = globalThis.fetch,
  env = {},
  agora = Date.now,
  pesquisarImpl = pesquisarFontesOficiais,
  cryptoImpl = globalThis.crypto,
  limitadorLocal = criarLimitadorLocal({ agora }),
} = {}) {
  return async function handler(request) {
    const pathname = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    if (pathname !== '/pesquisar' && pathname !== '/responder-ia') return json(404, { erro: 'nao_encontrado' });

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
      const temPrincipal = Boolean(env.AI && typeof env.AI.run === 'function');
      const groqHabilitado = flagLigada(env.GROQ_ENABLED);
      const temReserva = groqHabilitado && typeof env.GROQ_API_KEY === 'string' && env.GROQ_API_KEY.trim().length > 0;
      if (!temPrincipal && !temReserva) {
        return json(503, { erro: 'modelo_indisponivel', mensagem: 'A geração assistida está temporariamente indisponível.' }, cors);
      }
      const rateIa = await limitar({
        request, env, agora, cryptoImpl, limitadorLocal,
        route: 'assistente-ia', porCliente: 2, global: 12,
      });
      if (rateIa.unavailable) {
        return json(503, { erro: 'limitador_indisponivel', mensagem: 'A geração assistida está temporariamente indisponível por segurança.' }, cors);
      }
      if (!rateIa.allowed) {
        return json(429, { erro: 'limite_ia_excedido', mensagem: 'Limite temporário de geração atingido. Aguarde um minuto.' },
          { ...cors, 'retry-after': String(rateIa.retryAfter ?? 60) });
      }
      const rateDiario = await limitar({
        request, env, agora, cryptoImpl, limitadorLocal,
        route: 'assistente-ia-dia', porCliente: 5, global: 50, windowMs: 86400000,
      });
      if (rateDiario.unavailable) {
        return json(503, { erro: 'limitador_diario_indisponivel', mensagem: 'A geração assistida está temporariamente indisponível por segurança.' }, cors);
      }
      if (!rateDiario.allowed) {
        return json(429, { erro: 'limite_ia_diario_excedido', mensagem: 'O limite diário de geração assistida foi atingido. Tente novamente no próximo dia.' },
          { ...cors, 'retry-after': String(rateDiario.retryAfter ?? 86400) });
      }
      try {
        const resposta = await gerarRespostaAssistida({
          ai: env.AI,
          pergunta,
          trechos: validacaoTrechos.trechos,
          groqApiKey: env.GROQ_API_KEY,
          groqEnabled: groqHabilitado,
          fetchImpl,
        });
        return json(200, {
          respostaGerada: true,
          provedor: resposta.provedor,
          modelo: resposta.modelo,
          resposta: resposta.resposta,
          fontes: resposta.fontes,
          geradoEm: new Date(agora()).toISOString(),
          aviso: 'Rascunho assistido por IA com base apenas nos trechos públicos enviados. Revise as fontes e a legislação vigente antes de usar. Não substitui consultoria fiscal.',
        }, cors);
      } catch {
        // Última linha sem IA: nunca erro seco. Devolve os trechos públicos
        // já selecionados, com aviso e convite para falar com a WLF.
        const fontesGuiadas = validacaoTrechos.trechos.map((trecho, indice) => ({
          numero: indice + 1,
          titulo: trecho.titulo,
          orgao: trecho.orgao,
          data: trecho.data,
          url: trecho.url,
        }));
        const linhas = validacaoTrechos.trechos.map((trecho, indice) =>
          '[' + (indice + 1) + '] ' + trecho.titulo + ' (' + trecho.orgao + '): ' + trecho.trecho);
        return json(200, {
          respostaGerada: false,
          respostaGuiada: true,
          resposta: [
            'A geração assistida está temporariamente indisponível, mas estes são os trechos públicos da base WLF relacionados à sua pergunta:',
            '',
            ...linhas,
            '',
            'Confira o texto integral e a legislação vigente nas fontes antes de aplicar. Para analisar o seu caso concreto, fale com a WLF pelo WhatsApp.',
          ].join('\n'),
          fontes: fontesGuiadas,
          geradoEm: new Date(agora()).toISOString(),
          aviso: 'Resposta guiada sem IA, somente com trechos públicos da base WLF. Não substitui consultoria fiscal.',
          cta: { tipo: 'whatsapp', mensagem: 'Falar com a WLF pelo WhatsApp' },
        }, cors);
      }
    }

    // Consentimento da pesquisa verificável no servidor: campo explícito
    // consentimento === true, igual à rota de IA. Isto NÃO é prova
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
