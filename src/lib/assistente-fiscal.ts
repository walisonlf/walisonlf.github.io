/**
 * WLF — Pesquisa Tributária.
 *
 * Núcleo determinístico executado no navegador: pesquisa por correspondência
 * na base versionada e apresenta somente trechos existentes, com fonte, data,
 * tipo e termos correspondentes. Não gera texto livre nem interpreta a norma.
 * A geração assistida por IA é um fluxo remoto separado, opcional e consentido;
 * o conteúdo de arquivos permanece no navegador e não entra no payload.
 */

import {
  buscarRelacionadosNoGrafo,
  construirGrafoConhecimento,
} from './assistente-grafo.ts';

export type TipoEntradaAssistente =
  | 'legislacao'
  | 'regulamentacao'
  | 'guia'
  | 'glossario'
  | 'radar'
  | 'analise_juridica'
  | 'plano'
  | 'central';

export type EntradaAssistente = {
  id: string;
  titulo: string;
  /** Trecho literal e resumido, sempre limitado na montagem da base. */
  texto: string;
  /** Página interna da WLF para leitura do conteúdo completo. */
  href: string;
  fonteNome: string;
  fonteUrl: string;
  fonteOficial?: { nome: string; url: string };
  tipo: TipoEntradaAssistente;
  /** Data de revisão ou de publicação, em ISO (AAAA-MM-DD). */
  data: string;
  termos: string[];
  externo?: boolean;
};

export const ROTULOS_TIPO_ASSISTENTE: Record<TipoEntradaAssistente, string> = {
  legislacao: 'Legislação publicada',
  regulamentacao: 'Regulamentação em evolução',
  guia: 'Guia WLF',
  glossario: 'Glossário WLF',
  radar: 'Publicação oficial monitorada',
  analise_juridica: 'Análise jurídica complementar (fonte externa)',
  plano: 'Plano e escopo WLF',
  central: 'Central de Inteligência Fiscal',
};

export const LIMITE_PERGUNTA = 1200;
export const PONTUACAO_MINIMA_BUSCA = 5;
export const LIMITE_ENTRADAS_BUSCA = 3;

export const PERGUNTAS_EXEMPLO = [
  'O que é o IBS e o que ele substitui?',
  'Quando a CBS começa a ser cobrada?',
  'Como o split payment afeta o caixa?',
  'O que é cClassTrib no cadastro fiscal?',
  'Quais documentos separar para um diagnóstico?',
  'Quanto custa o Diagnóstico Essencial?',
] as const;

export const LIMITACOES_ASSISTENTE = [
  'A resposta reúne trechos da base WLF; não é parecer nem orientação para caso concreto.',
  'Regras, prazos e alíquotas podem mudar; confira a redação vigente na fonte oficial indicada.',
  'A consulta local usa a base WLF. A pesquisa pública externa é separada, opcional e só ocorre mediante autorização específica para cada busca; envia apenas a pergunta atual.',
  'A geração assistida por IA é outro fluxo independente e exige consentimento específico a cada geração. Envia somente a pergunta atual e até quatro trechos públicos selecionados da base WLF; nunca recebe arquivos, XML, CSV, SPED, histórico, dados do workspace ou dados de clientes. A resposta é um rascunho que precisa ser revisado.',
  'A leitura de XML de NF-e é estrutural e limitada: não valida integralmente o XSD, não autoriza documento e não confirma o enquadramento fiscal ou o tratamento tributário da operação.',
  'O validador SPED confere registros e campos selecionados; não substitui a validação nos programas oficiais PVA/PGE nem transmite escriturações.',
  'As consultas NCM e CST/cClassTrib verificam a existência dos códigos na base local, não a classificação correta do produto ou da operação. A consulta cCredPres local exibe os códigos, indicadores e vigências publicados, mas não confirma direito ao crédito nem calcula valores. As tabelas específicas do Imposto Seletivo (cClassTribIS/CSTIS/NCMIS) ainda não estão integradas.',
  'Classificação fiscal, créditos e obrigações exigem validação humana com o contexto completo.',
];

export const VALIDACAO_HUMANA_ASSISTENTE =
  'Validação humana necessária: confirme a aplicação com Walison Leopoldino Ferreira ou com o responsável fiscal da empresa antes de decidir.';

export const MOTIVO_RECUSA_ASSISTENTE =
  'Não encontrei base suficiente na WLF para responder sem inventar regra, alíquota, prazo ou obrigação.';

