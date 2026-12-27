import { fetchWithRetry } from '../scripts/public-smoke-http.mjs';
import { validatePublicRadarStatus } from '../radar/lib/public-status.mjs';

const BASE = (process.env.SITE_BASE_URL || 'https://wlfsolucoesfiscais.online').replace(/\/+$/, '');

const statusUrl = new URL('/radar-status.json', BASE);
statusUrl.searchParams.set('_wlf_smoke', String(Date.now()));
const statusResponse = await fetchWithRetry(statusUrl, (attempt) => ({
  headers: { accept: 'application/json', 'cache-control': 'no-cache', 'x-smoke-attempt': String(attempt) },
  cache: 'no-store',
  redirect: 'follow',
  signal: AbortSignal.timeout(20_000),
}), { attempts: 3, baseDelayMs: 500 });
if (!statusResponse.ok) throw new Error('radar_status_http_' + statusResponse.status);
const status = await statusResponse.json();
const evidence = validatePublicRadarStatus(status);

const pageUrl = new URL('/radar-tributario/', BASE);
const pageResponse = await fetchWithRetry(pageUrl, (attempt) => ({
  headers: { accept: 'text/html', 'cache-control': 'no-cache', 'x-smoke-attempt': String(attempt) },
  cache: 'no-store',
  redirect: 'follow',
  signal: AbortSignal.timeout(20_000),
}), { attempts: 3, baseDelayMs: 500 });
if (!pageResponse.ok) throw new Error('radar_page_http_' + pageResponse.status);
const page = await pageResponse.text();
if (!page.includes('WLF Radar Tributário') || !page.includes('Última coleta editorial concluída')) {
  throw new Error('radar_public_page_missing_live_status_marker');
}

console.log(JSON.stringify({
  result: 'passed',
  checkedAt: new Date().toISOString(),
  endpoint: statusResponse.url,
  page: pageResponse.url,
  ...evidence,
}, null, 2));
