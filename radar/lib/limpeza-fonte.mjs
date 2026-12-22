/**
 * Limpeza de sinopses de fontes RSS/HTML sem alterar o conteúdo informativo.
 * Algumas fontes WordPress incluem no fim da sinopse um rodapé automático
 * ("O post ... apareceu primeiro em ..."), que não deve ir para o frontmatter.
 */
export function limparRodapeWordPress(valor) {
  return String(valor ?? '')
    .replace(
      /\s*(?:O post|The post)\b[\s\S]*?(?:apareceu primeiro em|appeared first on)\b[\s\S]*?\.?\s*$/i,
      '',
    )
    .trim();
}

/**
 * Detecta texto corrompido vindo da fonte (encoding quebrado): "ç" virando
 * "g" (publicagdo, solugdo), acento trocado (préprios, Comité) e mojibake
 * clássico (Ã§, Ã£, �). Item corrompido não pode ser publicado como resumo.
 */
const PADROES_CORROMPIDOS = [
  /\b\w*(?:publicag|integrag|solug|obrigag|declarag|informag|operag|aplicag)\w*\b/i,
  /(?<![\wÀ-ÿ])préprios?(?![\wÀ-ÿ])/i,
  /(?<![\wÀ-ÿ])Comité(?![\wÀ-ÿ])/,
  /\bServigos\b/,
  /Ã[\u0080-\u00bf]/,
  /\uFFFD/,
];

export function detectarTextoCorrompido(valor) {
  const texto = String(valor ?? '');
  return PADROES_CORROMPIDOS.some((padrao) => padrao.test(texto));
}
