const PUBLIC_SITE_URL = 'https://wlfsolucoesfiscais.online';
const COLLECTION_MINUTE_UTC = 17;
const MAX_RADAR_COLLECTION_AGE_MS = 4 * 60 * 60 * 1000;

function nextCollection(now = new Date()) {
  const candidate = new Date(now);
  candidate.setUTCMinutes(COLLECTION_MINUTE_UTC, 0, 0);
  if (candidate.getTime() <= now.getTime()) candidate.setUTCHours(candidate.getUTCHours() + 1);
  return candidate.toISOString();
}

function unavailableSnapshot({ now, sourceUrl, reason = 'public_site_status_fetch_failed' }) {
  return Object.freeze({
    protocol: 'WLF-RADAR-SNAPSHOT/1', source: sourceUrl, freshness: 'unavailable',
    status: 'unavailable', retrievedAt: now.toISOString(), reason,
    collectionFreshness: 'unavailable', collectionAgeMs: null,
    lastAttemptAt: null, lastCompleteCollectionAt: null, lastPartialCollectionAt: null,
    collectionStatus: 'unavailable', activeSources: 0, successfulSources: 0,
    failedSourceIds: Object.freeze([]), uniqueItemsInIndex: null, newItemsLastCollection: null,
    sources: Object.freeze([]), nextScheduledCollectionAt: nextCollection(now),
    schedule: '17 * * * * UTC', externalGeneration: false, modelCalls: 0, paidSpendUsd: 0,
  });
}

function mapCollectionStatus(value) {
  if (value === 'completa') return 'complete';
  if (value === 'parcial') return 'partial';
  if (value === 'falha') return 'failed';
  return null;
}

/** Builds an immutable snapshot only from a validated, real collector status document. */
export function buildRadarSnapshot(status, {
  now = new Date(), retrievedAt = now.toISOString(),
  sourceUrl = PUBLIC_SITE_URL + '/radar-status.json',
} = {}) {
  if (!status || typeof status !== 'object' || status.versao !== 1 || !Array.isArray(status.fontes)
    || !Number.isSafeInteger(status.fontesAtivas) || status.fontesAtivas < 1
    || !Number.isSafeInteger(status.fontesOk) || status.fontesOk < 0 || status.fontesOk > status.fontesAtivas
    || status.fontes.length !== status.fontesAtivas || !Number.isFinite(Date.parse(status.ultimaTentativa ?? ''))
    || !mapCollectionStatus(status.statusExecucao)) throw new TypeError('invalid_public_radar_status');
  const sources = status.fontes.map((source) => {
    if (!source || typeof source.id !== 'string' || typeof source.ok !== 'boolean') throw new TypeError('invalid_public_radar_source');
    return Object.freeze({
      id: source.id, name: source.nome ?? source.id, type: source.tipo ?? 'unknown', ok: source.ok,
      itemsRead: Number.isSafeInteger(source.itensLidos) ? source.itensLidos : 0,
      newItems: Number.isSafeInteger(source.itensNovos) ? source.itensNovos : 0,
      error: source.ok ? null : String(source.erro ?? 'source_error_not_reported'),
    });
  });
  const successfulSources = sources.filter((source) => source.ok).length;
  if (successfulSources !== status.fontesOk) throw new TypeError('radar_source_count_mismatch');
  const statusLabel = mapCollectionStatus(status.statusExecucao);
  const collectionStatusMatchesCounts = statusLabel === 'complete'
    ? successfulSources === status.fontesAtivas
    : statusLabel === 'partial'
      ? successfulSources > 0 && successfulSources < status.fontesAtivas
      : successfulSources === 0;
  if (!collectionStatusMatchesCounts) throw new TypeError('radar_collection_status_mismatch');
  const collectionAgeMs = now.getTime() - Date.parse(status.ultimaTentativa);
  const collectionFreshness = collectionAgeMs < 0 ? 'clock_skew'
    : collectionAgeMs <= MAX_RADAR_COLLECTION_AGE_MS ? 'fresh' : 'stale';
  return Object.freeze({
    protocol: 'WLF-RADAR-SNAPSHOT/1', source: sourceUrl, freshness: 'live_public_site_status_fetch',
    status: statusLabel, retrievedAt, collectionFreshness, collectionAgeMs,
    lastAttemptAt: status.ultimaTentativa,
    lastCompleteCollectionAt: status.ultimaExecucaoOk ?? null,
    lastPartialCollectionAt: status.ultimaExecucaoParcial ?? null,
    collectionStatus: statusLabel, activeSources: status.fontesAtivas, successfulSources,
    failedSourceIds: Object.freeze(sources.filter((source) => !source.ok).map((source) => source.id)),
    uniqueItemsInIndex: Number.isSafeInteger(status.itensDeduplicados) ? status.itensDeduplicados : null,
    newItemsLastCollection: Number.isSafeInteger(status.totalNovos) ? status.totalNovos : null,
    sources: Object.freeze(sources), nextScheduledCollectionAt: nextCollection(now),
    schedule: '17 * * * * UTC', externalGeneration: status.geracaoExterna === true,
    modelCalls: 0, paidSpendUsd: 0,
  });
}

/**
 * Reads the current public site's generated status document on every request.
 * No bundled JSON fallback is allowed: an origin failure stays visibly unavailable.
 */
/** @param {{ now?: Date, fetchImpl?: typeof fetch, siteUrl?: string }} options */
export async function fetchRadarSnapshot({ now, fetchImpl = fetch, siteUrl = PUBLIC_SITE_URL } = {}) {
  const requestStartedAt = now ?? new Date();
  const sourceUrl = new URL('/radar-status.json', siteUrl).toString();
  const requestUrl = new URL(sourceUrl);
  requestUrl.searchParams.set('_wlf_refresh', String(requestStartedAt.getTime()));
  try {
    const response = await fetchImpl(requestUrl.toString(), {
      method: 'GET', headers: { accept: 'application/json' }, cache: 'no-store', redirect: 'follow',
    });
    const observedAt = now ?? new Date();
    if (!response?.ok) return unavailableSnapshot({ now: observedAt, sourceUrl, reason: 'public_site_status_http_error' });
    const status = await response.json();
    return buildRadarSnapshot(status, { now: observedAt, retrievedAt: observedAt.toISOString(), sourceUrl });
  } catch {
    const observedAt = now ?? new Date();
    return unavailableSnapshot({ now: observedAt, sourceUrl });
  }
}