const PALAVRAS_IGNORADAS = new Set([
  'a', 'as', 'ao', 'aos', 'aquela', 'aquele', 'as', 'com', 'como', 'da', 'das', 'de',
  'dela', 'dele', 'depois', 'do', 'dos', 'e', 'ela', 'ele', 'em', 'entre', 'era',
  'essa', 'esse', 'esta', 'este', 'eu', 'foi', 'ha', 'isso', 'isto', 'ja', 'mais',
  'mas', 'meu', 'minha', 'muito', 'na', 'nas', 'no', 'nos', 'o', 'os', 'ou', 'para',
  'pela', 'pelo', 'por', 'qual', 'quais', 'quando', 'que', 'quem', 'se', 'sem', 'ser',
  'sao', 'sobre', 'tem', 'ter', 'um', 'uma', 'voce', 'posso', 'devo', 'preciso', 'taxa',
  'gostaria', 'queria', 'explicar', 'explica', 'funciona', 'significa', 'diferenca',
  'entre', 'falar', 'saber', 'entender', 'ajuda', 'favor', 'ola', 'oi', 'quanto',
  'quantos', 'quanta', 'quantas',
]);

/**
 * Termos que identificam um conceito fiscal mesmo quando a pergunta contém
 * um modificador genérico, como "qual a alíquota do DIFAL?". Só autorizam
 * recuperação de um único termo quando ele aparece no título/termos da fonte.
 */
const TERMOS_FISCAIS_ESPECIFICOS = new Set([
  'ibs', 'cbs', 'difal', 'ncm', 'cclasstrib', 'icms', 'efd', 'sped',
  'nfe', 'nfce', 'cest', 'cfop', 'csosn', 'pis', 'cofins', 'ipi',
  'iss', 'icmsst', 'cgibs', 'ec132', 'lc214', 'lc227',
]);

const SINONIMOS: Record<string, string> = {
  custa: 'preco',
  custo: 'preco',
  custos: 'preco',
  valor: 'preco',
  valores: 'preco',
  preco: 'preco',
  precos: 'preco',
};

/** Siglas e nomes próprios que terminam em s não devem ser singularizados. */
const TERMOS_INVARIAVEIS = new Set(['cgibs', 'cofins', 'simples']);

/** Reduz plurais simples para aumentar a correspondência sem dicionário externo. */
function singularizar(token: string): string {
  if (TERMOS_INVARIAVEIS.has(token)) return token;
  if (token.length > 5 && token.endsWith('oes')) return `${token.slice(0, -3)}ao`;
  if (token.length > 5 && token.endsWith('aes')) return `${token.slice(0, -3)}ao`;
  if (token.length > 5 && token.endsWith('ais')) return `${token.slice(0, -3)}al`;
  if (token.length > 5 && token.endsWith('eis')) return `${token.slice(0, -3)}el`;
  if (token.length > 4 && token.endsWith('ns')) return token.slice(0, -2);
  if (token.length > 4 && token.endsWith('s')) return token.slice(0, -1);
  return token;
}

/** Normaliza para comparação: sem acentos, minúsculas e sem pontuação. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Expande expressões fiscais frequentes para a sigla usada na base WLF.
 * A expansão é apenas uma ponte de recuperação: não altera o texto exibido
 * nem afirma equivalência jurídica fora do contexto da pesquisa.
 */
const ALIASES_CONCEITUAIS: Array<[RegExp, string]> = [
  [/\bdiferencial (?:de|da) aliquota\b/g, 'difal'],
  [/\bsubstituicao tributaria\b/g, 'icms st'],
  [/\bimposto sobre bens e servicos\b/g, 'ibs'],
  [/\bcontribuicao sobre bens e servicos\b/g, 'cbs'],
  [/\bnomenclatura comum do mercosul\b/g, 'ncm'],
  [/\bescrituracao fiscal digital\b/g, 'efd'],
  [/\bnota fiscal eletronica\b/g, 'nfe'],
  [/\bnf e\b/g, 'nfe'],
];

function expandirConsultaFiscal(texto: string): string {
  let expandido = normalizarTexto(texto);
  for (const [expressao, substituicao] of ALIASES_CONCEITUAIS) {
    expandido = expandido.replace(expressao, substituicao);
  }
  return expandido;
}

/** Tokeniza a pergunta, removendo palavras de ligação e tokens curtos. */
export function tokenizar(texto: string): string[] {
  const vistos = new Set<string>();
  const tokens: string[] = [];
  for (const bruto of expandirConsultaFiscal(texto).split(' ')) {
    if ((bruto.length < 2 && !/^\d$/.test(bruto)) || PALAVRAS_IGNORADAS.has(bruto)) continue;
    const token = SINONIMOS[bruto] ?? singularizar(bruto);
    if ((token.length < 2 && !/^\d$/.test(token)) || PALAVRAS_IGNORADAS.has(token) || vistos.has(token)) continue;
    vistos.add(token);
    tokens.push(token);
  }
  return tokens;
}

