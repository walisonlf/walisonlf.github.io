// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePreviewOrigin,
  isCloudflareAccessLogin,
  runPreviewRemoteSmoke,
} from '../scripts/wlf-ai-os/preview-remote-smoke.mjs';
import { parseWranglerRows, resolveDatabaseId } from '../scripts/wlf-ai-os/preview-d1-readonly-smoke.mjs';

test('preview remote smoke accepts only the exact HTTPS worker origin', () => {
  assert.equal(
    validatePreviewOrigin('https://wlf-ai-os-admin-preview.example-account.workers.dev')?.hostname,
    'wlf-ai-os-admin-preview.example-account.workers.dev',
  );
  for (const value of [
    'http://wlf-ai-os-admin-preview.example-account.workers.dev',
    'https://wlf-assistente-fiscal.example-account.workers.dev',
    'https://wlf-ai-os-admin-preview.example-account.workers.dev.evil.invalid',
    'https://user:pass@wlf-ai-os-admin-preview.example-account.workers.dev',
    'https://wlf-ai-os-admin-preview.example-account.workers.dev/path',
    'https://wlf-ai-os-admin-preview.example-account.workers.dev/?token=secret',
  ]) assert.equal(validatePreviewOrigin(value), null);
});

test('only a Cloudflare Access login redirect counts as an Access gate', () => {
  const origin = new URL('https://wlf-ai-os-admin-preview.example-account.workers.dev');
  const access = new Response(null, {
    status: 302,
    headers: { location: 'https://team.cloudflareaccess.com/cdn-cgi/access/login/app?state=opaque' },
  });
  assert.equal(isCloudflareAccessLogin(access, origin), true);
  assert.equal(isCloudflareAccessLogin(new Response(null, { status: 401 }), origin), false);
  assert.equal(isCloudflareAccessLogin(new Response(null, {
    status: 302, headers: { location: 'https://evil.invalid/login' },
  }), origin), false);
});

test('remote smoke uses GET only and requires Access to block anonymous and forged identity requests', async () => {
  const requests = [];
  const report = await runPreviewRemoteSmoke({
    origin: 'https://wlf-ai-os-admin-preview.example-account.workers.dev',
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), method: init.method, headers: init.headers });
      return new Response(null, {
        status: 302,
        headers: { location: 'https://team.cloudflareaccess.com/cdn-cgi/access/login/app' },
      });
    },
  });
  assert.equal(report.passed, 3);
  assert.equal(report.failed, 0);
  assert.equal(report.ownerSessionVerified, false);
  assert.equal(report.writesPerformed, false);
  assert.equal(report.workerPostRequests, 0);
  assert.equal(requests.length, 3);
  assert.ok(requests.every((request) => request.method === 'GET'));
  assert.ok(requests.every((request) => request.url.includes('/api/agent-memory')));
  assert.equal(requests[1].headers['Cf-Access-Authenticated-User-Email'], 'walison-owner-forged@example.invalid');
});

test('remote smoke does not treat a Worker-level 401 or an exposed 200 as Cloudflare Access', async () => {
  for (const status of [200, 401, 403]) {
    const report = await runPreviewRemoteSmoke({
      origin: 'https://wlf-ai-os-admin-preview.example-account.workers.dev',
      fetchImpl: async () => new Response('not an Access login redirect', { status }),
    });
    assert.equal(report.failed, 3);
    assert.equal(report.passed, 0);
  }
});

test('Wrangler JSON parser extracts only structured query rows and rejects invalid output', () => {
  assert.deepEqual(parseWranglerRows(JSON.stringify([
    { success: true, results: [{ name: '0001_init' }, { name: '0002_next' }] },
  ])), [{ name: '0001_init' }, { name: '0002_next' }]);
  assert.deepEqual(parseWranglerRows(JSON.stringify({ success: true, results: [] })), []);
  assert.throws(() => parseWranglerRows('not-json'), /remote_d1_json_invalid/);
  assert.throws(() => parseWranglerRows(JSON.stringify({ success: false, results: [] })), /remote_d1_query_unsuccessful/);
});


test('D1 API failures report only HTTP status and numeric error codes', async () => {
  await assert.rejects(
    () => resolveDatabaseId('account-id', 'never-print-this-token', async () => new Response(
      JSON.stringify({ success: false, errors: [{ code: 10000, message: 'private API diagnostic' }] }),
      { status: 403, headers: { 'content-type': 'application/json' } },
    )),
    (error) => {
      assert.match(error.message, /remote_d1_database_lookup_http_403_codes_10000/);
      assert.doesNotMatch(error.message, /never-print-this-token|private API diagnostic/);
      return true;
    },
  );
});
