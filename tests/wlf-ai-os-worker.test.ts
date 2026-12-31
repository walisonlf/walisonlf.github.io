import assert from 'node:assert/strict';
import testCase from 'node:test';
import adminWorker from '../wlf-ai-os/worker.mjs';
import { validateGoalMeasurement } from '../wlf-ai-os/governance-storage.mjs';
import RADAR_STATUS from '../src/data/radar-status.json' with { type: 'json' };

// Fixture determinística de coleta completa: o snapshot real pode estar
// parcial (fonte fora do ar) e isso não pode quebrar teste nem deploy.
const RADAR_STATUS_COMPLETO = {
  ...RADAR_STATUS,
  statusExecucao: 'completa',
  fontesOk: RADAR_STATUS.fontesAtivas,
  fontesFalhas: [],
  fontes: RADAR_STATUS.fontes.map((fonte) => ({ ...fonte, ok: true, erro: null })),
};

const ownerContext = (email = 'owner@example.com') => ({
  access: { getIdentity: async () => ({ email }) },
});
const ownerEnv = () => ({
  WLF_OWNER_EMAIL: 'owner@example.com',
  WLF_RADAR_FETCH: async () => {
    // Fixture de regressão com timestamp fresco; produção sempre consulta o endpoint público.
    const collectedAt = new Date().toISOString();
    return Response.json({ ...RADAR_STATUS_COMPLETO, ultimaTentativa: collectedAt, ultimaExecucaoOk: collectedAt });
  },
});

testCase('admin worker fails closed when Cloudflare Access identity is absent', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/'), ownerEnv(), {},
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, 'owner_access_required');
});

testCase('spoofed Access identity headers cannot replace ctx.access authentication', async () => {
  const request = new Request('https://admin.example.test/', {
    headers: {
      'Cf-Access-Authenticated-User-Email': 'owner@example.com',
      'X-Forwarded-Email': 'owner@example.com',
    },
  });
  const response = await adminWorker.fetch(request, ownerEnv(), {});

  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, 'owner_access_required');
});

testCase('admin worker fails closed for an authenticated identity that is not the owner', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/'), ownerEnv(), ownerContext('other@example.com'),
  );
  assert.equal(response.status, 401);
});

testCase('admin worker authenticates before serving the dashboard HTML', async () => {
  const denied = await adminWorker.fetch(new Request('https://admin.example.test/'), ownerEnv(), {});
  const allowed = await adminWorker.fetch(new Request('https://admin.example.test/'), ownerEnv(), ownerContext());
  assert.equal(denied.status, 401);
  assert.equal(allowed.status, 200);
  assert.match(await allowed.text(), /Central de Operações/);
  assert.equal(allowed.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal(allowed.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), true);
  assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(allowed.headers.get('x-frame-options'), 'DENY');
});

testCase('every dashboard asset is returned with security headers', async () => {
  for (const [path, contentType] of [
    ['/app.css', 'text/css; charset=utf-8'],
    ['/app.js', 'application/javascript; charset=utf-8'],
  ]) {
    const response = await adminWorker.fetch(
      new Request(`https://admin.example.test${path}`),
      ownerEnv(),
      ownerContext(),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), contentType);
    assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
    assert.equal(response.headers.get('content-security-policy')?.includes("default-src 'self'"), true);
  }
});

testCase('session API exposes only the owner role and no personal email', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/session'), ownerEnv(), ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.authenticated, true);
  assert.equal(body.actor, 'owner');
  assert.deepEqual(body.capabilities, ['dashboard.read']);
  assert.equal('email' in body, false);
});