/**
 * Limpa a pergunta e limita o tamanho. Retorna `null` quando não há conteúdo
 * utilizável. A pergunta nunca é interpretada como comando pelo modo local.
 */
function normalizarCampoBusca(texto: string): string {
  return expandirConsultaFiscal(texto)
    .split(' ')
    .map((token) => (SINONIMOS[token] ?? singularizar(token)))
    .join(' ')
    .trim();
}

export function sanitizarPergunta(pergunta: string): string | null {
  if (typeof pergunta !== 'string') return null;
  const limpo = pergunta
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (limpo.length < 3) return null;
  return limpo.slice(0, LIMITE_PERGUNTA).trim();
}

export type EntradaEncontrada = EntradaAssistente & {
  pontuacao: number;
  correspondencias: string[];
  origemRecuperacao?: 'lexical' | 'grafo';
  relacoes?: readonly string[];
};

export type FonteResultado = {
  id: string;
  nome: string;
  url: string;
};

export type ResultadoConsulta = {
  pergunta: string;
  encontrou: boolean;
  entradas: EntradaEncontrada[];
  resposta: string;
  fontes: FonteResultado[];
  limitacoes: string[];
  validacaoHumana: string;
  motivoRecusa?: string;
  sugestoes: string[];
};

export type OpcoesBusca = {
  limite?: number;
  pontuacaoMinima?: number;
};

/**
 * Seleciona os trechos públicos destinados ao fluxo opcional de IA.
 * Preserva primeiro os resultados lexicais e reserva no máximo um trecho
 * relacionado pelo grafo, sempre dentro do limite de quatro do contrato.
 */
export function selecionarContextoIa(
  entradas: readonly EntradaEncontrada[],
  limite = 4,
): EntradaEncontrada[] {
  const quantidade = Math.max(0, Math.min(4, Number.isFinite(limite) ? Math.floor(limite) : 4));
  if (quantidade === 0) return [];

  const diretas = entradas.filter((entrada) => entrada.origemRecuperacao !== 'grafo');
  const relacionadas = entradas.filter((entrada) => entrada.origemRecuperacao === 'grafo');
  if (relacionadas.length === 0) return diretas.slice(0, quantidade);

  const prioritarias = diretas.slice(0, Math.max(0, quantidade - 1));
  const restantes = diretas.slice(prioritarias.length);
  return [...prioritarias, ...relacionadas.slice(0, 1), ...restantes].slice(0, quantidade);
}

const PRIORIDADE_TIPO: Record<TipoEntradaAssistente, number> = {
  legislacao: 0,
  regulamentacao: 0,
  glossario: 1,
  guia: 2,
  central: 3,
  plano: 4,
  radar: 5,
  analise_juridica: 5,
};

function camposDaEntrada(entrada: EntradaAssistente) {
  const titulo = normalizarCampoBusca(entrada.titulo);
  const termos = normalizarCampoBusca(entrada.termos.join(' '));
  const termosPrincipais = normalizarCampoBusca(entrada.termos.slice(0, 3).join(' '));
  return {
    titulo,
    termos,
    termosPrincipais,
    busca: `${titulo} ${termos}`.trim(),
    texto: normalizarCampoBusca(entrada.texto),
    palavrasTitulo: new Set(titulo.split(' ')),
  };
}

function campoContemToken(campo: string, token: string): boolean {
  return campo.split(' ').includes(token);
}

function campoContemRadical(campo: string, token: string): boolean {
  if (token.length < 5) return false;
  const radical = token.slice(0, -1);
  return campo.split(' ').some((palavra) => palavra.startsWith(radical));
}

function entradaContemToken(entrada: EntradaAssistente, token: string): boolean {
  const campos = camposDaEntrada(entrada);
  if (campoContemToken(campos.busca, token) || campoContemToken(campos.texto, token)) return true;
  return campoContemRadical(campos.busca, token) || campoContemRadical(campos.texto, token);
}

