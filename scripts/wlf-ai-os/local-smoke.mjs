import assert from 'node:assert/strict';

const origin = process.env.WLF_AI_OS_SMOKE_ORIGIN ?? 'http://127.0.0.1:18787';

async function request(path, options = {}) {
  const response = await fetch(`${origin}${path}`, {
    ...options,
    signal: AbortSignal.timeout(4_000),
  });
  return response;
}

async function waitForServer() {
  const deadline = Date.now() + 25_000;
  let lastError;
  while (Date.now() < deadline) {
    try {
      return await request('/api/session');
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  throw new Error(`Worker local não iniciou em 25 segundos: ${lastError?.message ?? 'timeout'}`);
}

const sessionResponse = await waitForServer();
assert.equal(sessionResponse.status, 200, 'Access local deve autenticar o proprietário simulado');
const session = await sessionResponse.json();
assert.deepEqual(session, {
  app: 'WLF AI OS',
  authenticated: true,
  actor: 'owner',
  capabilities: ['dashboard.read'],
});

const dashboard = await request('/');
assert.equal(dashboard.status, 200);
assert.match(dashboard.headers.get('content-type') ?? '', /text\/html/);
const html = await dashboard.text();
assert.match(html, /Central de Operações/);
assert.match(html, /noindex, nofollow, noarchive/);
assert.equal(dashboard.headers.get('cache-control'), 'private, no-store, max-age=0');
assert.equal(dashboard.headers.get('x-frame-options'), 'DENY');

const agentsResponse = await request('/api/agents');
assert.equal(agentsResponse.status, 200);
const { agents, diagnostics: agentGovernance } = await agentsResponse.json();
assert.equal(agents.length, 9);
assert.ok(agents.every((agent) => agent.status === 'registered_not_observed'));
assert.ok(agents.every((agent) => agent.mayApprove === false));
assert.equal(agentGovernance.status, 'valid');
assert.equal(agentGovernance.executionState, 'not_observed');

const healthResponse = await request('/api/health');
assert.equal(healthResponse.status, 200);
const health = await healthResponse.json();
assert.equal(health.agents.executing, false); // Legacy compatibility; not runtime telemetry.
assert.equal(health.agents.executionState, 'not_observed');
assert.equal(health.agents.executionObserved, false);
assert.equal(health.diagnostics.version, 'WLF-HEALTH/1.1');
assert.equal(health.diagnostics.status, 'degraded');
assert.equal(health.diagnostics.worker.state, 'responding_for_this_request');
assert.equal(health.diagnostics.audit.state, 'not_observed');
assert.equal(health.diagnostics.audit.scope, 'preview_worker');
assert.equal(health.diagnostics.remoteWrites, false);
assert.equal(health.diagnostics.executionObserved, false);
assert.equal(health.diagnostics.remoteDatabaseUsed, false);

const cssResponse = await request('/app.css');
assert.equal(cssResponse.status, 200);
assert.match(cssResponse.headers.get('content-type') ?? '', /text\/css/);

const jsResponse = await request('/app.js');
assert.equal(jsResponse.status, 200);
assert.match(jsResponse.headers.get('content-type') ?? '', /javascript/);

const mutation = await request('/api/session', { method: 'POST' });
assert.equal(mutation.status, 405);

const unknown = await request('/api/not-found');
assert.equal(unknown.status, 404);

console.log('WLF AI OS local Access smoke: 9 checks passed.');
console.log('- Wrangler simulated Access identity and minimal owner session.');
console.log('- Protected dashboard, nine registered/unobserved agents, explicit health snapshot and CSS/JS delivery.');
console.log('- Mutations and unknown routes are rejected.');