testCase('health endpoint distinguishes the read-only Radar collector from persisted agent-cycle evidence', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/health'), ownerEnv(), ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.status, 'shell_ready');
  assert.equal(body.integrations.database, 'not_bound');
  assert.equal(body.integrations.queue, 'not_connected');
  assert.equal(body.integrations.model, 'not_enabled');
  assert.equal(body.externalActionsEnabled, false);
  assert.equal(body.agents.registered, 9);
  assert.equal(body.agents.executing, false); // Legacy compatibility field; see executionState below.
  assert.equal(body.agents.executionState, 'not_observed');
  assert.equal(body.agents.executionObserved, false);
  assert.equal(body.agents.canApprove, false);
  assert.equal(body.diagnostics.status, 'degraded');
  assert.equal(body.diagnostics.readOnly, true);
  assert.equal(body.diagnostics.executionStarted, false);
  assert.equal(body.diagnostics.executionObserved, false);
  assert.equal(body.diagnostics.remoteDatabaseUsed, false);
  assert.equal(body.diagnostics.remoteWrites, false);
  assert.equal(body.diagnostics.worker.state, 'responding_for_this_request');
  assert.equal(body.diagnostics.worker.scope, 'current_authenticated_preview_request');
  assert.equal(body.diagnostics.integrations.queue.state, 'not_connected');
  assert.equal(body.diagnostics.integrations.database.state, 'not_bound');
  assert.equal(body.integrations.radar, 'read_only_snapshot_available');
  assert.equal(body.diagnostics.integrations.radar.state, 'read_only_snapshot_available');
  assert.equal(body.diagnostics.integrations.radar.source, 'live_public_site_status_endpoint');
  assert.equal(body.diagnostics.radarCollector.state, 'read_only_snapshot_available');
  assert.equal(body.runtime.radarAgent.activated, false);
  assert.equal(body.runtime.radarAgent.internalCycleAuthorized, true);
  assert.equal(body.runtime.radarAgent.cycleObserved, false);
  assert.equal(body.runtime.radarAgent.cycleStatus, 'not_observed');
  assert.equal(body.runtime.radarAgent.taskExecutorEnabled, false);
  assert.equal(body.runtime.radarAgent.executionHistoryPersisted, false);
  assert.equal(body.agents.cycleLedger.valid, false);
  assert.equal(body.agents.cycleConfiguration.enabled, false);
  assert.equal(body.runtime.agentCycles.ledger.valid, false);
  assert.equal(body.runtime.radarAgent.executionObserved, false);
  assert.equal(body.diagnostics.integrations.model.state, 'not_enabled');
  assert.equal(body.diagnostics.audit.state, 'not_observed');
  assert.equal(body.diagnostics.audit.source, 'unavailable');
  assert.equal(body.diagnostics.audit.scope, 'preview_worker');
  assert.equal(body.diagnostics.agentGovernance.status, 'valid');
  assert.equal(body.diagnostics.agentGovernance.executionState, 'not_observed');
  assert.equal(body.diagnostics.agentCycles.recordsObserved, 0);
  assert.equal(body.diagnostics.executionObserved, false);
  assert.equal(body.runtime.database.state, 'not_bound');
  assert.equal(body.diagnostics.version, 'WLF-HEALTH/1.1');
  assert.equal(body.runtime.modelProvider.state, 'disabled');
  assert.equal(body.runtime.modelProvider.routerEnabled, false);
  assert.equal(body.runtime.modelProvider.providerAuthorized, false);
  assert.equal(body.runtime.modelProvider.externalFallback, false);
  assert.equal(body.runtime.modelProvider.paidSpendUsd, 0);
  assert.equal(body.runtime.agentEvidence.registered.count, 9);
  assert.equal(body.runtime.agentEvidence.modelReasoning.state, 'not_verified');
  assert.equal(body.runtime.agentEvidence.tools.state, 'not_supported_by_model_protocol');
  assert.equal(body.runtime.agentEvidence.businessTasks.state, 'not_verified');
  assert.equal(body.diagnostics.checks.length, 10);
  assert.equal(body.runtime.release.id, 'WLF-ADMIN-WORKER/2026.12.27.3');
  assert.equal(body.runtime.release.version, 'WLF-ADMIN-WORKER/2026.12.27.3');
  assert.equal(body.runtime.release.environment, 'preview_expected');
  assert.equal(body.runtime.release.scope, 'admin_worker_source');
  assert.ok(body.runtime.radarSnapshot && Array.isArray(body.runtime.radarSnapshot.sources));
  assert.equal(body.runtime.radarSnapshot.source, 'https://wlfsolucoesfiscais.online/radar-status.json');
  assert.equal(body.runtime.radarSnapshot.freshness, 'live_public_site_status_fetch');
  assert.equal(body.runtime.radarAgent.activated, false);
  assert.equal(body.diagnostics.radarCollector.state, 'read_only_snapshot_available');
  assert.equal(body.runtime.approvalBoundary.protocol, 'WLF-OWNER-APPROVAL/1');
  assert.equal(body.runtime.approvalBoundary.state, 'prepared_not_routed');
  assert.equal(body.runtime.approvalBoundary.nonceIssueEnabled, false);
  assert.equal(body.runtime.approvalBoundary.nonceConsumeEnabled, false);
  assert.equal(body.runtime.approvalBoundary.sensitiveHandlersEnabled, false);
  assert.equal(body.runtime.approvalBoundary.executorNonceEndpointExposed, false);
  assert.equal(body.runtime.approvalBoundary.taskReviewEndpointExposed, true);
  assert.equal(body.runtime.approvalBoundary.agentSelfApprovalAllowed, false);
  assert.equal(body.runtime.approvalBoundary.accessBoundNonce, true);
  assert.equal(body.runtime.approvalBoundary.payloadHashBound, true);
  assert.equal(body.runtime.approvalBoundary.atomicConsumeWithLeaseAuditPrepared, true);
  assert.equal(body.runtime.approvalBoundary.atomicConsumeWithLeaseAuditEnabled, false);
  assert.equal(body.runtime.approvalBoundary.executorRuntimeWired, false);
  assert.equal(body.runtime.approvalBoundary.killSwitches.executor, 'OFF');
});

testCase('agents API exposes the deterministic registry without execution or approval rights', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agents'), ownerEnv(), ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.agents.length, 9);
  const agents = body.agents as Array<{ id: string; status: string; mayApprove: boolean }>;
  assert.ok(agents.some((agent) => agent.id === 'central'));
  assert.ok(agents.some((agent) => agent.id === 'radar'));
  assert.ok(agents.some((agent) => agent.id === 'audit'));
  assert.ok(agents.every((agent) => agent.status === 'registered_not_observed'));
  assert.ok(agents.every((agent) => agent.mayApprove === false));
  assert.equal(body.diagnostics.status, 'valid');
  assert.equal(body.diagnostics.expectedAgentCount, 9);
  assert.equal(body.diagnostics.registeredAgentCount, 9);
  assert.equal(body.diagnostics.ownerIsAgent, false);
  assert.equal(body.diagnostics.agentApprovalPermissionCount, 0);
  assert.equal(body.diagnostics.humanOwnerRouteCount, 2);
  assert.equal(body.diagnostics.executionState, 'not_observed');
  assert.equal(body.runtimeExecution.observed, false);
  assert.equal(body.runtimeExecution.recordsObserved, 0);
  assert.equal(body.diagnostics.executionStarted, false);
});

testCase('agent memory API requires the owner, validates bounded filters and fails closed without verified D1', async () => {
  const denied = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory'), ownerEnv(), {},
  );
  assert.equal(denied.status, 401);

  const invalidFilter = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?agent=owner'), ownerEnv(), ownerContext(),
  );
  assert.equal(invalidFilter.status, 400);

  const duplicateFilter = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?q=radar&q=fiscal'), ownerEnv(), ownerContext(),
  );
  assert.equal(duplicateFilter.status, 400);

  const invalidLimit = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?limit=51'), ownerEnv(), ownerContext(),
  );
  assert.equal(invalidLimit.status, 400);

  const zeroLimit = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?limit=0'), ownerEnv(), ownerContext(),
  );
  assert.equal(zeroLimit.status, 400);

  const duplicateLimit = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?limit=1&limit=2'), ownerEnv(), ownerContext(),
  );
  assert.equal(duplicateLimit.status, 400);

  const unknownParameter = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?offset=1'), ownerEnv(), ownerContext(),
  );
  assert.equal(unknownParameter.status, 400);

  const unavailable = await adminWorker.fetch(
    new Request('https://admin.example.test/api/agent-memory?q=radar'), ownerEnv(), ownerContext(),
  );
  const body = await unavailable.json();
  assert.equal(unavailable.status, 503);
  assert.equal(body.memory.state, 'UNAVAILABLE');
  assert.equal(body.memory.readOnly, true);
  assert.equal(body.memory.writePerformed, false);
  assert.equal(body.executionStarted, false);
  assert.equal(body.externalEffects, false);
});