function pontuarEntrada(
  entrada: EntradaAssistente,
  tokens: string[],
  frase: string,
): { pontuacao: number; correspondencias: string[] } {
  const campos = camposDaEntrada(entrada);
  const correspondencias = new Set<string>();
  const termosFoco = new Set(
    entrada.termos.slice(0, 2).map((termo) => normalizarCampoBusca(termo)).filter(Boolean),
  );
  let pontuacao = 0;

  for (const token of tokens) {
    let achou = false;
    if ([...termosFoco].some((termo) => campoContemToken(termo, token))) {
      pontuacao += 4;
      achou = true;
    }
    if (campos.palavrasTitulo.has(token)) {
      pontuacao += 8;
      achou = true;
    } else if (campoContemToken(campos.titulo, token)) {
      pontuacao += 5;
      achou = true;
    }
    if (campoContemToken(campos.termos, token)) {
      pontuacao += 4;
      achou = true;
    }
    if (campoContemToken(campos.termosPrincipais, token)) {
      pontuacao += 3;
      achou = true;
    }
    if (campoContemToken(campos.texto, token)) {
      pontuacao += 2;
      achou = true;
    }
    if (!achou && token.length >= 5) {
      if (campoContemRadical(campos.titulo, token)) {
        pontuacao += 2;
        achou = true;
      } else if (campoContemRadical(campos.texto, token)) {
        pontuacao += 1;
        achou = true;
      }
    }
    if (achou) correspondencias.add(token);
  }

  if (frase.length >= 8) {
    if ((` ${campos.busca} `).includes(` ${frase} `)) pontuacao += 12;
    else if ((` ${campos.texto} `).includes(` ${frase} `)) pontuacao += 6;
  }

  return { pontuacao, correspondencias: [...correspondencias] };
}

function montarRespostaLocal(pergunta: string, entradas: EntradaEncontrada[]): ResultadoConsulta {
  if (entradas.length === 0) {
    return {
      pergunta,
      encontrou: false,
      entradas: [],
      resposta:
        `${MOTIVO_RECUSA_ASSISTENTE} Tente reformular com um termo fiscal específico ` +
        '(por exemplo: IBS, CBS, split payment, cClassTrib, NCM, DIFAL, SPED ou Reforma 2027) ' +
        'ou envie a dúvida para uma análise individualizada.',
      fontes: [],
      limitacoes: LIMITACOES_ASSISTENTE,
      validacaoHumana: VALIDACAO_HUMANA_ASSISTENTE,
      motivoRecusa: MOTIVO_RECUSA_ASSISTENTE,
      sugestoes: [...PERGUNTAS_EXEMPLO],
    };
  }

  const fontes: FonteResultado[] = entradas.map((entrada) => ({
    id: entrada.id,
    nome: entrada.fonteOficial?.nome ?? entrada.fonteNome,
    url: entrada.fonteOficial?.url ?? entrada.fonteUrl,
  }));

  const trechos = entradas
    .map((entrada, indice) => {
      const relacao = entrada.origemRecuperacao === 'grafo' && entrada.relacoes?.length
        ? `\nConexão de contexto: ${entrada.relacoes.join('; ')}. Relação baseada em metadados indexados; não implica vínculo jurídico.`
        : '';
      return `${indice + 1}. ${entrada.titulo}\n${entrada.texto}${relacao}`;
    })
    .join('\n\n');

  const resposta =
    `Encontrei ${entradas.length} trecho(s) na base WLF que tratam da pergunta.\n\n` +
    `${trechos}\n\n` +
    `Fontes consultadas: ${fontes.map((fonte) => fonte.nome).join('; ')}.`;

  return {
    pergunta,
    encontrou: true,
    entradas,
    resposta,
    fontes,
    limitacoes: LIMITACOES_ASSISTENTE,
    validacaoHumana: VALIDACAO_HUMANA_ASSISTENTE,
    sugestoes: [...PERGUNTAS_EXEMPLO],
  };
}

/**
 * Busca determinística na base. Nunca devolve uma entrada sem pontuação
 * mínima e nunca inventa conteúdo: quando não há correspondência, retorna
 * `encontrou: false` com recusa explícita.
 */
