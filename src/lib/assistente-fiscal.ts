import type { DocumentoNFeIA } from './nfe-xml';

/**
 * WLF — Assistente Fiscal fundamentado.
 *
 * Núcleo puro, executado no navegador e testado em Node. A busca é
 * determinística: percorre uma base versionada de trechos do site e
 * devolve os mais relevantes com fonte, data e tipo de informação. Não há
 * geração de texto livre no modo local e nenhuma resposta é montada sem
 * trecho de apoio.
 *
 * O modo IA usa o proxy configurado para encaminhar a pergunta atual,
 * referências públicas recuperadas e até oito mensagens anteriores mantidas
 * apenas em memória durante a sessão. A resposta precisa passar por validação
 * estrutural e por referência; em qualquer falha, a base local permanece como
 * alternativa. O XML original nunca é enviado; o resumo fiscal reduzido só é
 * transmitido após autorização explícita na tela.
 */

export type TipoEntradaAssistente =
  | 'legislacao'
  | 'regulamentacao'
  | 'guia'
  | 'glossario'
  | 'radar'
  | 'analise_juridica'
  | 'caso'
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
  caso: 'Caso demonstrativo fictício',
  plano: 'Plano e escopo WLF',
  central: 'Central de Inteligência Fiscal',
};

export const LIMITE_PERGUNTA = 1200;
export const LIMITE_TRECHOS_IA = 6;
export const LIMITE_TEXTO_TRECHO_IA = 1600;
export const LIMITE_RESPOSTA_IA = 4200;
export const LIMITE_HISTORICO_ASSISTENTE = 8;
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
  'A base não acessa documentos, cadastros, XML, SPED ou dados internos da sua empresa.',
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
  'sao', 'sobre', 'tem', 'ter', 'um', 'uma', 'voce', 'posso', 'devo', 'preciso',
  'gostaria', 'queria', 'explicar', 'explica', 'funciona', 'significa', 'diferenca',
  'entre', 'falar', 'saber', 'entender', 'ajuda', 'favor', 'ola', 'oi', 'quanto',
  'quantos', 'quanta', 'quantas',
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

