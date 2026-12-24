/**
 * Abrevia títulos do Radar sem apagar o identificador que diferencia atos
 * publicados no mesmo dia e com a mesma descrição oficial.
 */
export function abreviarTituloParaDescricao(titulo, limite = 56) {
  const limpo = String(titulo ?? '').replace(/\s+/g, ' ').trim();
  if (limpo.length <= limite) return limpo;

  const identificador = limpo.match(
    /\b(?:n[º°o.]?|número)\s*[-.:]?\s*\d+(?:[./-]\d+)*(?:\/\d{4})?/i,
  )?.[0];
  const trechoFinal = identificador || limpo.slice(-18).trimStart();
  const inicio = limpo.slice(0, 35).trimEnd();
  return `${inicio}… ${trechoFinal}`.slice(0, limite);
}