export function buscarNaBase(
  pergunta: string,
  base: EntradaAssistente[],
  opcoes: OpcoesBusca = {},
): ResultadoConsulta {
  const perguntaLimpa = sanitizarPergunta(pergunta);
  if (!perguntaLimpa) {
    return montarRespostaLocal('', []);
  }

  const limite = Math.max(1, Math.min(opcoes.limite ?? LIMITE_ENTRADAS_BUSCA, 6));
  const pontuacaoMinima = Math.max(1, opcoes.pontuacaoMinima ?? PONTUACAO_MINIMA_BUSCA);
  const tokens = tokenizar(perguntaLimpa);
  const frase = normalizarCampoBusca(perguntaLimpa);

  if (tokens.length === 0) {
    return montarRespostaLocal(perguntaLimpa, []);
  }

  // Cobertura: evita responder a perguntas em que a maior parte dos termos
  // nem existe na base (por exemplo, um assunto completamente diferente).
  const tokensPresentes = tokens.filter((token) =>
    base.some((entrada) => entradaContemToken(entrada, token)),
  );
  const coberturaMinima = tokens.length <= 2 ? 1 : Math.ceil(tokens.length * 0.6);
  if (tokensPresentes.length < coberturaMinima) {
    return montarRespostaLocal(perguntaLimpa, []);
  }

  const encontradas: EntradaEncontrada[] = [];
  for (const entrada of base) {
    const { pontuacao, correspondencias } = pontuarEntrada(entrada, tokens, frase);
    // Perguntas curtas combinam um conceito fiscal específico com palavra
    // genérica. Aceite um único match apenas se for sigla/código fiscal e
    // estiver no título ou nos termos indexados. Consultas longas exigem dois.
    const tokenUnico = correspondencias[0] ?? '';
    const camposEntrada = camposDaEntrada(entrada);
    const matchUnicoConfiavel =
      tokens.length <= 2 &&
      correspondencias.length === 1 &&
      TERMOS_FISCAIS_ESPECIFICOS.has(tokenUnico) &&
      (campoContemToken(camposEntrada.titulo, tokenUnico) ||
        campoContemToken(camposEntrada.termos, tokenUnico));
    const minimoCorrespondencias = tokens.length === 1 ? 1 : 2;
    if (
      (correspondencias.length < minimoCorrespondencias && !matchUnicoConfiavel) ||
      pontuacao < pontuacaoMinima
    ) {
      continue;
    }
    encontradas.push({ ...entrada, pontuacao, correspondencias, origemRecuperacao: 'lexical' });
  }

  encontradas.sort((a, b) => {
    if (b.pontuacao !== a.pontuacao) return b.pontuacao - a.pontuacao;
    const prioridade = PRIORIDADE_TIPO[a.tipo] - PRIORIDADE_TIPO[b.tipo];
    if (prioridade !== 0) return prioridade;
    if (b.data !== a.data) return b.data.localeCompare(a.data);
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });

  // O grafo só expande uma busca lexical válida. A expansão é limitada
  // a um documento e só usa termos/fontes explicitamente cadastrados na base.
  const relacionadosBrutos = limite > 1 && encontradas.length > 0
    ? buscarRelacionadosNoGrafo(
      construirGrafoConhecimento(base),
      encontradas.slice(0, 3).map((entrada) => entrada.id),
      { limite: 1, excluirIds: encontradas.map((entrada) => entrada.id) },
    )
    : [];

  // Uma relação de fonte ou metadado genérico pode conectar documentos sem
  // responder à pergunta. Só expandimos quando o termo fiscal compartilhado
  // também aparece explicitamente na consulta.
  const relacionados = relacionadosBrutos.filter((relacao) =>
    relacao.relacoes.some((textoRelacao) => {
      const prefixo = 'Termo fiscal indexado em comum:';
      if (!textoRelacao.startsWith(prefixo)) return false;
      const termoCompartilhado = textoRelacao.slice(prefixo.length).trim();
      return tokenizar(termoCompartilhado).some((token) => tokens.includes(token));
    })
  );
  const porId = new Map(base.map((entrada) => [entrada.id, entrada]));
  const entradasRelacionadas: EntradaEncontrada[] = relacionados.flatMap((relacao) => {
    const entrada = porId.get(relacao.documentoId);
    return entrada
      ? [{
        ...entrada,
        pontuacao: 0,
        correspondencias: [],
        origemRecuperacao: 'grafo' as const,
        relacoes: relacao.relacoes,
      }]
      : [];
  });
  const vagasDiretas = Math.max(1, limite - entradasRelacionadas.length);
  const selecionadas = [
    ...encontradas.slice(0, vagasDiretas),
    ...entradasRelacionadas,
  ].slice(0, limite);
  return montarRespostaLocal(perguntaLimpa, selecionadas);
}


/** Texto curto para WhatsApp, sem prometer resultado nem reproduzir a resposta inteira. */
export function montarMensagemWhatsAppAssistente(
  pergunta: string,
  encontrou: boolean,
): string {
  const perguntaCompleta = sanitizarPergunta(pergunta) ?? 'uma dúvida fiscal';
  const perguntaLimpa = perguntaCompleta.length > 180 ? perguntaCompleta.slice(0, 177) + '…' : perguntaCompleta;
  if (encontrou) {
    return `Olá! Consultei o Assistente Fiscal da WLF sobre "${perguntaLimpa}" e gostaria de validar a aplicação na minha empresa.`;
  }
  return `Olá! Minha dúvida não foi encontrada na base do Assistente Fiscal da WLF: "${perguntaLimpa}". Gostaria de uma análise individualizada.`;
}