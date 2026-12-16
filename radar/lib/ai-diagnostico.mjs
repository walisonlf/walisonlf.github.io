/**
 * Diagnóstico seguro da integração de IA do Radar Tributário.
 *
 * Faz chamadas mínimas ao provedor compatível com OpenAI e devolve apenas
 * metadados seguros: status HTTP, latência, tokens, presença de JSON e
 * prévias curtas sanitizadas. Nunca lê nem imprime a chave além do header
 * Authorization e redige qualquer ocorrência acidental dela nos textos.
 */
import { extrairJson } from './ai.mjs';

const LIMITE_PREVIA = 180;

export function sanitizarTexto(texto, segredo = '') {
  let limpo = String(texto ?? '');
  const chave = typeof segredo === 'string' ? segredo.trim() : '';
  if (chave) limpo = limpo.split(chave).join('[redigido]');
  return limpo;
}

export function truncarSeguro(texto, limite = LIMITE_PREVIA) {
  const limpo = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (limpo.length <= limite) return limpo;
  return `${limpo.slice(0, limite)}…`;
}

function extrairTextoMensagem(conteudo) {
  if (typeof conteudo === 'string') return conteudo;
  if (Array.isArray(conteudo)) {
    return conteudo
      .map((parte) => (typeof parte === 'string' ? parte : (parte?.text ?? parte?.content ?? '')))
      .filter((parte) => typeof parte === 'string')
      .join('\n');
  }
  return '';
}

function numeroTokens(valor) {
  const numero = Number(valor ?? 0);
  return Number.isFinite(numero) && numero > 0 ? Math.round(numero) : 0;
}

/** Analisa uma resposta de chat/completions sem expor conteúdo sensível. */
export function analisarRespostaChat(dados) {
  const escolha = dados?.choices?.[0];
  const mensagem = escolha?.message ?? {};
  const conteudo = extrairTextoMensagem(mensagem.content);
  const raciocinio = extrairTextoMensagem(mensagem.reasoning_content ?? mensagem.reasoning);
  const jsonConteudo = extrairJson(conteudo);
  const jsonRaciocinio = jsonConteudo ? null : extrairJson(raciocinio);
  const usage = dados?.usage ?? {};

  return {
    finishReason: escolha?.finish_reason ?? null,
    conteudoChars: conteudo.length,
    raciocinioChars: raciocinio.length,
    jsonValido: Boolean(jsonConteudo ?? jsonRaciocinio),
    jsonOrigem: jsonConteudo ? 'content' : jsonRaciocinio ? 'reasoning_content' : null,
    tokensEntrada: numeroTokens(usage.prompt_tokens ?? usage.input_tokens),
    tokensSaida: numeroTokens(usage.completion_tokens ?? usage.output_tokens),
    conteudo,
    raciocinio,
  };
}

