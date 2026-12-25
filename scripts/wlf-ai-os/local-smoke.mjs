import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const host = '127.0.0.1';
const port = Number(process.env.WLF_AI_OS_SMOKE_PORT ?? 18787);
const origin = `http://${host}:${port}`;
const config = 'wrangler.wlf-ai-os.local.example.toml';
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

let output = '';
let closed = false;
let spawnError = null;
const append = (chunk) => {
  output = (output + chunk.toString()).slice(-12000);
};

const child = spawn(npx, [
  '--yes', 'wrangler@4', 'dev', '--local',
  '--config', config,
  '--ip', host,
  '--port', String(port),
], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, NO_COLOR: '1' },
  detached: process.platform !== 'win32',
});

child.stdout.on('data', append);
child.stderr.on('data', append);
child.once('error', (error) => {
  spawnError = error;
  closed = true;
});
child.once('exit', () => { closed = true; });

function signalProcessTree(signal) {
  if (child.pid === undefined) return;
  try {
    if (process.platform === 'win32') child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch (error) {
    if (error?.code !== 'ESRCH') throw error;
  }
}

async function stopServer() {
  if (closed || child.exitCode !== null || child.pid === undefined) return;
  signalProcessTree('SIGTERM');
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  if (!closed && child.exitCode === null) {
    signalProcessTree('SIGKILL');
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  }
}

async function fetchWithRetry(path, options = {}) {
  const deadline = Date.now() + 30_000;
  let lastError;
  while (Date.now() < deadline) {
    if (closed || child.exitCode !== null || spawnError) {
      throw new Error(`Wrangler encerrou antes de responder: ${spawnError?.message ?? child.exitCode}.\n${output}`);
    }
    try {
      return await fetch(`${origin}${path}`, {
        ...options,
        signal: AbortSignal.timeout(3_000),
      });
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`Worker local não iniciou em 30 segundos: ${lastError?.message ?? 'timeout'}\n${output}`);
}

async function runChecks() {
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
}

const timeout = setTimeout(() => {
  console.error('WLF AI OS local Access smoke excedeu 50 segundos.');
  process.exitCode = 1;
  signalProcessTree('SIGKILL');
}, 50_000);

try {
  await runChecks();
  console.log('WLF AI OS local Access smoke: 8 checks passed.');
  console.log('- Owner identity simulated by Wrangler; minimal owner session; private dashboard headers.');
  console.log('- Nine registered agents are read-only; none can approve or execute.');
  console.log('- HTML/CSS/JS delivery; mutation and unknown-route rejection.');
} catch (error) {
  console.error(error?.stack ?? String(error));
  console.error(output);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  await stopServer();
}