testCase('admin worker restricts methods and missing routes', async () => {
  const unknown = await adminWorker.fetch(
    new Request('https://admin.example.test/api/unknown'), ownerEnv(), ownerContext(),
  );
  const mutation = await adminWorker.fetch(
    new Request('https://admin.example.test/api/session', { method: 'POST' }), ownerEnv(), ownerContext(),
  );
  assert.equal(unknown.status, 404);
  assert.equal(mutation.status, 405);
});

testCase('admin worker fails closed when owner configuration is missing or Access lookup throws', async () => {
  const missingOwner = await adminWorker.fetch(
    new Request('https://admin.example.test/'), {}, ownerContext(),
  );
  const brokenAccess = await adminWorker.fetch(
    new Request('https://admin.example.test/'), ownerEnv(),
    { access: { getIdentity: async () => { throw new Error('unavailable'); } } },
  );
  assert.equal(missingOwner.status, 401);
  assert.equal(brokenAccess.status, 401);
});

testCase('admin UI has no destructive controls or browser-side credentials', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  assert.match(ADMIN_UI['/'].body, /noindex, nofollow, noarchive/);
  assert.match(ADMIN_UI['/'].body, /Aprovar uma tarefa não a executa/i);
  assert.match(ADMIN_UI['/'].body, /Não insira dados pessoais, documentos fiscais ou credenciais/);
  assert.doesNotMatch(ADMIN_UI['/app.js'].body, /localStorage|sessionStorage|document\.cookie/i);
});

testCase('private dashboard includes a local-only growth calculator with transparent assumptions', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;
  assert.match(html, /WLF GROWTH ENGINE/i);
  assert.match(html, /growth-target/);
  assert.match(html, /growth-capacity/);
  assert.match(html, /Cálculo local · sem salvar dados/);
  assert.match(html, /Não é previsão de vendas, lucro líquido/);
  assert.match(js, /setupGrowthCalculator/);
  assert.match(js, /Cenário calculado localmente/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie|sendCustomerMessage/i);
});

testCase('private dashboard includes a local-only MRR forecast with monthly churn transparency', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;

  assert.match(html, /Projeção de MRR/i);
  assert.match(html, /mrr-starting/);
  assert.match(html, /mrr-new/);
  assert.match(html, /mrr-churn/);
  assert.match(html, /mrr-months/);
  assert.match(html, /mrr-table-body/);
  assert.match(html, /Simulação local · sem salvar dados/);
  assert.match(js, /setupRecurringForecast/);
  assert.match(js, /monthlyChurnRate/);
  assert.ok(js.includes('const retained=round(previous*(1-churnRate));'));
  assert.ok(js.includes('const lost=round(previous-retained);'));
  assert.match(js, /Projeção calculada localmente/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document\\.cookie/);
});

testCase('private dashboard includes a local-only operating cash and break-even simulator', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;

  assert.match(html, /Resultado e ponto de equilíbrio/i);
  assert.match(html, /op-revenue/);
  assert.match(html, /op-fixed/);
  assert.match(html, /op-variable-rate/);
  assert.match(html, /op-tax-rate/);
  assert.match(html, /op-owner-draw/);
  assert.match(html, /A reserva tributária é apenas um percentual de planejamento/i);
  assert.match(js, /setupOperatingSimulator/);
  assert.ok(js.includes('const beforeDraw=round(revenue-variableCosts-taxReserve-fixed);'));
  assert.ok(js.includes('const revenueForDraw=round((fixed+ownerDraw)/contributionRate);'));
  assert.match(js, /Cenário calculado localmente/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document\\.cookie/i);
});

testCase('private dashboard includes local-only Sales Intelligence qualification without lead storage or contact actions', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;
  assert.match(html, /Qualificação e prioridade comercial/i);
  for (const id of ['sales-fit','sales-pain','sales-urgency','sales-budget','sales-access','sales-recurring','sales-evidence']) {
    if (id === 'sales-evidence') assert.match(html, /sales-evidence/);
    else assert.ok(html.includes('id="'+id+'"'), 'missing '+id);
  }
  assert.match(html, /Sem referências, a oportunidade permanece provisória/i);
  assert.match(js, /setupSalesQualification/);
  assert.match(js, /Anexadas · não verificadas/);
  assert.match(js, /Nenhum lead foi salvo, enriquecido ou contatado/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie|sendCustomerMessage/i);
});

testCase('local Access simulation config uses only a fictitious test identity', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../wrangler.wlf-ai-os.local.example.toml', import.meta.url), 'utf8');
  assert.match(config, /\[access\.dev\]/);
  assert.match(config, /aud\s*=\s*"wlf-ai-os-local"/);
  assert.match(config, /WLF_OWNER_EMAIL\s*=\s*"owner@example\.test"/);
  assert.match(config, /email\s*=\s*"owner@example\.test"/);
  assert.match(config, /workers_dev\s*=\s*false/);
  assert.doesNotMatch(config, /\[\[d1_databases\]\]|route\s*=|custom_domain\s*=/);
});

testCase('preview config enables only workers.dev and remains fail-closed in the Worker', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../wrangler.wlf-ai-os.preview.toml', import.meta.url), 'utf8');
  assert.match(config, /name\s*=\s*"wlf-ai-os-admin-preview"/);
  assert.match(config, /workers_dev\s*=\s*true/);
  assert.doesNotMatch(config, /\[\[d1_databases\]\]|custom_domain\s*=|routes\s*=|WLF_OWNER_EMAIL\s*=/);
  const { default: worker } = await import('../wlf-ai-os/worker.mjs');
  const denied = await worker.fetch(new Request('https://preview.example.workers.dev/'), {}, {});
  assert.equal(denied.status, 401);
});

