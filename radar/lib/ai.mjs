import { CATEGORIAS, RELEVANCIAS } from '../sources.config.mjs';
import { truncar, limparTexto } from './util.mjs';

/**
 * Integração opcional com provedor compatível com a API OpenAI.
 * Sem AI_API_KEY, o Radar funciona integralmente com o classificador por regras.
 * A chave é lida apenas do ambiente do servidor/CI e nunca é gravada nos dados.
 *
 * AI_MODEL (ou AI_MODELS) aceita um modelo ou uma lista separada por vírgulas,
 * em ordem de preferência. Se o primeiro modelo falhar, o Radar tenta o próximo
 * até esgotar a lista; se todos falharem, permanece o classificador por regras.
 */
export function iaConfigurada() {
  return Boolean(process.env.AI_API_KEY && process.env.AI_API_KEY.trim());
}

export function iaMaxItens() {
  const valor = Number.parseInt(process.env.AI_MAX_ITEMS ?? '10', 10);
  return Number.isFinite(valor) && valor > 0 ? Math.min(valor, 50) : 10;
}

export function iaTimeoutMs() {
  const valor = Number.parseInt(process.env.AI_TIMEOUT_MS ?? '90000', 10);
  return Number.isFinite(valor) && valor > 5000 ? Math.min(valor, 120000) : 90000;
}

/** Orçamento total de IA por execução, para não estourar o timeout do workflow. */
export function iaOrcamentoMs() {
  const valor = Number.parseInt(process.env.AI_BUDGET_MS ?? '240000', 10);
  return Number.isFinite(valor) && valor > 30000 ? Math.min(valor, 480000) : 240000;
}

let inicioIa = null;

function restanteIa() {
  if (inicioIa === null) inicioIa = Date.now();
  return iaOrcamentoMs() - (Date.now() - inicioIa);
}

/** Lista ordenada de modelos, do preferido para o fallback. */
export function modelosIA() {
  const bruto = process.env.AI_MODELS || process.env.AI_MODEL || 'gpt-4o-mini';
  const modelos = bruto
    .split(/[,;\n]+/)
    .map((modelo) => modelo.trim())
    .filter(Boolean);
  const unicos = [...new Set(modelos)];
  return unicos.length > 0 ? unicos : ['gpt-4o-mini'];
}

/**
 * Extrai o primeiro objeto JSON válido de um texto. Aceita blocos markdown,
 * texto ao redor e conteúdo de raciocínio de modelos que separam o rascunho
 * da resposta final.
 */
export function extrairJson(texto) {
  if (typeof texto !== 'string' || !texto.trim()) return null;

  const limpo = texto
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const tentar = (candidato) => {
    try {
      const valor = JSON.parse(candidato);
      if (valor && typeof valor === 'object' && !Array.isArray(valor)) return valor;
    } catch {
      // tenta o próximo objeto
    }
    return null;
  };

  const direto = tentar(limpo);
  if (direto) return direto;

  for (let i = 0; i < limpo.length; i++) {
    if (limpo[i] !== '{') continue;
    let profundidade = 0;
    let emTexto = false;
    let escapado = false;
    for (let j = i; j < limpo.length; j++) {
      const char = limpo[j];
      if (emTexto) {
        if (escapado) escapado = false;
        else if (char === '\\') escapado = true;
        else if (char === '"') emTexto = false;
        continue;
      }
      if (char === '"') emTexto = true;
      else if (char === '{') profundidade += 1;
      else if (char === '}') {
        profundidade -= 1;
        if (profundidade === 0) {
          const objeto = tentar(limpo.slice(i, j + 1));
          if (objeto) return objeto;
          break;
        }
      }
    }
  }

  return null;
}

