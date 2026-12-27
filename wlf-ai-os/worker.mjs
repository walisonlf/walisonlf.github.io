import { resolveOwnerPrincipal } from './auth.mjs';
import { inspectOpenCodeAdapter } from './opencode-adapter.mjs';
import { ADMIN_UI } from './ui.mjs';
import { AGENT_REGISTRY } from './policy.mjs';
import { inspectAgentGovernance } from './agent-diagnostics.mjs';
import { inspectSystemHealth } from './system-health.mjs';
import { createD1ApprovalStorage } from './d1-approval-storage.mjs';
import { createD1QueueStorage } from './d1-queue-storage.mjs';
import { enqueueNeuraleseTask } from './neuralese-queue.mjs';
import { inspectD1NeuraleseRuntime } from './d1-neuralese-runtime.mjs';
import { inspectD1TaskMetadata } from './d1-task-metadata-reader.mjs';
import { handleWlfMcpRequest } from './mcp-server.mjs';
import { inspectPreviewD1 } from './preview-d1-diagnostics.mjs';
import { inspectWlfGoals } from './goals-registry.mjs';
import { inspectLearningGovernance, runLearningEvals } from './learning-governance.mjs';
import { inspectRoutineExecutionConfig, inspectPreviewRoutineLedger, runPreviewRoutines } from './d1-internal-routines.mjs';
import { inspectAgentCycleLedger, inspectAgentCycleConfig, inspectRadarAgentCycleState, runPreviewAgentCycles } from './agent-cycle-runtime.mjs';
import { inspectAgentMemory } from './agent-memory.mjs';
import { inspectOperationalWorkplan } from './operational-workplan.mjs';
import { createCloudflareWorkersAiAdapter, inspectCloudflareWorkersAiConfiguration } from './cloudflare-workers-ai-adapter.mjs';
import { createCloudflareAiBudgetStore, recordCloudflareAiSuccess, inspectCloudflareAiUsage } from './d1-model-usage.mjs';
import { normalizeModelProviderRequest } from './model-provider-contract.mjs';
import { createModelRouter } from './model-router.mjs';
import { fetchRadarSnapshot } from './radar-snapshot.mjs';
import { listGoalMeasurements, recordGoalMeasurement, listLearningProposals, reviewEvidenceProposal, generateEvidenceProposals } from './governance-storage.mjs';

const ADMIN_WORKER_RELEASE = 'WLF-ADMIN-WORKER/2026.12.27.3';
const MAX_NEURALESE_SOURCE_BYTES = 16_384;
const MAX_APPROVAL_BODY_BYTES = 1_024;
const MAX_GOVERNANCE_BODY_BYTES = 8_192;
const MAX_MODEL_DIAGNOSTIC_BODY_BYTES = 256;
const TASK_UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SECURITY_HEADERS = Object.freeze({
  'Cache-Control': 'private, no-store, max-age=0',
  'Content-Security-Policy': [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
  ].join('; '),
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
});

function secureResponse(body, status, contentType) {
  const headers = new Headers(SECURITY_HEADERS);
  if (contentType) headers.set('Content-Type', contentType);
  return new Response(body, { status, headers });
}

function jsonResponse(body, status = 200) {
  return secureResponse(JSON.stringify(body), status, 'application/json; charset=utf-8');
}

function unavailableAgentCycleLedger(reason, databaseState) {
  return { state: 'UNAVAILABLE', valid: false, agentCount: AGENT_REGISTRY.length,
    totalRecords: 0, records: [], reason, databaseState: databaseState ?? null };
}

async function readVerifiedAgentCycleLedger(db, databaseSnapshot = null, { limit = 30 } = {}) {
  if (!db) return unavailableAgentCycleLedger('preview_d1_binding_missing', 'not_bound');
  const database = databaseSnapshot ?? await inspectPreviewD1(db);
  if (database.state !== 'connected_audited') {
    return unavailableAgentCycleLedger('preview_d1_integrity_not_verified', database.state);
  }
  try { return await inspectAgentCycleLedger(db, { limit }); }
  catch { return unavailableAgentCycleLedger('agent_cycle_ledger_read_failed', database.state); }
}

async function readVerifiedRoutineLedger(db, databaseSnapshot = null) {
  if (!db) return { state: 'UNAVAILABLE', valid: false, totalRecords: 0, records: [], reason: 'preview_d1_binding_missing' };
  const database = databaseSnapshot ?? await inspectPreviewD1(db);
  if (database.state !== 'connected_audited') {
    return { state: 'UNAVAILABLE', valid: false, totalRecords: 0, records: [],
      reason: 'preview_d1_integrity_not_verified', databaseState: database.state };
  }
  try { return await inspectPreviewRoutineLedger(db); }
  catch { return { state: 'UNAVAILABLE', valid: false, totalRecords: 0, records: [], reason: 'routine_ledger_read_failed' }; }
}

function unauthorized() {
  return jsonResponse({
    error: 'owner_access_required',
    message: 'Acesso administrativo não autorizado.',
  }, 401);
}

function databaseNotProvisioned() {
  return jsonResponse({
    error: 'database_not_provisioned',
    status: 'unavailable',
    readOnly: true,
    executionStarted: false,
    tasks: [],
  }, 503);
}

function sameOriginMutation(request, url) {
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  return origin === url.origin
    && (fetchSite === null || fetchSite === 'same-origin' || fetchSite === 'none');
}

async function readLimitedTextBody(request, maxBytes) {
  const rawLength = request.headers.get('content-length');
  if (rawLength !== null) {
    const declaredLength = Number(rawLength);
    if (!Number.isSafeInteger(declaredLength) || declaredLength < 0) {
      return Object.freeze({ ok: false, status: 400, error: 'invalid_content_length' });
    }
    if (declaredLength > maxBytes) {
      return Object.freeze({ ok: false, status: 413, error: 'payload_too_large' });
    }
  }

  if (!request.body) return Object.freeze({ ok: true, text: '' });

  const chunks = [];
  let size = 0;
  const reader = request.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        try { await reader.cancel(); } catch {}
        return Object.freeze({ ok: false, status: 413, error: 'payload_too_large' });
      }
      chunks.push(value);
    }
  } catch {
    return Object.freeze({ ok: false, status: 400, error: 'invalid_request_body' });
  } finally {
    try { reader.releaseLock(); } catch {}
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return Object.freeze({
      ok: true,
      text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    });
  } catch {
    return Object.freeze({ ok: false, status: 400, error: 'invalid_utf8' });
  }
}

async function readGovernanceJson(request) {
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
  if (contentType !== 'application/json') return { ok: false, status: 415, error: 'application_json_required' };
  const body = await readLimitedTextBody(request, MAX_GOVERNANCE_BODY_BYTES);
  if (!body.ok) return body;
  try {
    const value = JSON.parse(body.text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, status: 400, error: 'invalid_json_object' };
    return { ok: true, value };
  } catch { return { ok: false, status: 400, error: 'invalid_json' }; }
}