testCase('dedicated admin Worker config has no static asset router or public hostname', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../wrangler.wlf-ai-os.toml', import.meta.url), 'utf8');
  assert.match(config, /workers_dev\s*=\s*false/);
  assert.doesNotMatch(config, /\[assets\]|\[\[d1_databases\]\]|routes\s*=|custom_domain\s*=|WLF_OWNER_EMAIL\s*=/);
});

testCase('preview runbook preserves owner-confirmed Access and fail-closed update order', async () => {
  const { readFile } = await import('node:fs/promises');
  const runbook = await readFile(new URL('../docs/wlf-ai-os-preview-runbook.md', import.meta.url), 'utf8');
  assert.match(runbook, /Access owner-only/);
  assert.match(runbook, /Access owner-only já foi configurada pelo proprietário/);
  assert.match(runbook, /WLF_OWNER_EMAIL/);
  assert.match(runbook, /WLF_AI_OS_ROUTINES_KILL_SWITCH/);
  assert.match(runbook, /`false` habilita somente o escopo interno R0\/R1 já autorizado/);
  assert.match(runbook, /static_checks_passed_remote_state_unverified/);
});


testCase('private dashboard bridges operating cash assumptions into the growth revenue target locally', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;
  assert.match(html, /op-use-growth-target/);
  assert.match(html, /op-growth-transfer-status/);
  assert.match(js, /latestGrowthBridge/);
  assert.match(js, /growth-target/);
  assert.match(js, /growth-current/);
  assert.match(js, /Valores copiados apenas nesta página/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie|sendCustomerMessage/i);
});


testCase('private dashboard transfers only explicitly assumed recurring MRR into the forecast locally', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;
  assert.match(html, /growth-recurring-share/);
  assert.match(html, /growth-use-mrr-target/);
  assert.match(html, /Não presumimos que todos os contratos serão recorrentes/);
  assert.match(js, /estimatedNewMrrPerMonth/);
  assert.ok(js.includes('30.4375/days'));
  assert.match(js, /mrr-new/);
  assert.match(js, /Sem percentual recorrente informado/);
  assert.match(js, /Novo MRR mensal copiado apenas nesta página/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie|sendCustomerMessage/i);
});


testCase('executive snapshot reads authenticated operations APIs and versioned tasks without external actions', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;
  assert.match(html, /executive-panel/);
  assert.match(html, /executive-refresh/);
  assert.match(html, /executive-attention-list/);
  assert.match(html, /executive-worklist/);
  assert.match(html, /exec-operating-value/);
  assert.match(html, /exec-growth-value/);
  assert.match(html, /exec-funnel-value/);
  assert.match(html, /exec-mrr-value/);
  assert.match(html, /exec-sales-value/);
  assert.match(js, /function setupExecutiveSnapshot/);
  assert.match(js, /fetch\('\/api\/operations'/);
  assert.match(js, /WLF-EXECUTIVE-OPERATIONS\/1/);
  assert.match(js, /Plano operacional versionado/);
  assert.match(js, /Cloudflare Queue não conectada/);
  assert.match(js, /não medidos/);
  assert.doesNotMatch(js, /localStorage|sessionStorage|document.cookie|sendCustomerMessage/i);
});


testCase('private dashboard exposes fail-closed health and agent diagnostics without unsafe DOM injection', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const js = ADMIN_UI['/app.js'].body;

  for (const id of [
    'health-summary', 'health-worker', 'health-queue', 'health-database',
    'health-radar', 'radar-snapshot-panel', 'radar-snapshot-state', 'radar-snapshot-details', 'radar-snapshot-sources', 'module-radar-state', 'health-model', 'health-external', 'health-agents',
    'health-approvals', 'health-audit', 'health-governance',
    'agent-count', 'agent-grid', 'agent-summary', 'agent-governance',
  ]) assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);

  assert.doesNotMatch(html, /Demonstração sintética · coleta real não conectada/);
  assert.ok(html.includes('ciclos internos determinísticos R0/R1 dos nove agentes têm autorização restrita'));
  assert.doesNotMatch(html, /demonstração sintética|Executar demonstração|WLF-DEMO-RADAR/);
  assert.doesNotMatch(html, /agente Radar permanece desativado|Execução de agentes não observada/);
  assert.doesNotMatch(html, /Agentes, execução sensível R2/);
  assert.match(js, /data\.radarSnapshot/);
  assert.match(js, /data\.radarAgent/);
  assert.match(js, /async function loadHealth\(\)/);
  assert.match(js, /async function loadAgents\(\)/);
  assert.match(js, /diagnostics && diagnostics\.status === 'valid'/);
  assert.match(js, /health\.version !== 'WLF-HEALTH\/1\.1'/);
  assert.match(js, /health-audit/);
  assert.match(js, /health-governance/);
  assert.match(js, /nenhum ciclo persistido observado/);
  assert.match(js, /agent-governance/);
  assert.match(js, /fetch\('\/api\/health'/);
  assert.match(js, /fetch\('\/api\/agents'/);
  assert.match(js, /document\.createDocumentFragment\(\)/);
  assert.match(js, /textContent = agent\.purpose/);
  assert.match(js, /Estado não verificado/);
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|document\.cookie/i);

  for (const initializer of [
    'setupSalesQualification', 'setupGrowthCalculator',
    'setupRecurringForecast', 'setupOperatingSimulator', 'setupExecutiveSnapshot',
    'loadSession', 'loadHealth', 'loadOpenCodeStatus', 'loadAgents',
  ]) {
    const calls = js.match(new RegExp('\\b' + initializer + '\\(\\);', 'g')) ?? [];
    assert.equal(calls.length, initializer === 'loadHealth' ? 5 : initializer === 'loadOpenCodeStatus' ? 3 : 1,
      initializer === 'loadHealth' ? 'initial load, two automatic refresh callbacks and two explicit diagnostic refreshes'
        : initializer === 'loadOpenCodeStatus' ? 'initial load and two automatic refresh callbacks' : initializer + ' must be initialized exactly once');
  }
  assert.ok(js.includes("window.setInterval(() => { if (document.visibilityState === 'visible') { loadHealth(); loadOpenCodeStatus(); } }, 60_000);"));
  assert.ok(js.includes("document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { loadHealth(); loadOpenCodeStatus(); } });"));
});