function montarPrompt() {
  const system = [
    'Você apoia o WLF Radar Tributário, um monitor de publicações oficiais sobre tributos e reforma tributária do consumo no Brasil.',
    'Sua tarefa é resumir e comentar uma publicação oficial em português do Brasil, com prudência.',
    'Regras obrigatórias:',
    '- Não invente leis, números de norma, prazos, alíquotas, valores ou obrigações que não estejam no texto fornecido.',
    '- Se o texto não informar algo, diga que a informação deve ser confirmada no link oficial.',
    '- Não afirme que a publicação se aplica ao caso de um leitor específico nem prometa economia tributária.',
    '- Não use linguagem alarmista.',
    `- Escolha a categoria exclusivamente entre: ${CATEGORIAS.join('; ')}.`,
    `- Escolha a relevância exclusivamente entre: ${RELEVANCIAS.join('; ')}. Use "Urgente" apenas se o texto oficial indicar prazo imediato, suspensão ou indisponibilidade; "Relevante" para obrigação, ato normativo, nota técnica, alíquota ou cronograma; "Atenção" para consulta pública, testes, orientação ou atualização; "Informativo" para o restante.`,
    'Responda somente com um objeto JSON válido com as chaves: resumo (string, 2 a 4 frases), analiseWlf (string, 2 a 4 frases com "O que observar" e limites), categoria (string), relevancia (string), motivoRelevancia (string, uma frase justificando).',
  ].join('\n');
  return system;
}

async function tentarModelo(modelo, system, user, baseUrl, timeoutMs) {
  const resposta = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.AI_API_KEY.trim()}`,
    },
    body: JSON.stringify({
      model: modelo,
      temperature: 0.2,
      max_tokens: 3000,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!resposta.ok) {
    throw new Error(`HTTP ${resposta.status}`);
  }

  const dados = await resposta.json();
  const mensagem = dados?.choices?.[0]?.message;
  const conteudo = typeof mensagem?.content === 'string' ? mensagem.content : '';
  const raciocinio =
    typeof mensagem?.reasoning_content === 'string' ? mensagem.reasoning_content : '';

  const json = extrairJson(conteudo) ?? extrairJson(raciocinio);
  if (!json) throw new Error('resposta sem JSON válido');

  const resumo = limparTexto(json.resumo ?? '');
  const analiseWlf = limparTexto(json.analiseWlf ?? '');
  if (resumo.length < 30 || analiseWlf.length < 30) {
    throw new Error('JSON sem resumo/análise suficientes');
  }

  return {
    resumo: truncar(resumo, 900),
    analiseWlf: truncar(analiseWlf, 1400),
    categoria: CATEGORIAS.includes(json.categoria) ? json.categoria : null,
    relevancia: RELEVANCIAS.includes(json.relevancia) ? json.relevancia : null,
    motivoRelevancia: limparTexto(json.motivoRelevancia ?? ''),
  };
}

export async function melhorarComIA(item, classificacaoBase) {
  if (!iaConfigurada()) return null;

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const system = montarPrompt();

  const user = JSON.stringify({
    titulo: item.titulo,
    fonte: item.fonteNome,
    orgao: item.orgao,
    publicadoEm: item.publicadoEm,
    resumoOficial: truncar(item.resumoOriginal ?? '', 2000) || '(a fonte não forneceu resumo; use apenas o título)',
    url: item.url,
    classificacaoPorRegras: {
      categoria: classificacaoBase.categoria,
      relevancia: classificacaoBase.relevancia,
    },
  });

  for (const modelo of modelosIA()) {
    const restante = restanteIa();
    if (restante < 5000) {
      console.warn('[IA] orçamento de tempo esgotado; usando classificador por regras.');
      break;
    }
    const timeoutMs = Math.min(iaTimeoutMs(), restante);
    try {
      const resultado = await tentarModelo(modelo, system, user, baseUrl, timeoutMs);
      return {
        resumo: resultado.resumo,
        analiseWlf: resultado.analiseWlf,
        categoria: resultado.categoria ?? classificacaoBase.categoria,
        relevancia: resultado.relevancia ?? classificacaoBase.relevancia,
        motivoRelevancia: resultado.motivoRelevancia || classificacaoBase.motivoRelevancia,
        origemResumo: 'ia',
      };
    } catch (erro) {
      const motivo = erro?.name === 'TimeoutError' ? 'timeout' : limparTexto(erro?.message ?? 'erro');
      console.warn(`[IA] ${modelo} falhou (${motivo}); tentando o próximo modelo.`);
    }
  }

  // Falha de IA nunca interrompe a coleta: o classificador por regras permanece.
  return null;
}