/** Consulta o catálogo /models do provedor para conferir os IDs configurados. */
export async function consultarCatalogo({
  baseUrl,
  chave,
  timeoutMs = 30000,
  fetchImpl = globalThis.fetch,
}) {
  const inicio = Date.now();
  try {
    const resposta = await fetchImpl(`${baseUrl}/models`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${chave}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latenciaMs = Date.now() - inicio;
    const texto = await resposta.text();
    if (!resposta.ok) {
      return {
        ok: false,
        httpStatus: resposta.status,
        latenciaMs,
        modelos: [],
        erro: `HTTP ${resposta.status}`,
      };
    }
    let dados;
    try {
      dados = JSON.parse(texto);
    } catch {
      return {
        ok: false,
        httpStatus: resposta.status,
        latenciaMs,
        modelos: [],
        erro: 'HTTP 200 com corpo não JSON',
      };
    }
    const bruto = Array.isArray(dados)
      ? dados
      : Array.isArray(dados?.data)
        ? dados.data
        : Array.isArray(dados?.models)
          ? dados.models
          : [];
    const modelos = [
      ...new Set(
        bruto
          .map((item) => (typeof item === 'string' ? item : item?.id))
          .filter((id) => typeof id === 'string' && id.trim())
          .map((id) => id.trim()),
      ),
    ].sort();

    return { ok: true, httpStatus: resposta.status, latenciaMs, modelos, erro: null };
  } catch (erro) {
    const timeout = erro?.name === 'TimeoutError' || erro?.name === 'AbortError';
    return {
      ok: false,
      httpStatus: null,
      latenciaMs: Date.now() - inicio,
      modelos: [],
      erro: timeout
        ? `timeout após ${timeoutMs}ms`
        : sanitizarTexto(erro?.message ?? 'falha desconhecida', chave),
    };
  }
}

/** Testa uma chamada mínima de chat com resposta JSON obrigatória. */
export async function probarModelo({
  modelo,
  baseUrl,
  chave,
  timeoutMs = 45000,
  maxTokens = 512,
  reasoningEffort = null,
  fetchImpl = globalThis.fetch,
  system = 'Você responde somente com JSON válido, sem texto fora do JSON.',
  prompt = 'Responda somente com este objeto JSON: {"ok": true, "area": "fiscal", "itens": ["IBS", "CBS"]}',
}) {
  const inicio = Date.now();
  try {
    const resposta = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        authorization: `Bearer ${chave}`,
      },
      body: JSON.stringify({
        model: modelo,
        temperature: 0,
        max_tokens: maxTokens,
        ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latenciaMs = Date.now() - inicio;
    const bruto = await resposta.text();

    if (!resposta.ok) {
      return {
        ok: false,
        modelo,
        httpStatus: resposta.status,
        latenciaMs,
        finishReason: null,
        jsonValido: false,
        jsonOrigem: null,
        conteudoChars: 0,
        raciocinioChars: 0,
        tokensEntrada: 0,
        tokensSaida: 0,
        erro: `HTTP ${resposta.status}`,
        detalheErro: truncarSeguro(sanitizarTexto(bruto, chave), 300),
        previaConteudo: '',
        previaRaciocinio: '',
      };
    }

    let dados;
    try {
      dados = JSON.parse(bruto);
    } catch {
      return {
        ok: false,
        modelo,
        httpStatus: resposta.status,
        latenciaMs,
        finishReason: null,
        jsonValido: false,
        jsonOrigem: null,
        conteudoChars: 0,
        raciocinioChars: 0,
        tokensEntrada: 0,
        tokensSaida: 0,
        erro: 'HTTP 200 com corpo não JSON',
        detalheErro: truncarSeguro(sanitizarTexto(bruto, chave), 300),
        previaConteudo: '',
        previaRaciocinio: '',
      };
    }

    const analise = analisarRespostaChat(dados);
    const erro = analise.jsonValido
      ? null
      : analise.finishReason === 'length'
        ? 'resposta truncada sem JSON válido'
        : 'resposta sem JSON válido';

    return {
      ok: analise.jsonValido,
      modelo,
      httpStatus: resposta.status,
      latenciaMs,
      finishReason: analise.finishReason,
      jsonValido: analise.jsonValido,
      jsonOrigem: analise.jsonOrigem,
      conteudoChars: analise.conteudoChars,
      raciocinioChars: analise.raciocinioChars,
      tokensEntrada: analise.tokensEntrada,
      tokensSaida: analise.tokensSaida,
      erro,
      detalheErro: null,
      previaConteudo: truncarSeguro(sanitizarTexto(analise.conteudo, chave)),
      previaRaciocinio: truncarSeguro(sanitizarTexto(analise.raciocinio, chave)),
    };
  } catch (erro) {
    const timeout = erro?.name === 'TimeoutError' || erro?.name === 'AbortError';
    return {
      ok: false,
      modelo,
      httpStatus: null,
      latenciaMs: Date.now() - inicio,
      finishReason: null,
      jsonValido: false,
      jsonOrigem: null,
      conteudoChars: 0,
      raciocinioChars: 0,
      tokensEntrada: 0,
      tokensSaida: 0,
      erro: timeout
        ? `timeout após ${timeoutMs}ms`
        : sanitizarTexto(erro?.message ?? 'falha desconhecida', chave),
      detalheErro: null,
      previaConteudo: '',
      previaRaciocinio: '',
    };
  }
}
