import { fetchWithRetry } from '../scripts/public-smoke-http.mjs';

const BASE = (process.env.SITE_BASE_URL || 'https://wlfsolucoesfiscais.online').replace(/\\/+$/, '');
const MAX_RADAR_AGE_MS = 4 * 60 * 60 * 1000;

export function validatePublicRadarStatus(status, now = new Date()) {
  if (!status || status.versao !== 1 || status.statusExecucao !== 'completa'
    || !Array.isArray(status.fontes) || !Number.isSafeInteger(status.fontesAtivas)
    || status.fontesAtivas !== status.fontes.length || status.fontesAtivas < 1
    || !Number.isSafeInteger(status.fontesOk) || status.fontesOk !== status.fontesAtivas
    || status.fontes.some((source) => source.ok !== true)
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

const statusUrl = new URL('/radar-status.json', BASE);
statusUrl.searchParams.set('_wlf_smoke', String(Date.now()));
const statusResponse = await fetchWithRetry(statusUrl, {
  headers: { accept: 'application/json', 'cache-control': 'no-cache' },
  cache: 'no-store',
  redirect: 'follow',
  signal: AbortSignal.timeout(20_000),
}, { attempts: 3, baseDelayMs: 500 });
if (!statusResponse.ok) throw new Error('radar_status_http_' + statusResponse.status);
const status = await statusResponse.json();
const evidence = validatePublicRadarStatus(status);

const pageUrl = new URL('/radar-tributario/', BASE);
const pageResponse = await fetchWithRetry(pageUrl, {
  headers: { accept: 'text/html', 'cache-control': 'no-cache' },
  cache: 'no-store',
  redirect: 'follow',
  signal: AbortSignal.timeout(20_000),
}, { attempts: 3, baseDelayMs: 500 });
if (!pageResponse.ok) throw new Error('radar_page_http_' + pageResponse.status);
const page = await pageResponse.text();
if (!page.includes('WLF Radar Tributário') || !page.includes('Última coleta integral')) {
  throw new Error('radar_public_page_missing_live_status_marker');
}

console.log(JSON.stringify({
  result: 'passed',
  checkedAt: new Date().toISOString(),
  endpoint: statusResponse.url,
  page: pageResponse.url,
  ...evidence,
}, null, 2));