/** Reduz plurais simples para aumentar a correspondência sem dicionário externo. */
function singularizar(token: string): string {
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

/** Tokeniza a pergunta, removendo palavras de ligação e tokens curtos. */
export function tokenizar(texto: string): string[] {
  const vistos = new Set<string>();
  const tokens: string[] = [];
  for (const bruto of normalizarTexto(texto).split(' ')) {
    if (bruto.length < 2 || PALAVRAS_IGNORADAS.has(bruto)) continue;
    const token = SINONIMOS[bruto] ?? singularizar(bruto);
    if (token.length < 2 || PALAVRAS_IGNORADAS.has(token) || vistos.has(token)) continue;
    vistos.add(token);
    tokens.push(token);
  }
  return tokens;
}

/**
 * Limpa a pergunta e limita o tamanho. Retorna `null` quando não há conteúdo
 * utilizável. A pergunta nunca é interpretada como comando pelo modo local.
 */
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

const PRIORIDADE_TIPO: Record<TipoEntradaAssistente, number> = {
  legislacao: 0,
  regulamentacao: 0,
  glossario: 1,
  guia: 2,
  central: 3,
  plano: 4,
  radar: 5,
  analise_juridica: 5,
  caso: 6,
};

function camposDaEntrada(entrada: EntradaAssistente) {
  const titulo = normalizarTexto(entrada.titulo);
  const termos = normalizarTexto(entrada.termos.join(' '));
  const termosPrincipais = normalizarTexto(entrada.termos.slice(0, 3).join(' '));
  return {
    titulo,
    termos,
    termosPrincipais,
    busca: `${titulo} ${termos}`.trim(),
    texto: normalizarTexto(entrada.texto),
    palavrasTitulo: new Set(titulo.split(' ')),
  };
}

function entradaContemToken(entrada: EntradaAssistente, token: string): boolean {
  const campos = camposDaEntrada(entrada);
  if (campos.busca.includes(token) || campos.texto.includes(token)) return true;
  if (token.length >= 5) {
    const radical = token.slice(0, token.length - 1);
    return campos.busca.includes(radical) || campos.texto.includes(radical);
  }
  return false;
}

function pontuarEntrada(
  entrada: EntradaAssistente,
  tokens: string[],
  frase: string,
): { pontuacao: number; correspondencias: string[] } {
  const campos = camposDaEntrada(entrada);
  const correspondencias = new Set<string>();
  const termosFoco = new Set(
    entrada.termos.slice(0, 2).map((termo) => normalizarTexto(termo)).filter(Boolean),
  );
  let pontuacao = 0;

  for (const token of tokens) {
    let achou = false;
    if (termosFoco.has(token)) {
      pontuacao += 4;
      achou = true;
    }
    if (campos.palavrasTitulo.has(token)) {
      pontuacao += 8;
      achou = true;
    } else if (campos.titulo.includes(token)) {
      pontuacao += 5;
      achou = true;
    }
    if (campos.termos.includes(token)) {
      pontuacao += 4;
      achou = true;
    }
    if (campos.termosPrincipais.includes(token)) {
      pontuacao += 3;
      achou = true;
    }
    if (campos.texto.includes(token)) {
      pontuacao += 2;
      achou = true;
    }
    if (!achou && token.length >= 5) {
      const radical = token.slice(0, token.length - 1);
      if (campos.titulo.includes(radical)) {
        pontuacao += 2;
        achou = true;
      } else if (campos.texto.includes(radical)) {
        pontuacao += 1;
        achou = true;
      }
    }
    if (achou) correspondencias.add(token);
  }

  if (frase.length >= 8) {
    if (campos.busca.includes(frase)) pontuacao += 12;
    else if (campos.texto.includes(frase)) pontuacao += 6;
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
    .map((entrada, indice) => `${indice + 1}. ${entrada.titulo}\n${entrada.texto}`)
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
  const frase = normalizarTexto(perguntaLimpa);

  if (tokens.length === 0) {
    return montarRespostaLocal(perguntaLimpa, []);
  }

  // Cobertura: evita responder a perguntas em que a maior parte dos termos
  // nem existe na base (por exemplo, um assunto completamente diferente).
  const tokensPresentes = tokens.filter((token) =>
    base.some((entrada) => entradaContemToken(entrada, token)),
  );
  if (tokensPresentes.length / tokens.length < 0.6) {
    return montarRespostaLocal(perguntaLimpa, []);
  }

  const minimoCorrespondencias = tokens.length === 1 ? 1 : 2;
  const encontradas: EntradaEncontrada[] = [];
  for (const entrada of base) {
    const { pontuacao, correspondencias } = pontuarEntrada(entrada, tokens, frase);
    if (correspondencias.length < minimoCorrespondencias || pontuacao < pontuacaoMinima) {
      continue;
    }
    encontradas.push({ ...entrada, pontuacao, correspondencias });
  }

  encontradas.sort((a, b) => {
    if (b.pontuacao !== a.pontuacao) return b.pontuacao - a.pontuacao;
    const prioridade = PRIORIDADE_TIPO[a.tipo] - PRIORIDADE_TIPO[b.tipo];
    if (prioridade !== 0) return prioridade;
    if (b.data !== a.data) return b.data.localeCompare(a.data);
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });

  const selecionadas = encontradas.slice(0, limite);
  return montarRespostaLocal(perguntaLimpa, selecionadas);
}

export type TrechoIA = {
  id: string;
  titulo: string;
  texto: string;
  tipo: TipoEntradaAssistente;
  data: string;
  fonteNome: string;
  fonteUrl: string;
};

export type MensagemAssistente = {
  role: 'user' | 'assistant';
  content: string;
};

export type PayloadIA = {
  pergunta: string;
  trechos: TrechoIA[];
  historico: MensagemAssistente[];
  documento?: DocumentoNFeIA;
  locale: 'pt-BR';
  schemaVersao: 1;
};

/**
 * Remove padrões óbvios de dado pessoal da natureza da operação antes de
 * qualquer envio. O campo é texto livre do XML e pode conter nome, CPF/CNPJ
 * ou e-mail por decisão do emitente; os demais campos do resumo são códigos,
 * UFs, alíquotas e valores agregados.
 */
export function sanitizarNaturezaOperacao(texto: string | null): string | null {
  if (typeof texto !== 'string') return null;
  const limpo = texto
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/gi, '[email]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[documento]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[documento]')
    .replace(/\b\d{6,}\b/g, '[numero]')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .trim();
  return limpo.length >= 2 ? limpo : null;
}

/** Monta o payload mínimo. O XML original nunca é incluído; somente o resumo fiscal extraído localmente. */
export function montarPayloadIA(
  pergunta: string,
  entradas: EntradaAssistente[],
  historico: MensagemAssistente[] = [],
  documento?: DocumentoNFeIA,
): PayloadIA | null {
  const perguntaLimpa = sanitizarPergunta(pergunta);
  if (!perguntaLimpa) return null;

  const trechos = entradas.slice(0, LIMITE_TRECHOS_IA).map((entrada) => ({
    id: entrada.id,
    titulo: entrada.titulo.slice(0, 160),
    texto: entrada.texto.slice(0, LIMITE_TEXTO_TRECHO_IA),
    tipo: entrada.tipo,
    data: entrada.data,
    fonteNome: entrada.fonteNome.slice(0, 120),
    fonteUrl: entrada.fonteOficial?.url ?? new URL(entrada.fonteUrl, 'https://wlfsolucoesfiscais.online').toString(),
  }));

  const contexto = historico
    .filter((mensagem) => mensagem && ['user', 'assistant'].includes(mensagem.role))
    .slice(-LIMITE_HISTORICO_ASSISTENTE)
    .map((mensagem) => ({
      role: mensagem.role,
      content: mensagem.content
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1600),
    }))
    .filter((mensagem) => mensagem.content.length > 0);

  const documentoSeguro = documento
    ? { ...documento, naturezaOperacao: sanitizarNaturezaOperacao(documento.naturezaOperacao) }
    : null;

  return {
    pergunta: perguntaLimpa,
    trechos,
    historico: contexto,
    ...(documentoSeguro ? { documento: documentoSeguro } : {}),
    locale: 'pt-BR',
    schemaVersao: 1,
  };
}

