import { AGENT_SKILLS } from './skills/registry.mjs';
import { createIsolatedSkillRuntime } from './skills/runtime.mjs';

const ACTIONS = Object.freeze({
  synthetic_skill_prepare: Object.freeze({ risk: 'R0', agents: Object.freeze(['central','radar']), maxConcurrency: 1, maxCallsPerMinute: 12, maxCallsPerTask: 3, leaseMs: 5_000 }),
  synthetic_quality_review: Object.freeze({ risk: 'R1', agents: Object.freeze(['audit']), maxConcurrency: 1, maxCallsPerMinute: 8, maxCallsPerTask: 2, leaseMs: 5_000 }),
});
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,95}$/;
const encoder = new TextEncoder();
function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!value || typeof value !== 'object') throw new TypeError('invalid_synthetic_payload');
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}
async function hash(value, cryptoApi) {
  const result = await cryptoApi.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(result), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Single-isolate, memory-only synthetic executor. This is not a production
 * executor and deliberately has no handler registry, network, persistence,
 * queue, model, credentials or external-effect interface.
 */
/** @param {any} options @returns {any} */
export function createSyntheticR0Executor({
  env = {},
  cryptoApi = globalThis.crypto,
  clock = () => Date.now(),
  runtime = createIsolatedSkillRuntime({ env, cryptoApi, clock }),
  audit = () => {},
} = {}) {
  if (!cryptoApi?.subtle?.digest || typeof clock !== 'function' || typeof audit !== 'function') {
    throw new TypeError('invalid_synthetic_executor_dependencies');
  }
  const reservations = new Map();
  const taskCounters = new Map();
  const fencing = new Map();
  const calls = [];
  const events = [];
  let paused = false;
  let auditHead = '0'.repeat(64);

  const enabled = () => env.WLF_AI_OS_R0_EXECUTOR_ENABLED === 'true'
    && env.WLF_AI_OS_R0_EXECUTOR_KILL_SWITCH !== 'true' && !paused;

  let auditTail = Promise.resolve();
  async function appendAudit(event, details = {}) {
    const write = auditTail.then(async () => {
      const record = Object.freeze({
        sequence: events.length + 1,
        event,
        taskId: details.taskId ?? null,
        agentId: details.agentId ?? null,
        attemptId: details.attemptId ?? null,
        fencingToken: details.fencingToken ?? null,
        reservationId: details.reservationId ?? null,
        payloadHash: details.payloadHash ?? null,
        decision: details.decision ?? 'RECORDED',
        occurredAt: new Date(clock()).toISOString(),
        previousHash: auditHead,
      });
      const recordHash = await hash(canonical(record), cryptoApi);
      const committed = Object.freeze({ ...record, recordHash });
      events.push(committed);
      auditHead = recordHash;
      try { audit(Object.freeze({ event, taskId: record.taskId, agentId: record.agentId, decision: record.decision, recordHash })); } catch {}
      return committed;
    });
    auditTail = write.catch(() => {});
    return write;
  }

  function releaseReservation(reservation, state) {
    if (!reservation || reservation.state !== 'ACTIVE') return false;
    reservation.state = state;
    reservation.releasedAt = clock();
    reservations.set(reservation.reservationId, reservation);
    return true;
  }

  function reserve({ taskId, agentId, action, risk, payloadHash }) {
    if (!enabled()) return { allowed: false, reason: 'r0_executor_disabled' };
    if (!ID.test(String(taskId)) || !Object.hasOwn(AGENT_SKILLS, agentId)) return { allowed: false, reason: 'unknown_synthetic_task_or_agent' };
    const contract = ACTIONS[action];
    if (!contract || risk !== contract.risk || !['R0','R1'].includes(risk)) return { allowed: false, reason: 'synthetic_action_not_allowlisted' };
    if (!contract.agents.includes(agentId)) return { allowed: false, reason: 'synthetic_agent_scope_mismatch' };
    if (events.length >= 2_000 || taskCounters.size >= 500 && !taskCounters.has(taskId)) return { allowed: false, reason: 'synthetic_ledger_capacity_exceeded' };
    const now = clock();
    for (const item of reservations.values()) {
      if (item.state === 'ACTIVE' && item.expiresAt <= now) releaseReservation(item, 'EXPIRED');
    }
    const active = [...reservations.values()].filter((item) => item.state === 'ACTIVE' && item.agentId === agentId);
    if (active.length >= contract.maxConcurrency) return { allowed: false, reason: 'synthetic_concurrency_limit' };
    while (calls.length && calls[0] <= now - 60_000) calls.shift();
    const recent = calls;
    if (recent.length >= contract.maxCallsPerMinute) return { allowed: false, reason: 'synthetic_minute_quota_exceeded' };
    const taskCount = taskCounters.get(taskId) ?? 0;
    if (taskCount >= contract.maxCallsPerTask) return { allowed: false, reason: 'synthetic_task_quota_exceeded' };
    const fencingToken = (fencing.get(taskId) ?? 0) + 1;
    fencing.set(taskId, fencingToken);
    if (reservations.size >= 1_000) {
      for (const [key, item] of reservations) {
        if (item.state !== 'ACTIVE') reservations.delete(key);
        if (reservations.size < 900) break;
      }
    }
    if (reservations.size >= 1_000) return { allowed: false, reason: 'synthetic_reservation_capacity_exceeded' };
    const reservation = {
      reservationId: cryptoApi.randomUUID(), attemptId: cryptoApi.randomUUID(),
      taskId, agentId, action, risk, payloadHash, fencingToken,
      createdAt: now, expiresAt: now + contract.leaseMs, state: 'ACTIVE',
    };
    reservations.set(reservation.reservationId, reservation);
    taskCounters.set(taskId, taskCount + 1);
    calls.push(now);
    return { allowed: true, reservation, contract };
  }

  return Object.freeze({
    inspect() {
      return Object.freeze({
        enabled: enabled(), paused, mode: 'single_isolate_memory_only',
        reservations: reservations.size,
        activeReservations: [...reservations.values()].filter((item) => item.state === 'ACTIVE').length,
        auditEvents: events.length, auditHead,
        modelCalls: 0, toolInvocations: 0, externalRequests: 0,
        network: false, remotePersistence: false, queue: false, paidSpendUsd: 0,
      });
    },
    pause() { paused = true; return Object.freeze({ paused: true }); },
    resume() {
      if (env.WLF_AI_OS_R0_EXECUTOR_ENABLED !== 'true' || env.WLF_AI_OS_R0_EXECUTOR_KILL_SWITCH === 'true') {
        return Object.freeze({ resumed: false, reason: 'environment_kill_switch_active' });
      }
      paused = false;
      return Object.freeze({ resumed: true });
    },
    async run({ taskId, agentId = 'radar', action = 'synthetic_skill_prepare', risk = 'R0', fixture } = {}) {
      if (!enabled()) return Object.freeze({ state: 'BLOCKED', reason: 'r0_executor_disabled', executionStarted: false });
      if (!fixture || fixture.synthetic !== true) return Object.freeze({ state: 'BLOCKED', reason: 'synthetic_fixture_required', executionStarted: false });
      let payload;
      try { payload = canonical(fixture); } catch {
        return Object.freeze({ state: 'BLOCKED', reason: 'invalid_synthetic_fixture', executionStarted: false });
      }
      const payloadHash = await hash(payload, cryptoApi);
      const claimed = reserve({ taskId, agentId, action, risk, payloadHash });
      if (!claimed.allowed) {
        await appendAudit('R0.RESERVATION.DENIED', { taskId, agentId, payloadHash, decision: claimed.reason });
        return Object.freeze({ state: 'BLOCKED', reason: claimed.reason, executionStarted: false });
      }
      const { reservation, contract } = claimed;
      await appendAudit('R0.RESERVATION.CREATED', { ...reservation, decision: 'RESERVED' });
      // Yield once so a concurrent local task or pause can invalidate this lease.
      await Promise.resolve();
      const current = reservations.get(reservation.reservationId);
      if (!enabled() || !current || current.state !== 'ACTIVE'
        || fencing.get(taskId) !== reservation.fencingToken || clock() >= reservation.expiresAt) {
        releaseReservation(reservation, 'INTERRUPTED');
        await appendAudit('R0.EXECUTION.INTERRUPTED', { ...reservation, decision: 'KILL_SWITCH_OR_STALE_FENCE' });
        return Object.freeze({ state: 'INTERRUPTED', reason: 'kill_switch_or_stale_fence', fencingToken: reservation.fencingToken, executionStarted: false });
      }
      const skill = AGENT_SKILLS[agentId];
      const prepared = await runtime.run({
        agentId, skillId: skill.id, version: skill.version,
        input: { ...fixture, synthetic: true },
      });
      if (!enabled() || fencing.get(taskId) !== reservation.fencingToken || clock() >= reservation.expiresAt) {
        releaseReservation(reservation, 'INTERRUPTED');
        await appendAudit('R0.EXECUTION.INTERRUPTED', { ...reservation, decision: 'KILL_SWITCH_OR_STALE_FENCE' });
        return Object.freeze({ state: 'INTERRUPTED', reason: 'kill_switch_or_stale_fence', fencingToken: reservation.fencingToken, executionStarted: false });
      }
      if (prepared.state !== 'PREPARED') {
        releaseReservation(reservation, 'REJECTED');
        await appendAudit('R0.EXECUTION.BLOCKED', { ...reservation, decision: prepared.reason });
        return Object.freeze({ state: 'BLOCKED', reason: prepared.reason, executionStarted: false });
      }
      releaseReservation(reservation, 'COMPLETED');
      const finalEvent = await appendAudit('R0.EXECUTION.SIMULATED', { ...reservation, decision: 'SIMULATED_ONLY' });
      return Object.freeze({
        state: 'SIMULATED', taskId, agentId, action, risk,
        attemptId: reservation.attemptId, fencingToken: reservation.fencingToken,
        reservationId: reservation.reservationId, payloadHash,
        skillVersion: prepared.skillVersion, checklistItems: prepared.checklist.length,
        auditHash: finalEvent.recordHash, leaseMs: contract.leaseMs,
        executionStarted: false, handlerInvoked: false,
        modelCalls: 0, toolInvocations: 0, externalRequests: 0, paidSpendUsd: 0,
      });
    },
    async verifyAudit() {
      let previous = '0'.repeat(64);
      for (const record of events) {
        if (record.previousHash !== previous) return Object.freeze({ valid: false, reason: 'audit_chain_link_mismatch' });
        const { recordHash, ...unsigned } = record;
        if (await hash(canonical(unsigned), cryptoApi) !== recordHash) return Object.freeze({ valid: false, reason: 'audit_record_hash_mismatch' });
        previous = recordHash;
      }
      return Object.freeze({ valid: true, records: events.length, headHash: previous });
    },
  });
}


/**
 * Test/sandbox-only authorization override for a local SQLite R0 harness.
 * It is deliberately narrower than the production capability gate and grants
 * no capability to any live agent or Worker.
 */
export function authorizeSyntheticR0D1Request(request) {
  const allowed = request?.agentId === 'radar'
    && request?.action === 'classify_public_item'
    && request?.tool === 'classify_cached_public_item'
    && request?.resource === 'ephemeral_classification_buffer'
    && request?.operation === 'write'
    && request?.risk === 'R0'
    && request?.environment === 'preview'
    && request?.paidSpendUsd === 0
    && request?.externalRequests === 0
    && request?.modelCalls === 0
    && Number.isSafeInteger(request?.inputBytes)
    && request.inputBytes >= 0 && request.inputBytes <= 8_192
    && Number.isSafeInteger(request?.outputBytes)
    && request.outputBytes >= 0 && request.outputBytes <= 16_384;
  return Object.freeze({
    allowed,
    reason: allowed ? 'synthetic_r0_local_only' : 'synthetic_r0_scope_mismatch',
  });
}
