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
