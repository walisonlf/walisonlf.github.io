import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const raw = process.env.WLF_PREVIEW_URL;
const EXPECTED_WORKER = 'wlf-ai-os-admin-preview';

export function validatePreviewOrigin(value) {
  let base;
  try { base = new URL(value); } catch { return null; }
  const validHost = new RegExp('^' + EXPECTED_WORKER + '\\.[a-z0-9-]+\\.workers\\.dev$').test(base.hostname);
  if (base.protocol !== 'https:' || !validHost || base.username || base.password
    || (base.port && base.port !== '443') || (base.pathname !== '/' && base.pathname !== '')
    || base.search || base.hash) return null;
  return base;
}

/** Only a Cloudflare Access login redirect proves the edge Access gate. */
export function isCloudflareAccessLogin(response, origin) {
  const status = Number(response?.status);
  if (![301, 302, 303, 307, 308].includes(status)) return false;
  const location = response.headers?.get?.('location');
  if (!location) return false;
  try {
    const target = new URL(location, origin);
    const accessLoginPath = target.pathname.includes('/cdn-cgi/access/login/');
    const accessHost = target.hostname === origin.hostname
      || target.hostname.endsWith('.cloudflareaccess.com');
    return accessLoginPath && accessHost;
  } catch {
    return false;
  }
}

export async function runPreviewRemoteSmoke({ origin, fetchImpl = fetch } = {}) {
  const base = validatePreviewOrigin(String(origin ?? ''));
  if (!base) throw new Error('preview_origin_invalid');

  const cases = [
    { id: 'anonymous_agent_memory', headers: {} },
    { id: 'forged_owner_identity_header', headers: {
      'Cf-Access-Authenticated-User-Email': 'walison-owner-forged@example.invalid',
    } },
    { id: 'invalid_limit_agent_memory', path: '/api/agent-memory?limit=51', headers: {} },
  ];
  const results = [];
  for (const item of cases) {
    const response = await fetchImpl(new URL(item.path ?? '/api/agent-memory', base), {
      method: 'GET',
      redirect: 'manual',
      headers: item.headers,
    });
    const accessGate = isCloudflareAccessLogin(response, base);
    results.push({ id: item.id, status: response.status, accessGate });
    try { await response.body?.cancel(); } catch {}
  }

  const report = {
    protocol: 'WLF-PREVIEW-REMOTE-ACCESS/3',
    target: base.hostname,
    endpoint: '/api/agent-memory',
    cases: results,
    passed: results.filter((item) => item.accessGate).length,
    failed: results.filter((item) => !item.accessGate).length,
    ownerSessionVerified: false,
    authenticatedReadOnlyEvidence: 'unavailable_without_an_existing_cloudflare_access_session_or_service_token',
    writesPerformed: false,
    workerPostRequests: 0,
    credentialsSent: false,
  };
  return Object.freeze(report);
}

async function main() {
  if (!raw) {
    process.stderr.write('WLF_PREVIEW_URL não foi resolvida; smoke remoto bloqueado.\n');
    process.exitCode = 2;
    return;
  }
  try {
    const report = await runPreviewRemoteSmoke({ origin: raw });
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    if (report.failed > 0) process.exitCode = 1;
  } catch (error) {
    process.stderr.write('Smoke remoto interrompido: ' + error.message + '\n');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
