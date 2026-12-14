import { CATEGORIAS, RELEVANCIAS } from '../sources.config.mjs';
import { truncar, limparTexto } from './util.mjs';

/**
 * Integração opcional com provedor compatível com a API OpenAI.
 * Sem AI_API_KEY, o Radar funciona integralmente com o classificador por regras.
 * A chave é lida apenas do ambiente do servidor/CI e nunca é gravada nos dados.
 */
export function iaConfigurada() {
  return Boolean(process.env.AI_API_KEY && process.env.AI_API_KEY.trim());
}

export function iaMaxItens() {
  const valor = Number.parseInt(process.env.AI_MAX_ITEMS ?? '10', 10);
  return Number.isFinite(valor) && valor > 0 ? Math.min(valor, 50) : 10;
}

export async function melhorarComIA(item, classificacaoBase) {
  if (!iaConfigurada()) return null;

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const modelo = process.env.AI_MODEL || 'gpt-4o-mini';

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

  try {
    const resposta = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.AI_API_KEY.trim()}`,
      },
      body: JSON.stringify({
        model: modelo,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });

    if (!resposta.ok) return null;
    const dados = await resposta.json();
    const conteudo = dados?.choices?.[0]?.message?.content;
    if (typeof conteudo !== 'string') return null;
    const json = JSON.parse(conteudo);

    const resumo = limparTexto(json.resumo ?? '');
    const analiseWlf = limparTexto(json.analiseWlf ?? '');
    if (resumo.length < 30 || analiseWlf.length < 30) return null;

    return {
      resumo: truncar(resumo, 900),
      analiseWlf: truncar(analiseWlf, 1400),
      categoria: CATEGORIAS.includes(json.categoria) ? json.categoria : classificacaoBase.categoria,
      relevancia: RELEVANCIAS.includes(json.relevancia) ? json.relevancia : classificacaoBase.relevancia,
      motivoRelevancia: limparTexto(json.motivoRelevancia ?? '') || classificacaoBase.motivoRelevancia,
      origemResumo: 'ia',
    };
  } catch {
    // Falha de IA nunca interrompe a coleta: o classificador por regras permanece.
    return null;
  }
}