testCase('private dashboard distinguishes disabled integrations from warnings and unknown states', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const js = ADMIN_UI['/app.js'].body;
  assert.match(js, /known \? 'neutral' : 'unknown'/);
  assert.match(js, /governance\.executionState === 'not_observed'/);
  assert.match(js, /health\.externalActions\.state === 'disabled' \? 'safe' : 'warning'/);
  assert.match(js, /agents\.cyclesObserved/);
  assert.match(js, /agents\.length === 0/);
});


testCase('tasks API remains owner-gated and reports an unprovisioned D1 binding explicitly', async () => {
  const unauthenticated = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'text/plain', origin: 'https://admin.example.test' },
      body: 'NEURALESE/1',
    }),
    ownerEnv(),
    {},
  );
  assert.equal(unauthenticated.status, 401);

  const listed = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks'), ownerEnv(), ownerContext(),
  );
  const listedBody = await listed.json();
  assert.equal(listed.status, 503);
  assert.equal(listedBody.error, 'database_not_provisioned');
  assert.equal(listedBody.executionStarted, false);
  assert.deepEqual(listedBody.tasks, []);

  const queued = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'text/plain', origin: 'https://admin.example.test' },
      body: 'NEURALESE/1',
    }),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(queued.status, 503);
  assert.equal((await queued.json()).error, 'database_not_provisioned');
});

testCase('task mutation endpoints require same-origin requests and explicit media types', async () => {
  const crossOrigin = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks', {
      method: 'POST',
      headers: {
        'content-type': 'text/plain',
        origin: 'https://attacker.example',
        'sec-fetch-site': 'cross-site',
      },
      body: 'NEURALESE/1',
    }),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(crossOrigin.status, 403);
  assert.equal((await crossOrigin.json()).error, 'same_origin_required');

  const missingOrigin = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'NEURALESE/1',
    }),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(missingOrigin.status, 403);
  assert.equal((await missingOrigin.json()).error, 'same_origin_required');

  const unsupportedType = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://admin.example.test' },
      body: JSON.stringify({ source: 'NEURALESE/1' }),
    }),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(unsupportedType.status, 415);
  assert.equal((await unsupportedType.json()).error, 'text_plain_required');
});

testCase('approval API requires an explicit owner decision and stays inactive without D1', async () => {
  const taskId = '4d594650-4f31-4a8a-87b5-b7fe8a6b8172';
  const response = await adminWorker.fetch(
    new Request(`https://admin.example.test/api/tasks/${taskId}/approval`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://admin.example.test' },
      body: JSON.stringify({ decision: 'approve' }),
    }),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'database_not_provisioned');

  const malformed = await adminWorker.fetch(
    new Request(`https://admin.example.test/api/tasks/${taskId}/approval`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://admin.example.test' },
      body: JSON.stringify({ decision: 'approve', approvedBy: 'owner' }),
    }),
    { ...ownerEnv(), DB: emptyAuditD1() },
    ownerContext(),
  );
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, 'invalid_approval_request');
});

function emptyAuditD1({ headMissing = false } = {}) {
  return {
    prepare(sql: string) {
      return {
        sql,
        bind(...values: unknown[]) { return { sql, values }; },
        async all() { return { success: true, results: [] }; },
      };
    },
    async batch() {
      return [
        { success: true, results: headMissing ? [] : [{ head_hash: null, version: 0 }] },
        { success: true, results: [] },
        { success: true, results: [{ total_records: 0 }] },
      ];
    },
  };
}

testCase('tasks API returns an immutable, read-only empty projection from a valid D1 audit head', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks'),
    { ...ownerEnv(), DB: emptyAuditD1() },
    ownerContext(),
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, 'valid');
  assert.equal(body.valid, true);
  assert.equal(body.readOnly, true);
  assert.equal(body.executionStarted, false);
  assert.equal(body.taskCount, 0);
  assert.deepEqual(body.tasks, []);
  assert.equal(body.audit.valid, true);
  assert.equal(body.audit.headHashMatches, true);
});

testCase('tasks API refuses to expose a partial listing when the persisted audit head is missing', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/tasks'),
    { ...ownerEnv(), DB: emptyAuditD1({ headMissing: true }) },
    ownerContext(),
  );
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.valid, false);
  assert.equal(body.status, 'unavailable');
  assert.equal(body.readOnly, true);
  assert.equal(body.executionStarted, false);
  assert.deepEqual(body.tasks, []);
  assert.ok(body.errors.includes('audit_head_unavailable'));
});


testCase('admin UI exposes the Neuralese queue, task evidence and explicit review controls safely', async () => {
  const { ADMIN_UI } = await import('../wlf-ai-os/ui.mjs');
  const html = ADMIN_UI['/'].body;
  const script = ADMIN_UI['/app.js'].body;
  const css = ADMIN_UI['/app.css'].body;

  assert.match(html, /id="tasks-title"/);
  assert.match(html, /id="neuralese-form"/);
  assert.match(html, /id="neuralese-source"/);
  assert.match(html, /id="task-grid"/);
  assert.match(script, /setupNeuraleseQueue/);
  assert.match(script, /fetch\('\/api\/tasks'/);
  assert.match(script, /Revisei a ação, o risco, o destino e as referências de evidência/);
  assert.match(script, /noopener noreferrer/);
  assert.doesNotMatch(script, /innerHTML|outerHTML/);
  assert.match(css, /\.tasks-panel/);
  assert.match(css, /\.task-evidence-list/);
});


testCase('MCP endpoint is owner-gated and fail-closed until its host allowlist is configured', async () => {
  const request = new Request('https://admin.example.test/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });

  const unauthenticated = await adminWorker.fetch(request.clone(), ownerEnv(), {});
  assert.equal(unauthenticated.status, 401);

  const unconfigured = await adminWorker.fetch(
    request.clone(),
    ownerEnv(),
    ownerContext(),
  );
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).error, 'mcp_host_allowlist_not_configured');
});

