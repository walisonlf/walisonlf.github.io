import RADAR_STATUS from '../src/data/radar-status.json' with { type: 'json' };

const COLLECTION_HOURS_UTC = Object.freeze([3, 9, 15, 21]);
const COLLECTION_MINUTE_UTC = 17;

function nextCollection(now = new Date()) {
  const candidate = new Date(now);
  candidate.setUTCSeconds(0, 0);
  for (let offset = 0; offset <= 24; offset += 1) {
    const hour = (now.getUTCHours() + offset) % 24;
    if (!COLLECTION_HOURS_UTC.includes(hour)) continue;
    candidate.setUTCHours(hour, COLLECTION_MINUTE_UTC, 0, 0);
    if (candidate.getTime() > now.getTime()) return candidate.toISOString();
  }
  candidate.setUTCDate(candidate.getUTCDate() + 1);
  candidate.setUTCHours(COLLECTION_HOURS_UTC[0], COLLECTION_MINUTE_UTC, 0, 0);
  return candidate.toISOString();
}

/**
 * Read-only snapshot generated from the same committed telemetry consumed by
 * the public Radar. It is deliberately labelled with its collection timestamp.
 */
export function inspectRadarSnapshot({ now = new Date() } = {}) {
  const sources = Array.isArray(RADAR_STATUS.fontes) ? RADAR_STATUS.fontes : [];
  return Object.freeze({
    protocol: 'WLF-RADAR-SNAPSHOT/1',
    source: 'src/data/radar-status.json',
    freshness: 'last_committed_collection_not_live_probe',
    lastAttemptAt: RADAR_STATUS.ultimaTentativa ?? null,
    lastCompleteCollectionAt: RADAR_STATUS.ultimaExecucaoOk ?? null,
    lastPartialCollectionAt: RADAR_STATUS.ultimaExecucaoParcial ?? null,
    collectionStatus: RADAR_STATUS.statusExecucao ?? 'not_measured',
    activeSources: Number(RADAR_STATUS.fontesAtivas ?? 0),
    successfulSources: Number(RADAR_STATUS.fontesOk ?? 0),
    failedSourceIds: Object.freeze(Array.isArray(RADAR_STATUS.fontesFalhas) ? [...RADAR_STATUS.fontesFalhas] : []),
    uniqueItemsInIndex: Number(RADAR_STATUS.itensDeduplicados ?? 0),
    newItemsLastCollection: Number(RADAR_STATUS.totalNovos ?? 0),
    sources: Object.freeze(sources.map((source) => Object.freeze({
      id: source.id,
      name: source.nome ?? source.id,
      type: source.tipo ?? 'unknown',
      ok: source.ok === true,
      itemsRead: Number(source.itensLidos ?? 0),
      newItems: Number(source.itensNovos ?? 0),
      error: source.ok === true ? null : String(source.erro ?? 'source_error_not_reported'),
    }))),
    nextScheduledCollectionAt: nextCollection(now),
    schedule: '17 3,9,15,21 * * * UTC',
    externalGeneration: RADAR_STATUS.geracaoExterna === true,
    modelCalls: 0,
    paidSpendUsd: 0,
  });
}