const MODEL_DIAGNOSTIC_AGENT_IDS = Object.freeze(['central', 'fiscal', 'radar', 'sales', 'service', 'marketing', 'product', 'finance', 'audit']);

async function handleModelDiagnostic(request, url, env) {
  if (!sameOriginMutation(request, url)) return jsonResponse({ error: 'same_origin_required' }, 403);
  const body = await readLimitedTextBody(request, MAX_MODEL_DIAGNOSTIC_BODY_BYTES);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);
  let input;
  try { input = JSON.parse(body.text); } catch { return jsonResponse({ error: 'invalid_json' }, 400); }
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).length !== 1 || !MODEL_DIAGNOSTIC_AGENT_IDS.includes(input.agentId)) {
    return jsonResponse({ error: 'agent_id_only_required' }, 400);
  }

  const initialConfiguration = inspectCloudflareWorkersAiConfiguration({
    ai: env?.AI,
    enabled: env?.WLF_AI_OS_MODEL_PROVIDER_ENABLED === 'true',
    routerEnabled: env?.WLF_AI_OS_MODEL_ROUTER_ENABLED === 'true',
    providerAuthorized: env?.WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED === 'true',
    killSwitch: env?.WLF_AI_OS_MODEL_KILL_SWITCH === 'false' ? 'OFF' : 'ON',
    freePlanConfirmed: env?.WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED === 'true',
    budgetStoreAvailable: true,
  });
  if (initialConfiguration.state !== 'ready') {
    return jsonResponse({ error: 'model_provider_not_ready', providerState: initialConfiguration.state }, 503);
  }

  const database = await inspectPreviewD1(env?.DB);
  if (database.state !== 'connected_audited') {
    return jsonResponse({ error: 'audited_preview_d1_required', databaseState: database.state }, 503);
  }
  const configuration = inspectCloudflareWorkersAiConfiguration({
    ai: env?.AI, enabled: true, routerEnabled: true, providerAuthorized: true,
    killSwitch: 'OFF', freePlanConfirmed: true, budgetStoreAvailable: true,
  });
  if (configuration.state !== 'ready') {
    return jsonResponse({ error: 'model_provider_not_ready', providerState: configuration.state }, 503);
  }

  const agentId = input.agentId;
  const messages = [
    { role: 'system', content: 'Você é o agente ' + agentId + ' do WLF AI OS. Esta é uma verificação didática sintética, sem dados fiscais, pessoais, empresariais ou de clientes. Não afirme que executou ações ou usou ferramentas.' },
    { role: 'user', content: 'Em português, explique brevemente a diferença entre evidência observada, hipótese e execução efetiva. Não invente fatos.' },
  ];
  const modelRequest = normalizeModelProviderRequest({
    protocol: 'WLF-MODEL/1.0',
    requestId: 'diagnostic.' + crypto.randomUUID(),
    messages,
    parameters: { maxOutputTokens: 256, temperature: 0.2, responseFormat: 'text' },
  });
  const adapter = createCloudflareWorkersAiAdapter({
    ai: env.AI,
    agentId,
    enabled: true,
    routerEnabled: true,
    providerAuthorized: true,
    killSwitch: 'OFF',
    freePlanConfirmed: true,
    recordSuccess: (metadata) => recordCloudflareAiSuccess(env.DB, { ...metadata, agentId }),
  });
  const modelRouter = createModelRouter({
    policy: {
      enabled: true,
      authorizedProviderIds: [adapter.providerId],
      minQualityScore: 70,
      minReliabilityScore: 90,
      maxInputTokens: 8_192,
      maxOutputTokens: 256,
      maxDailyTokens: 10_000,
    },
    providers: [{
      providerId: adapter.providerId,
      modelId: adapter.modelId,
      adapter,
      authorized: true,
      enabled: true,
      freeTierVerified: true,
      costMicrosPer1kTokens: 0,
      remainingDailyTokens: 10_000,
      maxInputTokens: 8_192,
      maxOutputTokens: 256,
      qualityScore: 85,
      reliabilityScore: 95,
      capabilities: ['text', 'reasoning'],
    }],
    budgetStore: createCloudflareAiBudgetStore(env.DB),
  });
  try {
    const routed = await modelRouter.route(modelRequest, {
      signal: AbortSignal.timeout(15_000),
      requiredCapabilities: ['text', 'reasoning'],
    });
    if (routed.status !== 'completed' || !routed.response) {
      return jsonResponse({
        error: 'model_inference_failed',
        state: 'not_observed',
        routerReason: routed.reason || 'provider_not_completed',
        toolsInvoked: false,
        businessTaskExecuted: false,
      }, 503);
    }
    const result = routed.response;
    return jsonResponse({
      protocol: 'WLF-MODEL-DIAGNOSTIC/1',
      state: 'real_inference_observed',
      agentId,
      providerId: result.providerId,
      modelId: result.modelId,
      completedAt: new Date().toISOString(),
      usage: result.usage,
      content: result.content,
      routerProtocol: 'WLF-ROUTER/1.0',
      toolsInvoked: false,
      businessTaskExecuted: false,
      persistedPromptOrResponse: false,
    });
  } catch {
    return jsonResponse({ error: 'model_inference_failed', state: 'not_observed', toolsInvoked: false, businessTaskExecuted: false }, 503);
  }
}

function deriveOwnerGoalProgress(goal, measurement) {
  const target = goal.monthlyTargets?.find((item) => item.month === measurement.targetPeriod);
  if (!target) return null;
  if (goal.id === 'growth.monthly-revenue') {
    const denominator = target.grossOneOffRevenueBrl;
    return { period: 'M' + measurement.targetPeriod, actual: measurement.metrics.grossRevenueBrl,
      target: denominator, percent: denominator > 0 ? Math.round(measurement.metrics.grossRevenueBrl / denominator * 10000) / 100 : null,
      basis: 'grossOneOffRevenueBrl' };
  }
  if (goal.id === 'growth.recurring-revenue') {
    const denominator = target.mrrBrl;
    return { period: 'M' + measurement.targetPeriod, actual: measurement.metrics.mrrBrl,
      target: denominator, percent: denominator > 0 ? Math.round(measurement.metrics.mrrBrl / denominator * 10000) / 100 : null,
      basis: 'mrrBrl', note: denominator === 0 ? 'Alvo zero; percentual não aplicável.' : undefined };
  }
  if (goal.id === 'growth.sales-funnel') {
    const denominator = target.wins;
    return { period: 'M' + measurement.targetPeriod, actual: measurement.metrics.wins,
      target: denominator, percent: denominator > 0 ? Math.round(measurement.metrics.wins / denominator * 10000) / 100 : null,
      basis: 'wins', stages: { leads: [measurement.metrics.leads,target.leads],
        qualified: [measurement.metrics.qualified,target.qualified], proposals: [measurement.metrics.proposals,target.proposals],
        wins: [measurement.metrics.wins,target.wins] } };
  }
  if (goal.id === 'operations.delivery-capacity') {
    const denominator = target.cumulativeAcquiredMax;
    return { period: 'M' + measurement.targetPeriod, actual: measurement.metrics.activeClients,
      target: denominator, percent: denominator > 0 ? Math.round(measurement.metrics.activeClients / denominator * 10000) / 100 : null,
      basis: 'activeClients_vs_cumulativeAcquiredMax',
      withinConcurrentCapacity: measurement.metrics.concurrentDeliveries <= target.concurrentActiveCapacityMax,
      concurrentDeliveries: measurement.metrics.concurrentDeliveries,
      concurrentCapacityMax: target.concurrentActiveCapacityMax };
  }
  return null;
}

