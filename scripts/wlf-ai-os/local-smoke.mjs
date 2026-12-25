import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const host = '127.0.0.1';
const port = Number(process.env.WLF_AI_OS_SMOKE_PORT ?? 18787);
const origin = `http://${host}:${port}`;
const config = 'wrangler.wlf-ai-os.local.example.toml';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

let output = '';
const append = (chunk) => {
  output = (output + chunk.toString()).slice(-12000);
};

const child = spawn(npx, [
  '--yes',
  'wrangler@4',
  'dev',
  '--local',
  '--config',
  config,
  '--ip',
  host,
  '--port',
  String(port),
], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, NO_COLOR: '1' },
});

child.stdout.on('data', append);
child.stderr.on('data', append);

let closed = false;
child.once('exit', () => { closed = true; });

async function stopServer() {
  if (closed || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 4000)),
  ]);
  if (!closed && child.exitCode === null) child.kill('SIGKILL');
}

async function fetchWithRetry(path, options = {}) {
  const deadline = Date.now() + 45_000;
  let lastError;
  while (Date.now() < deadline) {
    if (closed || child.exitCode !== null) {
      throw new Error(`Wrangler encerrou antes de responder.\n${output}`);
    }
    try {
      return await fetch(`${origin}${path}`, {
        ...options,
        signal: AbortSignal.timeout(5_000),
      });
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  throw new Error(`Worker local não iniciou a tempo: ${lastError?.message ?? 'timeout'}\n${output}`);
}

try {
  const sessionResponse = await fetchWithRetry('/api/session');
  assert.equal(sessionResponse.status, 200, 'Access local deve autenticar o proprietário simulado');
  const session = await sessionResponse.json();
  assert.deepEqual(session, {
    app: 'WLF AI OS',
    authenticated: true,
    actor: 'owner',
    capabilities: ['dashboard.read'],
  });

  const dashboard = await fetchWithRetry('/');
  assert.equal(dashboard.status, 200);
  assert.match(dashboard.headers.get('content-type') ?? '', /text\/html/);
  const html = await dashboard.text();
  assert.match(html, /Central de Operações/);
  assert.match(html, /noindex, nofollow, noarchive/);
  assert.equal(dashboard.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal(dashboard.headers.get('x-frame-options'), 'DENY');

  const agentsResponse = await fetchWithRetry('/api/agents');
  assert.equal(agentsResponse.status, 200);
  const { agents } = await agentsResponse.json();
  assert.equal(agents.length, 9);
  assert.ok(agents.every((agent) => agent.status === 'registered_not_running'));
  assert.ok(agents.every((agent) => agent.mayApprove === false));

  const cssResponse = await fetchWithRetry('/app.css');
  assert.equal(cssResponse.status, 200);
  assert.match(cssResponse.headers.get('content-type') ?? '', /text\/css/);

  const jsResponse = await fetchWithRetry('/app.js');
  assert.equal(jsResponse.status, 200);
  assert.match(jsResponse.headers.get('content-type') ?? '', /javascript/);

  const mutation = await fetchWithRetry('/api/session', { method: 'POST' });
  assert.equal(mutation.status, 405);

  const unknown = await fetchWithRetry('/api/not-found');
  assert.equal(unknown.status, 404);

  console.log('WLF AI OS local Access smoke: 8 checks passed.');
  console.log('- Owner identity simulated by Wrangler, session minimal, dashboard private headers.');
  console.log('- Nine registered agents are read-only, none can approve or execute.');
  console.log('- HTML/CSS/JS delivery, mutation rejection and unknown-route rejection.');
} catch (error) {
  console.error(error?.stack ?? String(error));
  console.error(output);
  process.exitCode = 1;
} finally {
  await stopServer();
}
