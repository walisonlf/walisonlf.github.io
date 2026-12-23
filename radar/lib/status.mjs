/**
 * Natureza da fonte e status de verificação do Radar.
 *
 * Campo aditivo: não altera nem substitui `iaVerificacao` e `verificado`
 * dos itens já publicados. O status resume, para o leitor, em que estágio a
 * informação está:
 *  - fonte_original_localizada: publicação oficial localizada, ainda sem
 *    confirmação automática de fidelidade do resumo;
 *  - confirmada_fonte_oficial: resumo conferido com trecho de apoio na fonte
 *    oficial;
 *  - analise_jornalistica_juridica: conteúdo de análise (ex.: ConJur), que é
 *    leitura complementar e não confirma obrigação por si só;
 *  - interpretacao_preliminar: resumo/análise gerado por IA com verificação
 *    apenas parcial ou não concluída;
 *  - aguardando_confirmacao: tema depende de confirmação em fonte oficial
 *    (ex.: projeto, decisão ou análise sem ato oficial confirmado).
 */

export const NATUREZAS_FONTE = ['oficial', 'analise_juridica', 'analise_jornalistica'];

/** Resume a saúde da execução sem confundir sucesso parcial com coleta completa. */
export function resumirStatusExecucao(fontesAtivas = [], resultados = []) {
  const porId = new Map(resultados.map((resultado) => [resultado.id, resultado]));
  const fontesOk = fontesAtivas.filter((fonte) => porId.get(fonte.id)?.ok === true).length;
  const fontesFalhas = fontesAtivas
    .filter((fonte) => porId.get(fonte.id)?.ok !== true)
    .map((fonte) => fonte.id);
  const statusExecucao = fontesAtivas.length > 0 && fontesOk === fontesAtivas.length
    ? 'completa'
    : fontesOk > 0
      ? 'parcial'
      : 'falha';
  return { statusExecucao, fontesAtivas: fontesAtivas.length, fontesOk, fontesFalhas };
}

export const STATUS_VERIFICACAO = [
  'fonte_original_localizada',
  'confirmada_fonte_oficial',
  'analise_jornalistica_juridica',
  'interpretacao_preliminar',
  'aguardando_confirmacao',
];

/**
 * Termos que indicam discussão ainda pendente de ato oficial (projeto,
 * decisão judicial, minuta etc.). Apenas ajusta o rótulo do status; não
 * altera categoria, relevância nem o texto da notícia.
 */
const PENDENTE_OFICIAL =
  /projeto de lei|\bplp?\b|\bpec\b|proposta de emenda|medida provis[oó]ria|anteprojeto|minuta|consulta p[uú]blica|liminar|decis[aã]o judicial|julgamento|recurso|tese|s[uú]mula/i;

export function ehFonteAnalise(fonte) {
  const natureza = fonte?.naturezaFonte ?? 'oficial';
  return natureza !== 'oficial';
}

/**
 * Deriva o status de verificação a partir dos campos existentes.
 * Para fontes de análise, `verificado` continua significando fidelidade ao
 * texto da fonte, mas nunca promove o item a confirmação oficial.
 */
export function derivarStatusVerificacao(noticia = {}) {
  const natureza = noticia.naturezaFonte ?? 'oficial';
  // Proposta/tramitação, mesmo em fonte oficial (Senado/Câmara), nunca é
  // norma aprovada: fica aguardando confirmação em ato publicado.
  if (noticia.naturezaConteudo === 'proposta') return 'aguardando_confirmacao';
  if (natureza !== 'oficial') {
    const texto = [noticia.titulo, noticia.resumo, noticia.resumoOficial].filter(Boolean).join(' ');
    if (PENDENTE_OFICIAL.test(texto)) return 'aguardando_confirmacao';
    return 'analise_jornalistica_juridica';
  }
  if (noticia.verificado === true && noticia.iaVerificacao === 'confirmada') {
    return 'confirmada_fonte_oficial';
  }
  if (noticia.origemResumo === 'ia' && noticia.iaVerificacao !== 'confirmada') {
    return 'interpretacao_preliminar';
  }
  if (noticia.url) return 'fonte_original_localizada';
  return 'aguardando_confirmacao';
}

/**
 * Natureza do conteúdo do item, separada da natureza da fonte:
 *  - norma: ato normativo publicado (lei, decreto, instrução normativa,
 *    resolução, ato conjunto, convênio, portaria normativa etc.);
 *  - proposta: projeto, PEC, minuta, consulta pública ou tramitação —
 *    nunca apresentada como norma aprovada;
 *  - noticia: publicação oficial informativa sem ato normativo no título;
 *  - analise: conteúdo jornalístico/jurídico complementar de terceiro.
 * A derivação é conservadora: na dúvida entre norma e proposta, proposta;
 * na dúvida entre norma e notícia, notícia.
 */
export const NATUREZAS_CONTEUDO = ['norma', 'noticia', 'proposta', 'analise'];

const PROPOSTA =
  /projeto de lei|\bplp?\s*n?[ºo.]?\s*\d|\bpec\s*n?[ºo.]?\s*\d|proposta de emenda|anteprojeto|minuta|consulta p[uú]blica|em tramita[cç][aã]o|segue para (o senado|a c[aâ]mara|san[cç][aã]o)|vai [aà] san[cç][aã]o|aprovado (na c[aâ]mara|no senado|em comiss[aã]o)|comiss[aã]o aprova|c[aâ]mara aprova|senado aprova|proposta (prev[eê]|reserva|dispensa|altera|cria|institui)/i;

const NORMA =
  /^(lei complementar|lei|decreto|instru[cç][aã]o normativa|resolu[cç][aã]o|ato conjunto|ato t[eé]cnico|ato declarat[oó]rio|conv[eê]nio icms|ajuste sinief|portaria|regulamento|emenda constitucional|medida provis[oó]ria)\b|publica(do|da) (a|o) (lei|decreto|instru[cç][aã]o normativa|resolu[cç][aã]o|portaria|regulamento)|entra em vigor|promulgad/i;

export function derivarNaturezaConteudo(noticia = {}) {
  const naturezaFonte = noticia.naturezaFonte ?? 'oficial';
  if (naturezaFonte !== 'oficial') return 'analise';
  const titulo = String(noticia.titulo ?? '');
  if (PROPOSTA.test(titulo)) return 'proposta';
  if (NORMA.test(titulo)) return 'norma';
  return 'noticia';
}