export type RespostaIA = {
  resposta: string;
  fundamentacao: { titulo: string; descricao: string; fontes: string[] }[];
  aplicacaoPratica: { acao: string; detalhe: string; fontes: string[] }[];
  pontosAtencao: { nivel: 'alto' | 'medio' | 'baixo' | 'informativo'; descricao: string; fontes: string[] }[];
  informacoesPendentes: string[];
  fontes: string[];
  tipo: TipoEntradaAssistente;
  certeza: 'alta' | 'media' | 'baixa';
  limitacoes: string[];
  validacaoHumana: true;
};

const TIPOS_VALIDOS = new Set(Object.keys(ROTULOS_TIPO_ASSISTENTE) as TipoEntradaAssistente[]);
const CERTEZAS_VALIDAS = new Set(['alta', 'media', 'baixa']);

function extrairUrls(texto: string): string[] {
  const urls = texto.match(/https?:\/\/[^\s<>"')]+/gi) ?? [];
  return urls.map((url) => url.replace(/[.,;:!?)]+$/g, ''));
}

/**
 * Valida a resposta do modo IA. Rejeita resposta sem fonte, fonte fora dos
 * trechos enviados, URL não autorizada, HTML e texto longo. Qualquer rejeição
 * faz o cliente manter a resposta local.
 */
export function validarRespostaIA(
  valor: unknown,
  permitidos: { ids: string[]; urls?: string[]; fontesExternas?: { id: string; url: string }[] },
): RespostaIA | null {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null;
  const bruto = valor as Record<string, unknown>;
  const textoValido = (item: unknown, max: number): item is string =>
    typeof item === 'string'
    && item.trim().length > 0
    && item.trim().length <= max
    && !/<script|javascript:|onerror\s*=|onload\s*=/i.test(item)
    && !/<[^>]+>/.test(item)
    && !/https?:\/\/\S+/i.test(item);

  if (!textoValido(bruto.resposta, LIMITE_RESPOSTA_IA) || bruto.resposta.trim().length < 20) return null;
  const idsPermitidos = new Set([...permitidos.ids, ...(permitidos.fontesExternas ?? []).map((fonte) => fonte.id)]);

  const validarFontes = (lista: unknown, obrigatoria = false): string[] | null => {
    if (!Array.isArray(lista) || lista.length > 8 || (obrigatoria && lista.length === 0)) return null;
    const unicos: string[] = [];
    for (const id of lista) {
      if (typeof id !== 'string' || !idsPermitidos.has(id)) return null;
      if (!unicos.includes(id)) unicos.push(id);
    }
    return unicos;
  };

  const fontes = validarFontes(bruto.fontes, true);
  if (!fontes) return null;

  if (!Array.isArray(bruto.fundamentacao) || bruto.fundamentacao.length > 4) return null;
  if (!Array.isArray(bruto.aplicacaoPratica) || bruto.aplicacaoPratica.length > 4) return null;
  if (!Array.isArray(bruto.pontosAtencao) || bruto.pontosAtencao.length > 4) return null;
  if (!Array.isArray(bruto.informacoesPendentes) || bruto.informacoesPendentes.length > 5) return null;
  if (bruto.fundamentacao.length + bruto.aplicacaoPratica.length + bruto.pontosAtencao.length === 0) return null;

  const fundamentacao: RespostaIA['fundamentacao'] = [];
  for (const item of bruto.fundamentacao) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const obj = item as Record<string, unknown>;
    if (!textoValido(obj.titulo, 120) || !textoValido(obj.descricao, 1000)) return null;
    const ids = validarFontes(obj.fontes, true);
    if (!ids || ids.some((id) => !fontes.includes(id))) return null;
    fundamentacao.push({ titulo: obj.titulo.trim(), descricao: obj.descricao.trim(), fontes: ids });
  }

  const aplicacaoPratica: RespostaIA['aplicacaoPratica'] = [];
  for (const item of bruto.aplicacaoPratica) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const obj = item as Record<string, unknown>;
    if (!textoValido(obj.acao, 140) || !textoValido(obj.detalhe, 800)) return null;
    const ids = validarFontes(obj.fontes, true);
    if (!ids || ids.some((id) => !fontes.includes(id))) return null;
    aplicacaoPratica.push({ acao: obj.acao.trim(), detalhe: obj.detalhe.trim(), fontes: ids });
  }

  const niveis = new Set(['alto', 'medio', 'baixo', 'informativo']);
  const pontosAtencao: RespostaIA['pontosAtencao'] = [];
  for (const item of bruto.pontosAtencao) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const obj = item as Record<string, unknown>;
    if (typeof obj.nivel !== 'string' || !niveis.has(obj.nivel) || !textoValido(obj.descricao, 800)) return null;
    const ids = validarFontes(obj.fontes, true);
    if (!ids || ids.some((id) => !fontes.includes(id))) return null;
    pontosAtencao.push({
      nivel: obj.nivel as RespostaIA['pontosAtencao'][number]['nivel'],
      descricao: obj.descricao.trim(),
      fontes: ids,
    });
  }

  const informacoesPendentes: string[] = [];
  for (const item of bruto.informacoesPendentes) {
    if (!textoValido(item, 400)) return null;
    informacoesPendentes.push(item.trim());
  }

  if (typeof bruto.tipo !== 'string' || !TIPOS_VALIDOS.has(bruto.tipo as TipoEntradaAssistente)) return null;
  if (typeof bruto.certeza !== 'string' || !CERTEZAS_VALIDAS.has(bruto.certeza)) return null;
  if (!Array.isArray(bruto.limitacoes) || bruto.limitacoes.length > 5) return null;
  const limitacoes: string[] = [];
  for (const item of bruto.limitacoes) {
    if (!textoValido(item, 400)) return null;
    limitacoes.push(item.trim());
  }
  if (bruto.validacaoHumana !== true) return null;

  for (const url of extrairUrls(bruto.resposta)) {
    if (!(permitidos.urls ?? []).includes(url)) return null;
  }

  return {
    resposta: bruto.resposta.trim(),
    fundamentacao,
    aplicacaoPratica,
    pontosAtencao,
    informacoesPendentes,
    fontes,
    tipo: bruto.tipo as TipoEntradaAssistente,
    certeza: bruto.certeza as RespostaIA['certeza'],
    limitacoes,
    validacaoHumana: true,
  };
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