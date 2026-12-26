const raw = process.env.WLF_PREVIEW_URL;
if (!raw) {
  process.stderr.write('Defina WLF_PREVIEW_URL com a URL workers.dev do preview protegido.\\n');
  process.exitCode = 2;
} else {
  let base;
  try { base = new URL(raw); } catch { base = null; }
  if (!base || base.protocol !== 'https:' || !base.hostname.endsWith('.workers.dev')
    || !base.hostname.includes('wlf-ai-os-admin-preview') || base.username || base.password) {
    process.stderr.write('URL recusada: use exclusivamente o Worker wlf-ai-os-admin-preview em workers.dev.\\n');
    process.exitCode = 2;
  } else {
    const cases = [
      { id: 'anonymous', headers: {} },
      { id: 'forged_owner_header', headers: { 'Cf-Access-Authenticated-User-Email': 'walison-owner-forged@example.invalid' } },
      { id: 'wrong_identity_header', headers: { 'Cf-Access-Authenticated-User-Email': 'other-user@example.invalid' } },
    ];
    const results = [];
    for (const item of cases) {
      const response = await fetch(new URL('/api/health', base), {
        method: 'GET', redirect: 'manual', headers: item.headers,
      });
      const blocked = [301,302,303,307,308,401,403].includes(response.status);
      results.push({ id: item.id, status: response.status, blocked });
      await response.body?.cancel();
    }
    const report = {
      protocol: 'WLF-PREVIEW-REMOTE-ADVERSARIAL/1',
      target: base.hostname,
      cases: results,
      passed: results.filter((item) => item.blocked).length,
      failed: results.filter((item) => !item.blocked).length,
      ownerSessionVerified: false,
      nonceReplayTestedRemotely: false,
      concurrentConsumptionTestedRemotely: false,
      rollbackTestedRemotely: false,
      writesPerformed: false,
      secretsUsed: false,
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\\n');
    if (report.failed) process.exitCode = 1;
  }
}