testCase('MCP endpoint validates host and origin before serving the tool catalog', async () => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });

  const invalidHost = await adminWorker.fetch(
    new Request('https://attacker.example/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'attacker.example' },
      body,
    }),
    { ...ownerEnv(), WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test' },
    ownerContext(),
  );
  assert.equal(invalidHost.status, 403);

  const invalidOrigin = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        host: 'admin.example.test',
        origin: 'https://attacker.example',
      },
      body,
    }),
    { ...ownerEnv(), WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test' },
    ownerContext(),
  );
  assert.equal(invalidOrigin.status, 403);
});

testCase('MCP endpoint publishes only a small, typed Neuralese toolbox with no approval or executor tool', async () => {
  const env = { ...ownerEnv(), WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test', WLF_AI_OS_MCP_ENABLED: 'true' };
  const initialize = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'wlf-admin-test', version: '1.0.0' },
        },
      }),
    }),
    env,
    ownerContext(),
  );
  assert.equal(initialize.status, 200);

  const initialized = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test', 'mcp-protocol-version': '2025-11-25' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }),
    env,
    ownerContext(),
  );
  assert.equal(initialized.status, 202);

  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test', 'mcp-protocol-version': '2025-11-25' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
    }),
    env,
    ownerContext(),
  );

  assert.equal(response.status, 200);
  const body = await response.text();
  assert.match(body, /wlf_neuralese_validate/);
  assert.match(body, /wlf_neuralese_submit/);
  assert.match(body, /wlf_neuralese_list_tasks/);
  assert.doesNotMatch(body, /approve_task|execute_task|publish_content/);
});

testCase('MCP validate tool compiles NEURALESE without storage or execution side effects', async () => {
  const source = [
    'NEURALESE/1',
    'TASK collect_public_sources',
    'IDEMPOTENCY mcp:validate:0001',
    'PAYLOAD wlf://radar/jobs/daily',
    'RISK R0',
    'PRIORITY P2',
    'END',
  ].join('\n');
  const env = { ...ownerEnv(), WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test', WLF_AI_OS_MCP_ENABLED: 'true' };
  const initialize = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-11-25',
          capabilities: {},
          clientInfo: { name: 'wlf-admin-test', version: '1.0.0' },
        },
      }),
    }),
    env,
    ownerContext(),
  );
  assert.equal(initialize.status, 200);
  const initialized = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: 'admin.example.test', 'mcp-protocol-version': '2025-11-25' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
    }),
    env,
    ownerContext(),
  );
  assert.equal(initialized.status, 202);

  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        host: 'admin.example.test',
        'mcp-protocol-version': '2025-11-25',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'wlf_neuralese_validate', arguments: { source } },
      }),
    }),
    env,
    ownerContext(),
  );

  assert.equal(response.status, 200);
  const body = await response.text();
  const dataLine = body.split(/\r?\n/).find((line) => line.startsWith('data:'));
  assert.ok(dataLine, 'MCP response must contain an SSE data event');
  const envelope = JSON.parse(dataLine.slice(5).trim());
  const result = JSON.parse(envelope.result.content[0].text);
  assert.equal(result.state, 'READY_AUTOMATIC');
  assert.equal(result.executionStarted, false);
});


testCase('legacy Neuralese task projection authenticates before reading the optional D1 binding', async () => {
  let reads = 0;
  const DB = { async batch() { reads += 1; return []; } };
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/neuralese/tasks'),
    { ...ownerEnv(), DB },
    {},
  );
  assert.equal(response.status, 401);
  assert.equal(reads, 0);
  assert.equal((await response.json()).error, 'owner_access_required');
});

testCase('legacy Neuralese task projection remains fail-closed when D1 is not configured', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/neuralese/tasks'),
    ownerEnv(),
    ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.version, 'WLF-NEURALESE-VIEW/1');
  assert.equal(body.status, 'unavailable');
  assert.equal(body.readOnly, true);
  assert.equal(body.executionStarted, false);
  assert.equal(body.taskCount, null);
  assert.deepEqual(body.tasks, []);
  assert.equal(body.reason, 'd1_binding_not_configured');
});


testCase('MCP handler rejects calls that do not carry the verified owner principal', async () => {
  const { handleWlfMcpRequest } = await import('../wlf-ai-os/mcp-server.mjs');
  const response = await handleWlfMcpRequest(
    new Request('https://admin.example.test/mcp', { method: 'POST' }),
    { WLF_AI_OS_MCP_ALLOWED_HOSTS: 'admin.example.test' },
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, 'owner_access_required');
});

testCase('retired synthetic Radar endpoint is not exposed', async () => {
  const anonymous = await adminWorker.fetch(
    new Request('https://admin.example.test/api/demo/radar'), ownerEnv(), {},
  );
  const retired = await adminWorker.fetch(
    new Request('https://admin.example.test/api/demo/radar'), ownerEnv(), ownerContext(),
  );
  assert.equal(anonymous.status, 401);
  assert.equal(retired.status, 404);
  assert.doesNotMatch(await retired.text(), /SIMULATED|synthetic/i);
});

testCase('operations exposes one versioned Radar snapshot and keeps synthetic R0 and agent state separate', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/operations'), ownerEnv(), ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.radarSnapshot.protocol, 'WLF-RADAR-SNAPSHOT/1');
  assert.equal(body.radarSnapshot.source, 'https://wlfsolucoesfiscais.online/radar-status.json');
  assert.equal(body.radarSnapshot.freshness, 'live_public_site_status_fetch');
  assert.equal(body.radarSnapshot.successfulSources, body.radarSnapshot.activeSources);
  assert.equal(body.radarAgent.activated, false);
  assert.equal(body.radarAgent.executionObserved, false);
  assert.equal(body.radarAgent.executionHistoryPersisted, false);
  assert.equal(body.radarAgent.externalEffects, false);
  assert.deepEqual(body.syntheticDemo, {
    state: 'retired',
    enabled: false,
    endpointAvailable: false,
    reason: 'demonstration_fixture_removed_by_owner_requirement',
  });
  assert.equal('pilot' in body, false);
  assert.equal('radar' in body, false);
});