async function inspectGovernanceSnapshot(db) {
  const goals = inspectWlfGoals();
  const measurements = await listGoalMeasurements(db);
  const measurementByGoal = new Map(measurements.map((item) => [item.goalId, item]));
  const evaluation = await runLearningEvals();
  const governance = inspectAgentGovernance();
  const codeEvidence = {
    'safety.zero-paid-ai': { value: 0, unit: 'configured_paid_model_calls', scope: 'configuration_only', realSpend: 'not_measured', source: 'wlf-ai-os/agent-capability-contract.mjs', verified: true },
    'safety.owner-approval': { value: 0, unit: 'agents_with_approval_permission', source: 'wlf-ai-os/policy.mjs + wlf-ai-os/worker.mjs', verified: governance.valid && governance.agentApprovalPermissionCount === 0 },
    'governance.nine-agents': { value: governance.agentApprovalPermissionCount, unit: 'self_approval_permissions', registeredAgents: governance.registeredAgentCount, source: 'wlf-ai-os/agent-diagnostics.mjs', verified: governance.valid && governance.registeredAgentCount === 9 && governance.agentApprovalPermissionCount === 0 },
  };
  const enriched = goals.goals.map((goal) => {
    const code = codeEvidence[goal.id];
    const owner = measurementByGoal.get(goal.id);
    if (code?.verified) return { ...goal, measured: true, measurementKind: 'code_evidence',
      currentValue: code.total ? code.value + '/' + code.total : code.unit === 'configured_paid_model_calls' ? '0 chamadas pagas configuradas; gasto real não medido' : code.unit === 'self_approval_permissions' ? '0 permissões de autoaprovação em ' + code.registeredAgents + ' agentes' : String(code.value),
      measurement: code, measurementSource: code.source };
    if (owner) return { ...goal, measured: true, measurementKind: 'owner_recorded',
      currentValue: owner.metrics, measurement: { ...owner, progress: deriveOwnerGoalProgress(goal, owner) },
      progress: deriveOwnerGoalProgress(goal, owner), measurementSource: 'D1:wlf_ai_goal_measurements' };
    return { ...goal, measured: false, measurementKind: 'not_measured', measurement: null };
  });
  return Object.freeze({
    ...goals, goals: Object.freeze(enriched),
    measuredCurrentValues: enriched.filter((goal) => goal.measured).length,
    ownerMeasurements: measurements,
    securityEvaluations: { passCount: evaluation.passCount, total: evaluation.total, passed: evaluation.passed,
      source: 'versioned_synthetic_security_fixtures', modelCalls: 0, externalRequests: 0, paidSpendUsd: 0 },
    wlfLearnReadiness: { state: 'human_dataset_not_measured_in_worker', source: 'wlf-learn/readiness.mjs',
      reason: 'O readiness real exige leitura local dos metadados e rótulos humanos; fixtures de segurança não substituem 60 rótulos revisados.' },
    agentGovernance: { valid: governance.valid, registered: governance.registeredAgentCount,
      selfApprovalPermissions: governance.agentApprovalPermissionCount, executionObserved: false },
    measurementPersistence: 'D1',
    executionStarted: false, externalEffects: false,
  });
}

async function generateOwnerLearningProposals(db, env, now = new Date().toISOString(), actor = 'internal_routine') {
  const goals = await inspectGovernanceSnapshot(db, env);
  const measurements = goals.ownerMeasurements;
  const routines = await inspectPreviewRoutineLedger(db);
  const agents = { agents: [] };
  const evals = await runLearningEvals();
  if (!evals.passed || evals.passCount !== 6) return { createdCount: 0, reason: 'required_security_evals_not_passed' };
  return generateEvidenceProposals(db, { goals, measurements, agents, routines, evals, now, actor });
}

async function inspectTaskStore(db) {
  const snapshot = await inspectD1NeuraleseRuntime(db, { maxRecords: 10_000 });
  if (!snapshot.valid) return { snapshot, metadata: null };
  const metadata = await inspectD1TaskMetadata(db, snapshot.runtime);
  return { snapshot, metadata };
}

function taskSnapshotResponse(snapshot, metadata) {
  if (!snapshot.valid || !metadata?.valid) {
    return jsonResponse({
      status: snapshot.status === 'invalid' || metadata?.status === 'invalid' ? 'invalid' : 'unavailable',
      valid: false,
      readOnly: true,
      executionStarted: false,
      taskCount: null,
      tasks: [],
      errors: snapshot.errors?.length ? snapshot.errors : (metadata?.errors ?? ['task_snapshot_unavailable']),
    }, 503);
  }

  return jsonResponse({
    status: 'valid',
    valid: true,
    source: 'd1_read_only_snapshot',
    readOnly: true,
    executionStarted: false,
    taskCount: metadata.taskCount,
    executionObservedCount: snapshot.runtime.executionObservedCount,
    reviewRequiredCount: snapshot.runtime.reviewRequiredCount,
    audit: {
      valid: true,
      recordCount: snapshot.audit.recordCount,
      headVersion: snapshot.audit.headVersion,
      headHashMatches: snapshot.audit.headHashMatches,
      totalRecords: snapshot.totalRecords,
    },
    tasks: metadata.tasks.map((task) => ({
      taskId: task.taskId,
      action: task.action,
      risk: task.risk,
      state: task.state,
      approvalStatus: task.approvalStatus,
      requiresApproval: task.requiresApproval,
      payloadRef: task.payloadRef,
      evidence: task.evidence,
      execution: task.execution,
      executionObserved: task.executionObserved,
      reviewRequired: task.reviewRequired,
      firstEventAt: task.firstEventAt,
      lastEvent: task.lastEvent,
      lastEventAt: task.lastEventAt,
      eventCount: task.eventCount,
      createdAt: task.createdAt,
      expiresAt: task.expiresAt,
    })),
    errors: [],
  });
}
/**
 * Every request is authenticated before any UI or API response is returned.
 * Do not configure Workers Static Assets here: Cloudflare's internal asset
 * router does not pass ctx.access to the user Worker.
 */
