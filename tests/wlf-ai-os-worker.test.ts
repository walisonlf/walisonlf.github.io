import assert from 'node:assert/strict';
import testCase from 'node:test';
import adminWorker from '../wlf-ai-os/worker.mjs';

const ownerContext = (email = 'owner@example.com') => ({
  access: {
    getIdentity: async () => ({ email }),
  },
});
const ownerEnv = (assets = { fetch: async () => new Response('<html>private</html>', {
  headers: { 'content-type': 'text/html' },
}) }) => ({
  WLF_OWNER_EMAIL: 'owner@example.com',
  ASSETS: assets,
});

testCase('admin worker fails closed when Cloudflare Access identity is absent', async () => {
  let assetFetches = 0;
  const env = ownerEnv({ fetch: async () => { assetFetches += 1; return new Response('private'); } });

  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/'),
    env,
    {},
  );

  assert.equal(response.status, 401);
  assert.equal(assetFetches, 0);
  assert.deepEqual(await response.json().then((value) => value.error), 'owner_access_required');
});

testCase('admin worker fails closed for a valid Access identity that is not the owner', async () => {
  let assetFetches = 0;
  const env = ownerEnv({ fetch: async () => { assetFetches += 1; return new Response('private'); } });

  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/'),
    env,
    ownerContext('someone-else@example.com'),
  );

  assert.equal(response.status, 401);
  assert.equal(assetFetches, 0);
});

testCase('admin worker serves static assets only after owner authentication', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/'),
    ownerEnv(),
    ownerContext(),
  );

  assert.equal(response.status, 200);
  assert.match(await response.text(), /private/);
  assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal(response.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), true);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
});

testCase('session API exposes a minimal owner role and no personal email', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/session'),
    ownerEnv(),
    ownerContext(),
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.authenticated, true);
  assert.equal(body.actor, 'owner');
  assert.deepEqual(body.capabilities, ['dashboard.read']);
  assert.equal('email' in body, false);
  assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
});

testCase('health endpoint reports integrations disabled rather than pretending to be live', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/health'),
    ownerEnv(),
    ownerContext(),
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'shell_ready');
  assert.equal(body.integrations.database, 'not_provisioned');
  assert.equal(body.integrations.queue, 'not_connected');
  assert.equal(body.integrations.model, 'not_enabled');
  assert.equal(body.externalActionsEnabled, false);
});

testCase('admin worker returns 404 for unknown APIs and 405 for mutations', async () => {
  const unknown = await adminWorker.fetch(
    new Request('https://admin.example.test/api/unknown'),
    ownerEnv(),
    ownerContext(),
  );
  const mutation = await adminWorker.fetch(
    new Request('https://admin.example.test/api/session', { method: 'POST' }),
    ownerEnv(),
    ownerContext(),
  );

  assert.equal(unknown.status, 404);
  assert.equal(mutation.status, 405);
});

testCase('admin worker fails closed when owner configuration is missing or Access lookup throws', async () => {
  const missingOwner = await adminWorker.fetch(
    new Request('https://admin.example.test/'),
    { ASSETS: { fetch: async () => new Response('private') } },
    ownerContext(),
  );
  const brokenAccess = await adminWorker.fetch(
    new Request('https://admin.example.test/'),
    ownerEnv(),
    { access: { getIdentity: async () => { throw new Error('unavailable'); } } },
  );

  assert.equal(missingOwner.status, 401);
  assert.equal(brokenAccess.status, 401);
});

testCase('admin shell contains no customer-data or destructive action controls', async () => {
  const [html, js] = await Promise.all([
    import('node:fs/promises').then(({ readFile }) => readFile(new URL('../wlf-ai-os/admin/index.html', import.meta.url), 'utf8')),
    import('node:fs/promises').then(({ readFile }) => readFile(new URL('../wlf-ai-os/admin/app.js', import.meta.url), 'utf8')),
  ]);

  assert.match(html, /noindex, nofollow, noarchive/);
  assert.match(html, /Nenhuma tarefa real, aprovação, publicação/i);
  assert.doesNotMatch(html, /\\bcpf\\b|\\bcnpj\\b|\\bxml\\b|\\bsped\\b/i);
  assert.match(html, /Sem dados de clientes nesta versão/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie/i);
});

testCase('separate admin Worker config stays private and executes auth before static assets', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../wrangler.wlf-ai-os.toml', import.meta.url), 'utf8');

  assert.match(config, /workers_dev\s*=\s*false/);
  assert.match(config, /run_worker_first\s*=\s*true/);
  assert.match(config, /binding\s*=\s*"ASSETS"/);
  assert.doesNotMatch(config, /\[\[d1_databases\]\]|routes\s*=|WLF_OWNER_EMAIL/);
});