testCase('health and operations endpoints are private and reject requests without owner identity', async () => {
  for (const path of ['/api/health', '/api/operations']) {
    const anonymous = await adminWorker.fetch(
      new Request('https://admin.example.test' + path), ownerEnv(), {},
    );
    assert.equal(anonymous.status, 401, path + ' must require owner identity');
    assert.equal((await anonymous.json()).error, 'owner_access_required');
    const spoofed = await adminWorker.fetch(
      new Request('https://admin.example.test' + path, {
        headers: { 'Cf-Access-Authenticated-User-Email': 'owner@example.com' },
      }),
      ownerEnv(),
      {},
    );
    assert.equal(spoofed.status, 401, path + ' must not trust identity headers');
  }
});


testCase('goal measurement schema accepts only aggregate values and valid funnel order', () => {
  const valid = validateGoalMeasurement('growth.sales-funnel', '2026-12',
    { leads: 40, qualified: 8, proposals: 4, wins: 1 }, 'crm_aggregate');
  assert.equal(valid.goalId, 'growth.sales-funnel');
  assert.equal(valid.evidenceSource, 'crm_aggregate');
  assert.throws(() => validateGoalMeasurement('growth.sales-funnel', '2026-12',
    { leads: 4, qualified: 2, proposals: 1, wins: 0 }, 'free_form_text'));
  assert.throws(() => validateGoalMeasurement('growth.sales-funnel', '2026-12',
    { leads: 2, qualified: 4, proposals: 1, wins: 0 }, 'crm_aggregate'));
  assert.throws(() => validateGoalMeasurement('growth.monthly-revenue', '2026-13',
    { grossRevenueBrl: 100 }, 'financial_control'));
  assert.throws(() => validateGoalMeasurement('growth.monthly-revenue', '2026-12',
    { grossRevenueBrl: -1 }, 'financial_control'));
  assert.throws(() => validateGoalMeasurement('unknown.goal', '2026-12',
    { value: 1 }, 'financial_control'));
});

testCase('new governance APIs remain private and require owner identity', async () => {
  for (const path of ['/api/goals/measurements', '/api/learning/proposals/generate',
    '/api/learning/proposals/proposal.0123456789012345678901234567890123456789/decision']) {
    const response = await adminWorker.fetch(new Request('https://admin.example.test' + path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    }), ownerEnv(), {});
    assert.equal(response.status, 401, path + ' must require owner identity');
    assert.equal((await response.json()).error, 'owner_access_required');
  }
});

testCase('new governance API routes are registered behind the owner authentication boundary', async () => {
  const source = await (await import('node:fs/promises')).readFile(new URL('../wlf-ai-os/worker.mjs', import.meta.url), 'utf8');
  assert.ok(source.includes('resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL)'));
  assert.ok(source.includes("url.pathname === '/api/goals/measurements'"));
  assert.ok(source.includes("url.pathname === '/api/learning/proposals/generate'"));
  assert.ok(source.includes('reviewEvidenceProposal'));
});


testCase('failed collection remains an available live snapshot and is never reported as healthy', async () => {
  const status = { ...RADAR_STATUS, ultimaTentativa: new Date().toISOString(), statusExecucao: 'falha',
    fontesOk: RADAR_STATUS.fontesAtivas, fontes: RADAR_STATUS.fontes.map((source) => ({ ...source, ok: true, erro: null })) };
  const env = { ...ownerEnv(), WLF_RADAR_FETCH: async () => Response.json(status) };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(Number.isFinite(Date.parse(body.generatedAt)));
  assert.equal(body.runtime.generatedAt, body.generatedAt);
  assert.equal(body.runtime.radarSnapshot.status, 'failed');
  assert.equal(body.integrations.radar, 'read_only_snapshot_available');
  assert.equal(body.diagnostics.radarCollector.snapshotAvailable, true);
  assert.equal(body.diagnostics.radarCollector.state, 'collection_failed');
  assert.equal(body.diagnostics.radarCollector.successfulSources, RADAR_STATUS.fontesAtivas);
  assert.equal(body.diagnostics.radarCollector.failedSources, 0);
});

testCase('partial collection exposes the responding and failed sources by name', async () => {
  const sources = RADAR_STATUS.fontes.map((source, index) => index === 0 ? { ...source, ok: false, erro: 'timeout na origem' } : { ...source, ok: true, erro: null });
  const status = { ...RADAR_STATUS, ultimaTentativa: new Date().toISOString(), statusExecucao: 'parcial',
    fontesOk: sources.filter((source) => source.ok).length, fontes: sources };
  const env = { ...ownerEnv(), WLF_RADAR_FETCH: async () => Response.json(status) };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(body.runtime.radarSnapshot.status, 'partial');
  assert.equal(body.diagnostics.radarCollector.snapshotAvailable, true);
  assert.equal(body.diagnostics.radarCollector.state, 'collection_partial');
  const failedSource = sources.find((source) => source.ok === false);
  assert.ok(failedSource);
  assert.deepEqual(body.diagnostics.radarCollector.failedSourceIds, [failedSource.id]);
  const returnedFailedSource = body.runtime.radarSnapshot.sources.find((source: { ok: boolean; name: string }) => source.ok === false);
  assert.equal(returnedFailedSource?.name, failedSource.nome);
});

testCase('stale Radar data remains an available snapshot but is explicitly stale', async () => {
  const staleAt = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
  const status = { ...RADAR_STATUS_COMPLETO, ultimaTentativa: staleAt, ultimaExecucaoOk: staleAt };
  const env = { ...ownerEnv(), WLF_RADAR_FETCH: async () => Response.json(status) };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(body.runtime.radarSnapshot.status, 'complete');
  assert.equal(body.runtime.radarSnapshot.collectionFreshness, 'stale');
  assert.equal(body.diagnostics.radarCollector.snapshotAvailable, true);
  assert.equal(body.diagnostics.radarCollector.state, 'stale');
});


