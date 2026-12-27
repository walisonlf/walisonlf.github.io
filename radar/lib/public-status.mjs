import { fontes } from '../sources.config.mjs';

const MAX_RADAR_AGE_MS = 4 * 60 * 60 * 1000;
const EXPECTED_SOURCE_IDS = Object.freeze(fontes.filter((source) => source.ativo).map((source) => source.id).sort());

/** Validate only a complete, real collector result; zero new items is valid. */
export function validatePublicRadarStatus(status, now = new Date()) {
  if (!status || status.versao !== 1 || status.statusExecucao !== 'completa'
    || !Array.isArray(status.fontes) || !Number.isSafeInteger(status.fontesAtivas)
    || status.fontesAtivas !== status.fontes.length || status.fontesAtivas < 1
    || !Number.isSafeInteger(status.fontesOk) || status.fontesOk !== status.fontesAtivas
    || status.fontes.some((source) => source?.ok !== true || typeof source.id !== 'string')
    || new Set(status.fontes.map((source) => source.id)).size !== EXPECTED_SOURCE_IDS.length
    || status.fontes.map((source) => source.id).sort().some((id, index) => id !== EXPECTED_SOURCE_IDS[index])
    || !Number.isFinite(Date.parse(status.ultimaTentativa ?? ''))
    || !Number.isFinite(Date.parse(status.ultimaExecucaoOk ?? ''))
    || status.ultimaTentativa !== status.ultimaExecucaoOk) {
    throw new Error('radar_status_not_complete_or_invalid');
  }
  const ageMs = now.getTime() - Date.parse(status.ultimaExecucaoOk);
  if (ageMs < 0 || ageMs > MAX_RADAR_AGE_MS) throw new Error('radar_status_stale');
  return Object.freeze({
    status: status.statusExecucao,
    collectedAt: status.ultimaExecucaoOk,
    ageMs,
    activeSources: status.fontesAtivas,
    successfulSources: status.fontesOk,
    newItems: Number.isSafeInteger(status.totalNovos) ? status.totalNovos : null,
    uniqueItemsInIndex: Number.isSafeInteger(status.itensDeduplicados) ? status.itensDeduplicados : null,
    sources: Object.freeze(status.fontes.map((source) => source.id)),
  });
}
