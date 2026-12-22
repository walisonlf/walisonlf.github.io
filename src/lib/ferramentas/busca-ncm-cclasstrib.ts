/**
 * Busca nas tabelas oficiais já versionadas no repositório:
 * - NCM: somente os códigos de 8 dígitos vigentes (Portal Único Siscomex).
 *   A base versionada NÃO traz a descrição de cada NCM, então a busca confirma
 *   existência e lista códigos por prefixo — não classifica produto.
 * - CST e cClassTrib do IBS/CBS: código, CST vinculado e nome oficial
 *   (tabela IT 2025.002 do Portal DF-e SVRS).
 */

export function normalizarBuscaCodigo(texto: string | null | undefined): string {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function somenteDigitos(texto: string | null | undefined): string {
  return String(texto ?? '').replace(/\D/g, '');
}

/** Formata NCM de 8 dígitos como 0000.00.00; devolve o original se não tiver 8. */
export function formatarNcm(codigo: string): string {
  const digitos = somenteDigitos(codigo);
  if (digitos.length !== 8) return codigo;
  return `${digitos.slice(0, 4)}.${digitos.slice(4, 6)}.${digitos.slice(6)}`;
}

export interface ResultadoNcm {
  /** Código exato de 8 dígitos encontrado na tabela oficial, se houver. */
  exato: string | null;
  /** Códigos que começam pelo prefixo digitado (limitados). */
  prefixo: string[];
  totalPrefixo: number;
  prefixoBuscado: string;
}

export function buscarNcm(
  codigos: readonly string[],
  consulta: string,
  limite = 60,
): ResultadoNcm {
  const digitos = somenteDigitos(consulta).slice(0, 8);
  if (digitos.length < 2) {
    return { exato: null, prefixo: [], totalPrefixo: 0, prefixoBuscado: digitos };
  }
  const conjunto = codigos instanceof Set ? codigos : null;
  const exato =
    digitos.length === 8 && (conjunto ? conjunto.has(digitos) : codigos.includes(digitos))
      ? digitos
      : null;
  const encontrados = codigos.filter((codigo) => codigo.startsWith(digitos));
  return {
    exato,
    prefixo: encontrados.slice(0, Math.max(0, limite)),
    totalPrefixo: encontrados.length,
    prefixoBuscado: digitos,
  };
}

export interface ItemCClassTrib {
  codigo: string;
  cst: string;
  nome: string;
}

export interface ItemCst {
  codigo: string;
  descricao: string;
}

/**
 * Busca cClassTrib por código (prefixo), CST vinculado ou palavras do nome
 * oficial. Consulta vazia devolve a tabela inteira.
 */
export function buscarCClassTrib(
  itens: readonly ItemCClassTrib[],
  consulta: string,
  limite = 80,
): ItemCClassTrib[] {
  const termo = normalizarBuscaCodigo(consulta);
  if (!termo) return itens.slice(0, limite);
  const digitos = somenteDigitos(consulta);
  const palavras = termo.split(/\s+/).filter(Boolean);
  return itens
    .filter((item) => {
      if (digitos && (item.codigo.startsWith(digitos) || item.cst === digitos)) return true;
      const alvo = normalizarBuscaCodigo(`${item.codigo} ${item.cst} ${item.nome}`);
      return palavras.every((palavra) => alvo.includes(palavra));
    })
    .slice(0, Math.max(0, limite));
}

export function buscarCst(itens: readonly ItemCst[], consulta: string): ItemCst[] {
  const termo = normalizarBuscaCodigo(consulta);
  if (!termo) return [...itens];
  const digitos = somenteDigitos(consulta);
  return itens.filter((item) => {
    if (digitos && item.codigo.startsWith(digitos)) return true;
    return normalizarBuscaCodigo(`${item.codigo} ${item.descricao}`).includes(termo);
  });
}