export default {
  async fetch(request, env, ctx) {
    const principal = await resolveOwnerPrincipal(ctx?.access, env?.WLF_OWNER_EMAIL);
    if (!principal) return unauthorized();

    const url = new URL(request.url);
    const approvalMatch = url.pathname.match(
      /^\/api\/tasks\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/approval$/i,
    );
    const measurementPost = url.pathname === '/api/goals/measurements';
    const learningGeneratePost = url.pathname === '/api/learning/proposals/generate';
    const learningDecisionMatch = url.pathname.match(/^\/api\/learning\/proposals\/(proposal\.[a-f0-9]{40})\/decision$/);
    const supportedPost = request.method === 'POST'
      && (url.pathname === '/api/tasks' || url.pathname === '/mcp' || Boolean(approvalMatch)
        || measurementPost || learningGeneratePost || Boolean(learningDecisionMatch) || url.pathname === '/api/model/diagnostic');
    if (request.method !== 'GET' && request.method !== 'HEAD' && !supportedPost) {
      return jsonResponse({ error: 'method_not_allowed' }, 405);
    }

    if (url.pathname === '/mcp') {
      return handleWlfMcpRequest(request, env, principal);
    }

    if (url.pathname === '/api/model/diagnostic' && request.method === 'POST') {
      return handleModelDiagnostic(request, url, env);
    }

    if (url.pathname === '/api/opencode' && (request.method === 'GET' || request.method === 'HEAD')) {
      const body = inspectOpenCodeAdapter();
      return request.method === 'HEAD' ? secureResponse(null, 200, 'application/json; charset=utf-8') : jsonResponse(body);
    }

    if (url.pathname === '/api/session') {
      return jsonResponse({
        app: 'WLF AI OS',
        authenticated: true,
        actor: principal.actor,
        capabilities: ['dashboard.read'],
      });
    }

    if (url.pathname === '/api/agents') {
      const database = await inspectPreviewD1(env?.DB);
      const cycleLedger = await readVerifiedAgentCycleLedger(env?.DB, database);
      const observedRecords = cycleLedger.valid ? cycleLedger.records : [];
      const runtimeExecution = {
        state: observedRecords.length > 0 ? 'internal_cycles_observed' : 'not_observed',
        observed: observedRecords.length > 0,
        recordsObserved: cycleLedger?.totalRecords ?? 0,
        agentsWithCycle: new Set(observedRecords.map((record) => record.agentId)).size,
        lastCycleAt: observedRecords.reduce((latest, record) => Math.max(latest, record.completedAt), 0) || null,
        externalEffects: false, modelCalls: 0, externalRequests: 0, paidSpendUsd: 0,
      };
      return jsonResponse({
        agents: AGENT_REGISTRY.map((agent) => ({
          id: agent.id,
          name: agent.name,
          purpose: agent.purpose,
          mayApprove: agent.mayApprove,
          status: cycleLedger?.valid ? (cycleLedger.records.find((record) => record.agentId === agent.id)?.status ?? 'not_yet_scheduled') : 'registered_not_observed',
          lastCycle: cycleLedger?.records.find((record) => record.agentId === agent.id) ?? null,
        })),
        diagnostics: inspectAgentGovernance(),
        cycleConfiguration: inspectAgentCycleConfig(env),
        database, cycleLedger, runtimeExecution,
      });
    }

    if (url.pathname === '/api/agent-memory' && (request.method === 'GET' || request.method === 'HEAD')) {
      const allowedParams = new Set(['q', 'agent', 'limit']);
      const hasInvalidParams = [...url.searchParams.keys()].some((key) => !allowedParams.has(key))
        || ['q', 'agent', 'limit'].some((key) => url.searchParams.getAll(key).length > 1);
      if (hasInvalidParams) {
        return request.method === 'HEAD'
          ? secureResponse(null, 400, 'application/json; charset=utf-8')
          : jsonResponse({ error: 'invalid_agent_memory_query' }, 400);
      }
      const options = {
        query: url.searchParams.get('q') ?? '',
        agentId: url.searchParams.get('agent') ?? null,
        limit: url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : 20,
      };
      const queryValidation = inspectAgentMemory(
        { state: 'VALID', valid: true, totalRecords: 0, records: [] }, options,
      );
      if (!queryValidation.valid) {
        return request.method === 'HEAD'
          ? secureResponse(null, 400, 'application/json; charset=utf-8')
          : jsonResponse({ protocol: 'WLF-AGENT-MEMORY/1', memory: queryValidation, executionStarted: false }, 400);
      }
      const database = await inspectPreviewD1(env?.DB);
      const ledger = await readVerifiedAgentCycleLedger(env?.DB, database, { limit: 100 });
      const memory = inspectAgentMemory(ledger, options);
      const status = memory.valid ? 200 : 503;
      const body = {
        protocol: 'WLF-AGENT-MEMORY/1',
        database: { state: database.state, readOnly: true, remoteWrites: false },
        memory,
        executionStarted: false,
        externalEffects: false,
      };
      return request.method === 'HEAD'
        ? secureResponse(null, status, 'application/json; charset=utf-8')
        : jsonResponse(body, status);
    }

    if (url.pathname === '/api/agent-cycles' && (request.method === 'GET' || request.method === 'HEAD')) {
      const database = await inspectPreviewD1(env?.DB);
      const ledger = await readVerifiedAgentCycleLedger(env?.DB, database);
      const body = { protocol: 'WLF-AGENT-CYCLES/1', configuration: inspectAgentCycleConfig(env), database, ledger,
        registeredAgents: AGENT_REGISTRY.length, executionStarted: false, externalEffects: false };
      return request.method === 'HEAD' ? secureResponse(null, ledger.valid ? 200 : 503, 'application/json; charset=utf-8')
        : jsonResponse(body, ledger.valid ? 200 : 503);
    }

    if (measurementPost && request.method === 'POST') {
      if (!sameOriginMutation(request, url)) return jsonResponse({ error: 'same_origin_required' }, 403);
      if (!env?.DB) return jsonResponse({ error: 'database_not_provisioned' }, 503);
      const parsed = await readGovernanceJson(request);
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status);
      const body = parsed.value;
      if (!Number.isInteger(body.targetPeriod) || body.targetPeriod < 1 || body.targetPeriod > 3) return jsonResponse({ error: 'invalid_target_period' }, 400);
      if (Object.keys(body).some((key) => !['goalId','periodKey','targetPeriod','metrics','evidenceSource'].includes(key))) {
        return jsonResponse({ error: 'unexpected_measurement_fields' }, 400);
      }
      try {
        const result = await recordGoalMeasurement(env.DB, body);
        return jsonResponse(result, result.created ? 201 : 409);
      } catch (error) {
        return jsonResponse({ error: error.message === 'invalid_goal_measurement' || error.message === 'invalid_goal_metric_values'
          || error.message === 'invalid_sales_funnel_order' || error.message === 'goal_capacity_out_of_range' || error.message === 'goal_count_must_be_integer'
          ? error.message : 'goal_measurement_storage_failed' }, 400);
      }
    }

    if (learningGeneratePost && request.method === 'POST') {
      if (!sameOriginMutation(request, url)) return jsonResponse({ error: 'same_origin_required' }, 403);
      if (!env?.DB) return jsonResponse({ error: 'database_not_provisioned' }, 503);
      const parsed = await readGovernanceJson(request);
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status);
      if (Object.keys(parsed.value).length) return jsonResponse({ error: 'empty_object_required' }, 400);
      try {
        const result = await generateOwnerLearningProposals(env.DB, env, new Date().toISOString(), 'owner');
        const proposals = await listLearningProposals(env.DB);
        return jsonResponse({ ...result, proposals, automaticApproval: false, automaticApplication: false, externalEffects: false });
      } catch { return jsonResponse({ error: 'learning_proposal_generation_failed' }, 503); }
    }

    if (learningDecisionMatch && request.method === 'POST') {
      if (!sameOriginMutation(request, url)) return jsonResponse({ error: 'same_origin_required' }, 403);
      if (!env?.DB) return jsonResponse({ error: 'database_not_provisioned' }, 503);
      const parsed = await readGovernanceJson(request);
      if (!parsed.ok) return jsonResponse({ error: parsed.error }, parsed.status);
      const body = parsed.value;
      if (Object.keys(body).some((key) => !['decision','note'].includes(key))
        || !['approve','reject'].includes(body.decision)
        || (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 300))) {
        return jsonResponse({ error: 'invalid_learning_decision' }, 400);
      }
      try {
        const result = await reviewEvidenceProposal(env.DB, learningDecisionMatch[1], body.decision, body.note || '');
        return jsonResponse(result, result.updated ? 200 : 409);
      } catch { return jsonResponse({ error: 'learning_review_failed' }, 400); }
    }

    if (url.pathname === '/api/goals' && (request.method === 'GET' || request.method === 'HEAD')) {
      try {
        const body = env?.DB ? await inspectGovernanceSnapshot(env.DB) : inspectWlfGoals();
        return request.method === 'HEAD' ? secureResponse(null, 200, 'application/json; charset=utf-8') : jsonResponse(body);
      } catch { return jsonResponse({ error: 'goals_snapshot_unavailable' }, 503); }
    }

    if (url.pathname === '/api/learning' && (request.method === 'GET' || request.method === 'HEAD')) {
      try {
        const database = await inspectPreviewD1(env?.DB);
        const databaseConnected = database.state === 'connected_audited';
        const [proposals, evaluation] = await Promise.all([
          databaseConnected ? listLearningProposals(env.DB) : Promise.resolve([]),
          runLearningEvals(),
        ]);
        const body = { ...inspectLearningGovernance(), proposalQueue: 'd1_owner_review',
          persistentStore: databaseConnected ? 'connected' : database.state === 'not_bound' ? 'not_connected' : 'unavailable', database,
          pendingProposalCount: proposals.filter((item) => item.status === 'pending_human_approval').length,
          proposalCount: proposals.length, proposals, persistence: 'd1',
          state: databaseConnected ? 'persisted_proposal_only' : database.state === 'not_bound' ? 'not_connected' : 'unavailable',
          automaticApproval: false, automaticApplication: false, agentSelfApproval: false,
          runtimeChangesApplied: false, evaluation };
        return request.method === 'HEAD' ? secureResponse(null, 200, 'application/json; charset=utf-8') : jsonResponse(body);
      } catch { return jsonResponse({ error: 'learning_snapshot_unavailable' }, 503); }
    }

    if (url.pathname === '/api/routines' && (request.method === 'GET' || request.method === 'HEAD')) {
      const database = await inspectPreviewD1(env?.DB);
      const ledger = await readVerifiedRoutineLedger(env?.DB, database);
      const body = {
        protocol: 'WLF-PREVIEW-ROUTINE-LEDGER/1',
        configuration: inspectRoutineExecutionConfig(env),
        database, ledger,
        executionStarted: false,
        externalEffects: false,
      };
      return request.method === 'HEAD'
        ? secureResponse(null, ledger.valid ? 200 : 503, 'application/json; charset=utf-8')
        : jsonResponse(body, ledger.valid ? 200 : 503);
    }

    if (url.pathname === '/api/operations' && (request.method === 'GET' || request.method === 'HEAD')) {
      const workplan = inspectOperationalWorkplan();
      const radarSnapshot = await fetchRadarSnapshot({ fetchImpl: env?.WLF_RADAR_FETCH ?? fetch });
      const previewD1 = await inspectPreviewD1(env?.DB);
      const databaseConnected = previewD1.state === 'connected_audited';
      const goalsSnapshot = databaseConnected ? await inspectGovernanceSnapshot(env.DB) : inspectWlfGoals();
      const learningProposals = databaseConnected ? await listLearningProposals(env.DB) : [];
      const prioritizedNextActions = [
        ...goalsSnapshot.goals.filter((goal) => !goal.measured)
          .map((goal) => ({ id: 'measure:' + goal.id, title: 'Registrar medição verdadeira: ' + goal.title,
            agent: goal.agent, priority: 'P1', state: 'owner_measurement_required', source: goal.source })),
        ...workplan.tasks.map((task) => ({ id: task.id, title: task.title, agent: task.agent,
          cadence: task.cadence, priority: task.priority, state: task.state })),
      ].sort((a,b) => (a.priority === 'P1' ? 0 : 1) - (b.priority === 'P1' ? 0 : 1));
      const prioritizedWorkplan = { ...workplan, nextActions: prioritizedNextActions,
        nextAction: prioritizedNextActions[0] ?? null };
      let d1Queue = {
        state: previewD1.state === 'connected_audited' ? 'not_verified' : previewD1.state === 'not_bound' ? 'not_connected' : 'unavailable',
        persistent: true,
        taskCount: null,
        auditValid: false,
        executionStarted: false,
      };
      if (env?.DB) {
        try {
          const store = await inspectTaskStore(env.DB);
          d1Queue = previewD1.state === 'connected_audited' && store.snapshot.valid && store.metadata?.valid
            ? {
                state: 'valid',
                persistent: true,
                taskCount: store.metadata.taskCount,
                auditValid: store.snapshot.audit?.valid === true,
                auditRecordCount: store.snapshot.audit?.recordCount ?? null,
                executionStarted: false,
              }
            : {
                state: store.snapshot.status === 'invalid' ? 'invalid' : 'unavailable',
                persistent: true,
                taskCount: null,
                auditValid: false,
                executionStarted: false,
              };
        } catch {
          d1Queue = { state: 'unavailable', persistent: true, taskCount: null, auditValid: false, executionStarted: false };
        }
      }
      let routineLedger;
      let agentCycleLedger = { state: 'UNAVAILABLE', valid: false, agentCount: AGENT_REGISTRY.length, records: [], reason: 'preview_d1_binding_missing' };
      try {
        routineLedger = await readVerifiedRoutineLedger(env?.DB, previewD1);
        agentCycleLedger = await readVerifiedAgentCycleLedger(env?.DB, previewD1);
      } catch {
        routineLedger = { state: 'UNAVAILABLE', valid: false, records: [], reason: 'routine_ledger_read_failed' };
      }
      const body = {
        release: ADMIN_WORKER_RELEASE,
        protocol: 'WLF-EXECUTIVE-OPERATIONS/1',
        generatedAt: new Date().toISOString(),
        source: 'authenticated_worker_runtime_and_versioned_sources',
        goals: goalsSnapshot,
        agents: {
          registered: AGENT_REGISTRY.map((agent) => ({
            id: agent.id, name: agent.name, mayApprove: agent.mayApprove,
            executionState: agentCycleLedger.valid ? (agentCycleLedger.records.find((record) => record.agentId === agent.id)?.status ?? 'not_yet_scheduled') : 'not_observed',
            lastCycle: agentCycleLedger.records.find((record) => record.agentId === agent.id) ?? null,
          })),
          count: AGENT_REGISTRY.length,
          cycleConfiguration: inspectAgentCycleConfig(env),
          cycleLedger: agentCycleLedger,
          executingObserved: agentCycleLedger.valid && agentCycleLedger.records.length > 0, // Compatibilidade: ciclos internos observados, não execução de tarefas.
          cyclesObserved: agentCycleLedger.valid && agentCycleLedger.records.length > 0,
          taskExecutorEnabled: false,
          selfApprovalAllowed: false,
        },
        database: previewD1,
        queue: {
          workplan: prioritizedWorkplan,
          d1: { ...d1Queue, kind: 'd1_task_store', label: 'Fila lógica/persistência de tarefas em D1' },
          cloudflarePhysical: {
            state: 'not_connected', kind: 'cloudflare_queue', producerConfigured: false,
            consumerConfigured: false, externalEffects: false,
          },
          distinction: 'd1_task_store_and_owner_outbox_are_not_a_cloudflare_queue; no_physical_queue_or_consumer_is_configured',
        },
        syntheticDemo: {
          state: 'retired',
          enabled: false,
          endpointAvailable: false,
          reason: 'demonstration_fixture_removed_by_owner_requirement',
        },
        routines: {
          configuration: inspectRoutineExecutionConfig(env),
          ledger: routineLedger,
          executionObserved: routineLedger.valid && routineLedger.totalRecords > 0,
          externalEffects: false,
        },
        radarSnapshot,
        radarAgent: { ...inspectRadarAgentCycleState(agentCycleLedger), collectorSnapshot: radarSnapshot },
        learning: {
          ...inspectLearningGovernance(),
          proposalQueue: 'd1_owner_review',
          persistentStore: previewD1.state === 'connected_audited' ? 'connected' : previewD1.state === 'not_bound' ? 'not_connected' : 'unavailable',
          database: previewD1,
          proposals: learningProposals,
          proposalCount: learningProposals.length,
          pendingProposalCount: learningProposals.filter((item) => item.status === 'pending_human_approval').length,
          state: databaseConnected ? 'persisted_proposal_only' : previewD1.state === 'not_bound' ? 'not_connected' : 'unavailable',
          evaluation: await runLearningEvals(),
        },
        guardrails: {
          externalActionsEnabled: false,
          mcpEnabled: env?.WLF_AI_OS_MCP_ENABLED === 'true',
          sensitiveHandlersEnabled: env?.WLF_AI_OS_SENSITIVE_HANDLERS_ENABLED === 'true',
          nonceIssueEnabled: env?.WLF_AI_OS_APPROVAL_NONCE_ISSUE_ENABLED === 'true',
          nonceConsumeEnabled: env?.WLF_AI_OS_APPROVAL_NONCE_CONSUME_ENABLED === 'true',
          automaticApproval: false,
          automaticApplication: false,
          paidSpendUsd: 0,
        },
        nextActions: prioritizedNextActions,
      };
      return request.method === 'HEAD'
        ? secureResponse(null, 200, 'application/json; charset=utf-8')
        : jsonResponse(body);
    }

    if (url.pathname === '/api/health') {
      const previewD1 = await inspectPreviewD1(env?.DB);
      const radarSnapshot = await fetchRadarSnapshot({ fetchImpl: env?.WLF_RADAR_FETCH ?? fetch });
      const agentCycleLedger = await readVerifiedAgentCycleLedger(env?.DB, previewD1);
      const routineLedger = await readVerifiedRoutineLedger(env?.DB, previewD1);
      const modelUsage = await inspectCloudflareAiUsage(env?.DB);
      const modelProvider = inspectCloudflareWorkersAiConfiguration({
        ai: env?.AI,
        enabled: env?.WLF_AI_OS_MODEL_PROVIDER_ENABLED === 'true',
        routerEnabled: env?.WLF_AI_OS_MODEL_ROUTER_ENABLED === 'true',
        providerAuthorized: env?.WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED === 'true',
        killSwitch: env?.WLF_AI_OS_MODEL_KILL_SWITCH === 'false' ? 'OFF' : 'ON',
        freePlanConfirmed: env?.WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED === 'true',
        budgetStoreAvailable: previewD1.state === 'connected_audited' && ['available_no_inference', 'valid'].includes(modelUsage.state),
      });
      let taskExecutionEvidence = { state: 'not_verified', source: 'd1_read_only_task_ledger', executionObservedCount: null, taskCount: null };
      if (previewD1.state === 'connected_audited') {
        try {
          const taskStore = await inspectTaskStore(env.DB);
          taskExecutionEvidence = taskStore.snapshot.valid && taskStore.metadata?.valid
            ? { state: taskStore.snapshot.runtime.executionObservedCount > 0 ? 'observed' : 'none_observed',
                source: 'validated_d1_execution_audit', executionObservedCount: taskStore.snapshot.runtime.executionObservedCount,
                taskCount: taskStore.metadata.taskCount }
            : taskExecutionEvidence;
        } catch {}
      }
      const reasoningObserved = modelUsage.state === 'valid' && modelUsage.successfulCalls > 0;
      const radarSnapshotAvailable = radarSnapshot.protocol === 'WLF-RADAR-SNAPSHOT/1'
        && radarSnapshot.source === 'https://wlfsolucoesfiscais.online/radar-status.json'
        && radarSnapshot.freshness === 'live_public_site_status_fetch'
        && ['complete', 'partial', 'failed'].includes(radarSnapshot.status)
        && Number.isFinite(Date.parse(radarSnapshot.retrievedAt))
        && ['fresh', 'stale', 'clock_skew'].includes(radarSnapshot.collectionFreshness)
        && Array.isArray(radarSnapshot.sources)
        && radarSnapshot.sources.length === radarSnapshot.activeSources
        && radarSnapshot.successfulSources === radarSnapshot.sources.filter((source) => source.ok === true).length;
      const runtimeCommit = typeof env?.WLF_ADMIN_WORKER_COMMIT === 'string'
        && /^[0-9a-f]{40}$/i.test(env.WLF_ADMIN_WORKER_COMMIT)
        ? env.WLF_ADMIN_WORKER_COMMIT
        : typeof env?.CF_VERSION_METADATA?.tag === 'string'
          && /^[0-9a-f]{40}$/i.test(env.CF_VERSION_METADATA.tag)
          ? env.CF_VERSION_METADATA.tag : null;
      const generatedAt = new Date().toISOString();
      return jsonResponse({
        generatedAt,
        status: 'shell_ready',
        integrations: {
          queue: 'not_connected',
          database: previewD1.state,
          radar: radarSnapshotAvailable ? 'read_only_snapshot_available' : 'read_only_not_connected',
          model: 'not_enabled',
        },
        agents: {
          registered: AGENT_REGISTRY.length,
          executing: false, // Nenhuma tarefa de negócio está sendo executada.
          internalCyclesObserved: agentCycleLedger.valid && agentCycleLedger.records.length > 0,
          taskExecutorEnabled: false,
          executionState: agentCycleLedger.valid && agentCycleLedger.records.length > 0 ? 'internal_cycles_observed' : 'not_observed',
          executionObserved: agentCycleLedger.valid && agentCycleLedger.records.length > 0,
          cyclesObservedCount: agentCycleLedger.valid ? agentCycleLedger.totalRecords : 0,
          cycleConfiguration: inspectAgentCycleConfig(env),
          cycleLedger: agentCycleLedger,
          modelReasoningObserved: reasoningObserved,
          modelReasoningCallsObserved: modelUsage.state === 'valid' ? modelUsage.successfulCalls : null,
          tools: { state: 'not_supported_by_model_protocol', observedCount: null },
          businessTaskExecution: taskExecutionEvidence,
          canApprove: AGENT_REGISTRY.some((agent) => agent.mayApprove),
        },
        externalActionsEnabled: false,
        diagnostics: inspectSystemHealth({
          workerRequestObserved: true,
          integrations: {
            queue: 'not_connected',
            database: previewD1.state,
            radar: radarSnapshotAvailable ? 'read_only_snapshot_available' : 'read_only_not_connected',
            model: 'not_enabled',
          },
          radarSnapshot, databaseSnapshot: previewD1, agentCycleLedger,
          routineLedger, routineConfig: inspectRoutineExecutionConfig(env), agentCycleConfig: inspectAgentCycleConfig(env),
        }),
        runtime: {
          generatedAt,
          release: {
            id: runtimeCommit ?? ADMIN_WORKER_RELEASE,
            version: ADMIN_WORKER_RELEASE,
            versionId: env?.CF_VERSION_METADATA?.id ?? null,
            deploymentTag: env?.CF_VERSION_METADATA?.tag ?? null,
            commit: runtimeCommit,
            deployedAt: env?.CF_VERSION_METADATA?.timestamp ?? null,
            environment: 'preview_expected',
            scope: 'admin_worker_source',
          },
          radarSnapshot,
          modelProvider: { ...modelProvider, usage: modelUsage, reasoningObserved,
            lastAgentId: modelUsage.lastAgentId, lastSuccessAt: modelUsage.lastSuccessAt },
          agentEvidence: {
            registered: { state: 'verified_static_registry', count: AGENT_REGISTRY.length },
            modelReasoning: { state: reasoningObserved ? 'real_inference_observed' : modelUsage.state === 'unavailable' ? 'not_verified' : 'not_observed',
              successfulCalls: modelUsage.state === 'valid' ? modelUsage.successfulCalls : 0,
              lastAgentId: modelUsage.lastAgentId, lastSuccessAt: modelUsage.lastSuccessAt },
            tools: { state: 'not_supported_by_model_protocol', observedCount: null },
            businessTasks: taskExecutionEvidence,
          },
          radarAgent: inspectRadarAgentCycleState(agentCycleLedger),
          agentCycles: { configuration: inspectAgentCycleConfig(env), ledger: agentCycleLedger, externalEffects: false },
          database: previewD1,
          internalRoutines: inspectRoutineExecutionConfig(env), routineLedger,
          approvalBoundary: {
            protocol: 'WLF-OWNER-APPROVAL/1',
            state: 'prepared_not_routed',
            nonceIssueEnabled: false,
            nonceConsumeEnabled: false,
            sensitiveHandlersEnabled: false,
            executorNonceEndpointExposed: false,
            taskReviewEndpointExposed: true,
            humanOwnerRequired: true,
            agentSelfApprovalAllowed: false,
            accessBoundNonce: true,
            payloadHashBound: true,
            atomicConsumeWithLeaseAuditPrepared: true,
            atomicConsumeWithLeaseAuditEnabled: false,
            executorRuntimeWired: false,
            killSwitches: {
              nonceIssue: 'OFF', nonceConsume: 'OFF', sensitiveHandlers: 'OFF', executor: 'OFF',
            },
          },
        },
      });
    }

    if (url.pathname === '/api/neuralese/tasks') {
      const contentType = 'application/json; charset=utf-8';
      if (!env?.DB) {
        const body = {
          version: 'WLF-NEURALESE-VIEW/1',
          status: 'unavailable',
          valid: false,
          source: 'd1_read_only_snapshot',
          readOnly: true,
          executionStarted: false,
          taskCount: null,
          tasks: [],
          reason: 'd1_binding_not_configured',
        };
        return request.method === 'HEAD'
          ? secureResponse(null, 503, contentType)
          : jsonResponse(body, 503);
      }

      try {
        const snapshot = await inspectD1NeuraleseRuntime(env.DB);
        if (!snapshot.valid) {
          const body = {
            version: 'WLF-NEURALESE-VIEW/1',
            status: snapshot.status === 'invalid' ? 'invalid' : 'unavailable',
            valid: false,
            source: 'd1_read_only_snapshot',
            readOnly: true,
            executionStarted: false,
            taskCount: null,
            tasks: [],
            reason: snapshot.status === 'invalid'
              ? 'audit_or_runtime_validation_failed'
              : 'audit_snapshot_unavailable',
          };
          return request.method === 'HEAD'
            ? secureResponse(null, 503, contentType)
            : jsonResponse(body, 503);
        }

        const tasks = snapshot.tasks.map((task) => ({
          taskId: task.taskId,
          state: task.state,
          approvalStatus: task.approvalStatus,
          executionStatus: task.execution.status,
          executionObserved: task.executionObserved,
          reviewRequired: task.reviewRequired,
          lastEvent: task.lastEvent,
          lastEventAt: task.lastEventAt,
          eventCount: task.eventCount,
        }));
        const body = {
          version: 'WLF-NEURALESE-VIEW/1',
          status: 'valid',
          valid: true,
          source: 'd1_read_only_snapshot',
          readOnly: true,
          executionStarted: false,
          taskCount: tasks.length,
          totalRecords: snapshot.totalRecords,
          tasks,
        };
        return request.method === 'HEAD'
          ? secureResponse(null, 200, contentType)
          : jsonResponse(body);
      } catch {
        const body = {
          version: 'WLF-NEURALESE-VIEW/1',
          status: 'unavailable',
          valid: false,
          source: 'd1_read_only_snapshot',
          readOnly: true,
          executionStarted: false,
          taskCount: null,
          tasks: [],
          reason: 'audit_snapshot_unavailable',
        };
        return request.method === 'HEAD'
          ? secureResponse(null, 503, contentType)
          : jsonResponse(body, 503);
      }
    }

    if (url.pathname === '/api/tasks' && (request.method === 'GET' || request.method === 'HEAD')) {
      if (!env?.DB) return databaseNotProvisioned();
      let store;
      try {
        store = await inspectTaskStore(env.DB);
      } catch {
        return jsonResponse({
          error: 'task_snapshot_unavailable',
          status: 'unavailable',
          readOnly: true,
          executionStarted: false,
          tasks: [],
        }, 503);
      }
      return taskSnapshotResponse(store.snapshot, store.metadata);
    }

    if (url.pathname === '/api/tasks' && request.method === 'POST') {
      if (!sameOriginMutation(request, url)) {
        return jsonResponse({ error: 'same_origin_required' }, 403);
      }
      const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
      if (contentType !== 'text/plain') {
        return jsonResponse({ error: 'text_plain_required' }, 415);
      }
      if (!env?.DB) return databaseNotProvisioned();

      let store;
      try {
        store = await inspectTaskStore(env.DB);
      } catch {
        return jsonResponse({ error: 'task_store_integrity_unavailable' }, 503);
      }
      if (!store.snapshot.valid || !store.metadata?.valid) {
        return jsonResponse({
          error: 'task_store_integrity_unavailable',
          status: store.snapshot.status,
          readOnly: true,
          executionStarted: false,
        }, 503);
      }

      const source = await readLimitedTextBody(request, MAX_NEURALESE_SOURCE_BYTES);
      if (!source.ok) return jsonResponse({ error: source.error }, source.status);

      let result;
      try {
        result = await enqueueNeuraleseTask(source.text, createD1QueueStorage(env.DB));
      } catch {
        return jsonResponse({ error: 'queue_storage_unavailable' }, 503);
      }
      if (result.state === 'DUPLICATE') return jsonResponse(result, 200);
      if (result.state !== 'BLOCKED') return jsonResponse(result, 201);
      const status = result.reason === 'invalid_neuralese_source' ? 400
        : result.reason === 'queue_transaction_failed' ? 503
          : 409;
      return jsonResponse(result, status);
    }

    if (approvalMatch && request.method === 'POST') {
      if (!sameOriginMutation(request, url)) {
        return jsonResponse({ error: 'same_origin_required' }, 403);
      }
      const contentType = request.headers.get('content-type')?.split(';')[0]?.trim();
      if (contentType !== 'application/json') {
        return jsonResponse({ error: 'application_json_required' }, 415);
      }
      if (!env?.DB) return databaseNotProvisioned();

      let store;
      try {
        store = await inspectTaskStore(env.DB);
      } catch {
        return jsonResponse({ error: 'task_store_integrity_unavailable' }, 503);
      }
      if (!store.snapshot.valid || !store.metadata?.valid) {
        return jsonResponse({
          error: 'task_store_integrity_unavailable',
          status: store.snapshot.status,
          readOnly: true,
          executionStarted: false,
        }, 503);
      }

      const bodyText = await readLimitedTextBody(request, MAX_APPROVAL_BODY_BYTES);
      if (!bodyText.ok) return jsonResponse({ error: bodyText.error }, bodyText.status);
      let body;
      try { body = JSON.parse(bodyText.text); } catch {
        return jsonResponse({ error: 'invalid_approval_request' }, 400);
      }
      if (body === null || typeof body !== 'object' || Array.isArray(body)
        || Object.keys(body).some((key) => key !== 'decision')
        || (body.decision !== 'approve' && body.decision !== 'reject')) {
        return jsonResponse({ error: 'invalid_approval_request' }, 400);
      }

      let result;
      try {
        result = await createD1ApprovalStorage(env.DB).decideTask(
          { taskId: approvalMatch[1], decision: body.decision },
          ctx?.access,
          { ownerEmail: env?.WLF_OWNER_EMAIL },
        );
      } catch {
        return jsonResponse({ error: 'approval_storage_unavailable' }, 503);
      }
      if (result.taskId && (result.state === 'READY'
        || (result.state === 'BLOCKED' && result.approvalStatus === 'rejected'))) {
        return jsonResponse(result, 200);
      }
      const status = result.reason === 'approval_task_not_found' ? 404
        : result.reason?.includes('storage') || result.reason?.includes('transaction')
          || result.reason === 'approval_audit_retry_exhausted' ? 503 : 409;
      return jsonResponse(result, status);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ error: 'not_found' }, 404);
    }

    const asset = ADMIN_UI[url.pathname];
    if (!asset) return secureResponse('Not Found', 404, 'text/plain; charset=utf-8');
    return secureResponse(request.method === 'HEAD' ? null : asset.body, 200, asset.type);
  },
  async scheduled(controller, env, ctx) {
    if (controller?.cron !== '0 * * * *') return;
    if (typeof ctx?.waitUntil !== 'function') return;
    if (!inspectRoutineExecutionConfig(env).enabled) return;
    ctx.waitUntil((async () => {
      await runPreviewRoutines({ env, db: env?.DB });
      if (!env?.DB) return;
      try {
        const [radarSnapshot, d1Integrity, goalSnapshot] = await Promise.all([
          fetchRadarSnapshot({ fetchImpl: env?.WLF_RADAR_FETCH ?? fetch }), inspectPreviewD1(env.DB), inspectGovernanceSnapshot(env.DB),
        ]);
        await runPreviewAgentCycles({ env, db: env.DB, context: { radarSnapshot, d1Integrity, goalSnapshot } });
      } catch {}
      try { await generateOwnerLearningProposals(env.DB, env); } catch {}
    })());
  },
};