testCase('future Radar timestamp is classified as clock inconsistent, not fresh', async () => {
  const futureAt = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString();
  const status = { ...RADAR_STATUS_COMPLETO, ultimaTentativa: futureAt, ultimaExecucaoOk: futureAt };
  const env = { ...ownerEnv(), WLF_RADAR_FETCH: async () => Response.json(status) };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(body.runtime.radarSnapshot.status, 'complete');
  assert.equal(body.runtime.radarSnapshot.collectionFreshness, 'clock_skew');
  assert.equal(body.diagnostics.radarCollector.snapshotAvailable, true);
  assert.equal(body.diagnostics.radarCollector.state, 'clock_inconsistent');
});

testCase('failed Radar read returns unavailable with no bundled or historical snapshot fallback', async () => {
  const env = { ...ownerEnv(), WLF_RADAR_FETCH: async () => { throw new Error('origin_unreachable'); } };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(body.runtime.radarSnapshot.status, 'unavailable');
  assert.equal(body.runtime.radarSnapshot.freshness, 'unavailable');
  assert.equal(body.runtime.radarSnapshot.sources.length, 0);
  assert.equal(body.runtime.radarSnapshot.uniqueItemsInIndex, null);
  assert.equal(body.diagnostics.radarCollector.snapshotAvailable, false);
  assert.equal(body.diagnostics.radarCollector.state, 'not_verified');
  assert.equal(body.integrations.radar, 'read_only_not_connected');
});

testCase('executive Radar panel separates snapshot, collection, source health and freshness states', async () => {
  const response = await adminWorker.fetch(new Request('https://admin.example.test/'), ownerEnv(), ownerContext());
  const html = await response.text();
  const jsResponse = await adminWorker.fetch(new Request('https://admin.example.test/app.js'), ownerEnv(), ownerContext());
  const js = await jsResponse.text();
  for (const id of ['radar-snapshot-availability','radar-snapshot-collection','radar-snapshot-source-summary','radar-snapshot-freshness',
    'radar-snapshot-history','health-radar-collection','health-radar-sources','health-radar-freshness']) assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);
  assert.match(js, /Coleta falhada nunca é classificada como saudável/);
  assert.match(js, /Relógio inconsistente/);
  assert.match(js, /Último sucesso integral \(histórico, não estado atual\)/);
  assert.match(js, /Nenhum valor anterior será apresentado como atual/);
});


testCase('health reports Cloudflare deployed version metadata and only exposes a SHA-shaped commit tag', async () => {
  const commit = 'a'.repeat(40);
  const env = {
    ...ownerEnv(),
    WLF_ADMIN_WORKER_COMMIT: commit,
    CF_VERSION_METADATA: { id: 'cloudflare-version-123', tag: 'workers-build-tag', timestamp: '2026-12-27T16:00:00.000Z' },
  };
  const response = await adminWorker.fetch(new Request('https://admin.example.test/api/health'), env, ownerContext());
  const body = await response.json();
  assert.equal(body.runtime.release.id, commit);
  assert.equal(body.runtime.release.version, 'WLF-ADMIN-WORKER/2026.12.27.3');
  assert.equal(body.runtime.release.versionId, 'cloudflare-version-123');
  assert.equal(body.runtime.release.deploymentTag, 'workers-build-tag');
  assert.equal(body.runtime.release.commit, commit);
  assert.equal(body.runtime.release.deployedAt, '2026-12-27T16:00:00.000Z');
});


testCase('model diagnostic endpoint is blocked by default and never invokes the AI binding', async () => {
  let calls = 0;
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/model/diagnostic', {
      method: 'POST', headers: { origin: 'https://admin.example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'fiscal' }),
    }),
    { ...ownerEnv(), AI: { run: async () => { calls++; return { response: 'should not run' }; } } },
    ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.error, 'model_provider_not_ready');
  assert.equal(body.providerState, 'disabled');
  assert.equal(calls, 0);
});

testCase('model diagnostic accepts only a registered agent ID and rejects caller-supplied prompts', async () => {
  let calls = 0;
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/model/diagnostic', {
      method: 'POST', headers: { origin: 'https://admin.example.test', 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'fiscal', prompt: 'dados de cliente e documento fiscal' }),
    }),
    { ...ownerEnv(), AI: { run: async () => { calls++; return { response: 'should not run' }; } } },
    ownerContext(),
  );
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'agent_id_only_required');
  assert.equal(calls, 0);
});

testCase('model diagnostic rejects cross-origin requests before any model invocation', async () => {
  let calls = 0;
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/model/diagnostic', {
      method: 'POST', headers: { origin: 'https://attacker.example', 'content-type': 'application/json' },
      body: JSON.stringify({ agentId: 'fiscal' }),
    }),
    { ...ownerEnv(), AI: { run: async () => { calls++; return { response: 'should not run' }; } } },
    ownerContext(),
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'same_origin_required');
  assert.equal(calls, 0);
});

testCase('OpenCode status endpoint is authenticated and reports the real disabled production state', async () => {
  const denied = await adminWorker.fetch(
    new Request('https://admin.example.test/api/opencode'), ownerEnv(), {},
  );
  assert.equal(denied.status, 401);

  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/opencode'), ownerEnv(), ownerContext(),
  );
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.protocol, 'WLF-OPENCODE-ADAPTER/1');
  assert.equal(body.state, 'unavailable');
  assert.equal(body.reason, 'sdk_runtime_not_installed');
  assert.equal(body.configured, false);
  assert.equal(body.available, false);
  assert.equal(body.executed, false);
  assert.equal(body.executionState, 'not_executed');
  assert.equal(body.costPolicy, 'zero_cost_only');
  assert.equal(body.externalEffects, false);
  assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
});

testCase('OpenCode status endpoint supports HEAD without exposing a response body', async () => {
  const response = await adminWorker.fetch(
    new Request('https://admin.example.test/api/opencode', { method: 'HEAD' }), ownerEnv(), ownerContext(),
  );
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
