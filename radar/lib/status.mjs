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
