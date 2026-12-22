/**
 * Câmara dos Deputados — Dados Abertos: proposições fiscais em tramitação.
 *
 * Coleta server-side no coletor existente do Radar (workflow radar.yml,
 * 4×/dia), porque a API não envia cabeçalhos CORS para fetch direto do
 * navegador do visitante (verificado em 22/12/2026). Sem workflow novo,
 * sem chave e sem dado pessoal: só palavras-chave fiscais fixas vão na URL.
 *
 * Natureza: proposta em tramitação — nunca norma aprovada. O resultado
 * fica em `proposicoesFiscaisCamara` dentro de src/data/radar-status.json
 * (arquivo já incluído no PR automático do Radar). Se a API falhar, o
 * coletor preserva o bloco anterior (cache/fallback); a página exibe a
 * data da última coleta e link para a busca oficial.
 */

export const PALAVRAS_FISCAIS_CAMARA = [
  'reforma tributária',
  'IBS',
  'CBS',
  'imposto seletivo',
];

export const MAX_PROPOSICOES_CAMARA = 10;
const ITENS_POR_PALAVRA = 5;

export function urlProposicoesFiscaisCamara(palavraChave, itens = ITENS_POR_PALAVRA) {
  const palavra = PALAVRAS_FISCAIS_CAMARA.includes(palavraChave)
    ? palavraChave
    : 'reforma tributária';
  const limite = Math.min(20, Math.max(1, Math.floor(itens) || ITENS_POR_PALAVRA));
  const params = new URLSearchParams({
    keywords: palavra,
    itens: String(limite),
    ordem: 'DESC',
    ordenarPor: 'id',
  });
  return `https://dadosabertos.camara.leg.br/api/v2/proposicoes?${params}`;
}

/** Normaliza a resposta oficial; item inválido é descartado, nunca inventado. */
export function lerProposicoesCamara(resposta) {
  if (typeof resposta !== 'object' || resposta === null) return [];
  const dados = resposta.dados;
  if (!Array.isArray(dados)) return [];
  const proposicoes = [];
  for (const item of dados) {
    if (typeof item !== 'object' || item === null) continue;
    const id = Number(item.id);
    const sigla = String(item.siglaTipo ?? '').trim();
    const numero = Number(item.numero);
    const ano = Number(item.ano);
    const ementa = String(item.ementa ?? '').trim();
    if (!Number.isInteger(id) || id <= 0 || !sigla || !ementa) continue;
    proposicoes.push({
      id,
      rotulo:
        Number.isInteger(numero) && Number.isInteger(ano)
          ? `${sigla} ${numero}/${ano}`
          : sigla,
      ementa: ementa.slice(0, 400),
      dataApresentacao: String(item.dataApresentacao ?? '').slice(0, 10),
      natureza: 'proposta-em-tramitacao',
      urlOficial: `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${id}`,
    });
  }
  return proposicoes;
}

/**
 * Coleta as palavras-chave fiscais fixas, deduplica por id e ordena pela
 * apresentação mais recente. Retorna null quando nenhuma palavra responde
 * com itens válidos — quem chama preserva o bloco anterior (fallback).
 */
export async function coletarProposicoesFiscaisCamara({ baixarFn, agora }) {
  const porId = new Map();
  let algumaResposta = false;
  for (const palavra of PALAVRAS_FISCAIS_CAMARA) {
    try {
      const resposta = await baixarFn(urlProposicoesFiscaisCamara(palavra), {
        respeitarRobots: true,
        accept: 'application/json,*/*;q=0.5',
      });
      const itens = lerProposicoesCamara(JSON.parse(resposta.texto));
      if (itens.length > 0) algumaResposta = true;
      for (const item of itens) {
        if (!porId.has(item.id)) porId.set(item.id, item);
      }
    } catch {
      // Uma palavra fora do ar não derruba as demais nem o Radar.
    }
  }
  if (!algumaResposta || porId.size === 0) return null;
  const itens = [...porId.values()]
    .sort((a, b) => b.dataApresentacao.localeCompare(a.dataApresentacao) || b.id - a.id)
    .slice(0, MAX_PROPOSICOES_CAMARA);
  return {
    atualizadoEm: agora,
    fonte: 'Câmara dos Deputados — Dados Abertos',
    natureza: 'proposta-em-tramitacao',
    itens,
  };
}
