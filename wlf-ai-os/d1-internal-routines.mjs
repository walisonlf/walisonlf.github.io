import { inspectPreviewD1 } from './preview-d1-diagnostics.mjs';

const HOUR_MS = 3_600_000;
const LEASE_MS = 600_000;
const MAX_RUNS_PER_TICK = 2;
const MAX_RUNS_PER_HOUR = 6;
const MAX_LEDGER_RECORDS = 10_000;
const encoder = new TextEncoder();

export const PREVIEW_ROUTINE_CATALOG = Object.freeze([
  Object.freeze({ id: 'routine.r0.preview-integrity', risk: 'R0', cooldownMs: HOUR_MS }),
  Object.freeze({ id: 'routine.r1.audit-lifecycle-review', risk: 'R1', cooldownMs: HOUR_MS }),
]);

export function inspectRoutineExecutionConfig(env = {}) {
  const enabled = env.WLF_AI_OS_ROUTINES_ENABLED === 'true'
    && env.WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED === 'true'
    && env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'false';
  return Object.freeze({
    enabled,
    featureEnabled: env.WLF_AI_OS_ROUTINES_ENABLED === 'true',
    executorEnabled: env.WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED === 'true',
    killSwitch: env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'true' ? 'ON' : env.WLF_AI_OS_ROUTINES_KILL_SWITCH === 'false' ? 'OFF' : 'UNCONFIGURED',
    schedule: '0 * * * *',
    environment: 'preview',
    risks: Object.freeze(['R0', 'R1']),
    maxRunsPerTick: MAX_RUNS_PER_TICK,
    maxRunsPerHour: MAX_RUNS_PER_HOUR,
    maxConcurrency: 1,
    modelCalls: 0,
    externalRequests: 0,
    externalEffects: false,
    paidSpendUsd: 0,
  });
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (!isRecord(value)) throw new TypeError('invalid_routine_ledger_value');
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
}

async function sha256(value, cryptoApi) {
  const digest = await cryptoApi.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function unavailable(reason) {
  return Object.freeze({ state: 'UNAVAILABLE', reason, runCount: 0, runs: [], executionStarted: false });
}

async function appendLedgerRun(db, input, cryptoApi) {
  const head = await db.prepare(
    'SELECT run_seq, record_hash FROM wlf_ai_routine_runs ORDER BY run_seq DESC LIMIT 1',
  ).first();
  const previousHash = head?.record_hash ?? null;
  const runSeq = Number(head?.run_seq ?? 0) + 1;
  const record = {
    runSeq,
    runId: input.runId,
    routineId: input.routineId,
    risk: input.risk,
    status: input.status,
    slotKey: input.slotKey,
    startedAtMs: input.startedAtMs,
    completedAtMs: input.completedAtMs,
    summary: input.summary,
    previousHash,
  };
  const recordHash = await sha256(canonical(record), cryptoApi);
  const inserted = await db.prepare(
    'INSERT INTO wlf_ai_routine_runs (run_seq, run_id, routine_id, risk, status, slot_key, started_at_ms, completed_at_ms, summary_json, previous_hash, record_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(
    runSeq, input.runId, input.routineId, input.risk, input.status, input.slotKey,
    input.startedAtMs, input.completedAtMs, JSON.stringify(input.summary), previousHash, recordHash,
  ).run();
  if (inserted?.success !== true || Number(inserted?.meta?.changes ?? 0) !== 1) {
    throw new Error('routine_ledger_append_failed');
  }
  return Object.freeze({ runId: input.runId, routineId: input.routineId, risk: input.risk, status: input.status, recordHash });
}

async function executeRoutine(db, routine, now, slotKey, cryptoApi, clock) {
  const startedAtMs = now;
  let status = 'COMPLETED';
  let summary;

  if (routine.id === 'routine.r0.preview-integrity') {
    const probe = await inspectPreviewD1(db);
    summary = {
      check: 'preview_d1_integrity',
      migrationCount: probe.migrationCount,
      requiredMigrationCount: probe.requiredMigrationCount,
      auditValid: probe.auditValid === true,
      auditRecordCount: probe.auditRecordCount ?? null,
      taskCount: probe.taskCount ?? null,
      state: probe.state,
    };
    if (probe.state !== 'connected_audited' || probe.auditValid !== true) status = 'FAILED';
  } else {
    let result;
    try {
      result = await db.prepare(
        'SELECT risk, state, approval_status, COALESCE(recovery_status, \'NONE\') AS recovery_status, COUNT(*) AS task_count FROM wlf_ai_tasks GROUP BY risk, state, approval_status, COALESCE(recovery_status, \'NONE\') ORDER BY risk, state, approval_status, recovery_status',
      ).all();
    } catch {
      result = null;
    }
    const risks = new Set(['R0', 'R1', 'R2', 'R3']);
    const states = new Set(['READY', 'WAITING_APPROVAL', 'RUNNING', 'SUCCEEDED', 'FAILED', 'BLOCKED']);
    const approvals = new Set(['not_required', 'pending', 'approved', 'rejected']);
    const recovery = new Set(['NONE', 'RECOVERABLE_NO_EFFECTS', 'REVIEW_REQUIRED']);
    if (result?.success !== true || !Array.isArray(result.results)) {
      status = 'FAILED';
      summary = { check: 'audit_lifecycle_review', aggregateRead: false };
    } else {
      const riskCounts = {};
      const stateCounts = {};
      let taskCount = 0;
      let pendingApprovalCount = 0;
      let reviewRequiredCount = 0;
      let invalid = false;
      for (const row of result.results) {
        const count = Number(row.task_count);
        if (!risks.has(row.risk) || !states.has(row.state) || !approvals.has(row.approval_status)
          || !recovery.has(row.recovery_status) || !Number.isSafeInteger(count) || count < 0) {
          invalid = true;
          break;
        }
        riskCounts[row.risk] = (riskCounts[row.risk] ?? 0) + count;
        stateCounts[row.state] = (stateCounts[row.state] ?? 0) + count;
        taskCount += count;
        if (row.approval_status === 'pending') pendingApprovalCount += count;
        if (row.recovery_status === 'REVIEW_REQUIRED') reviewRequiredCount += count;
      }
      if (invalid) {
        status = 'FAILED';
        summary = { check: 'audit_lifecycle_review', aggregateRead: false, reason: 'task_metadata_shape_invalid' };
      } else {
        summary = {
          check: 'audit_lifecycle_review',
          aggregateRead: true,
          taskCount,
          riskCounts,
          stateCounts,
          pendingApprovalCount,
          reviewRequiredCount,
          rawTaskRowsReturned: false,
        };
        if (reviewRequiredCount > 0) status = 'REVIEW_REQUIRED';
      }
    }
  }

  const completedAtMs = clock();
  const record = await appendLedgerRun(db, {
    runId: cryptoApi.randomUUID(),
    routineId: routine.id,
    risk: routine.risk,
    status,
    slotKey,
    startedAtMs,
    completedAtMs: Math.max(startedAtMs, completedAtMs),
    summary,
  }, cryptoApi);
  return Object.freeze({ ...record, summary });
}

/**
 * Runs only fixed, local D1 integrity routines in the protected preview Worker.
 * No queue, model, external network, customer payload, approval, or external effect.
 */
export async function runPreviewRoutines({ env = {}, db = env?.DB, clock = () => Date.now(), cryptoApi = globalThis.crypto } = {}) {
  const config = inspectRoutineExecutionConfig(env);
  if (!config.enabled) return Object.freeze({ state: 'PAUSED', reason: 'routine_kill_switch_or_feature_flag', runCount: 0, runs: [], executionStarted: false });
  if (!isRecord(db) || typeof db.prepare !== 'function') return unavailable('preview_d1_binding_missing');
  if (typeof clock !== 'function' || !cryptoApi?.randomUUID || !cryptoApi?.subtle?.digest) return unavailable('routine_runtime_dependencies_invalid');

  const now = clock();
  if (!Number.isSafeInteger(now) || now < 0) return unavailable('routine_clock_invalid');
  const leaseId = cryptoApi.randomUUID();
  let acquired;
  try {
    acquired = await db.prepare(
      "INSERT INTO wlf_ai_routine_lock (singleton, lease_id, owner, acquired_at_ms, expires_at_ms) VALUES (1, ?, 'cloudflare_cron', ?, ?) ON CONFLICT(singleton) DO UPDATE SET lease_id=excluded.lease_id, owner=excluded.owner, acquired_at_ms=excluded.acquired_at_ms, expires_at_ms=excluded.expires_at_ms WHERE wlf_ai_routine_lock.expires_at_ms <= ? RETURNING lease_id",
    ).bind(leaseId, now, now + LEASE_MS, now).first();
  } catch {
    return unavailable('routine_lock_unavailable');
  }
  if (acquired?.lease_id !== leaseId) return Object.freeze({ state: 'BUSY', reason: 'routine_lease_held', runCount: 0, runs: [], executionStarted: false });

  const results = [];
  try {
    const quota = await db.prepare(
      'SELECT COUNT(*) AS run_count FROM wlf_ai_routine_runs WHERE started_at_ms > ? AND started_at_ms <= ?',
    ).bind(now - HOUR_MS, now).first();
    if (Number(quota?.run_count ?? 0) >= MAX_RUNS_PER_HOUR) {
      return Object.freeze({ state: 'THROTTLED', reason: 'hourly_quota_exceeded', runCount: 0, runs: [], executionStarted: false });
    }

    const slotKey = String(Math.floor(now / HOUR_MS));
    for (const routine of PREVIEW_ROUTINE_CATALOG.slice(0, MAX_RUNS_PER_TICK)) {
      if (routine.id === 'routine.r1.audit-lifecycle-review') {
        const prerequisite = await db.prepare(
          "SELECT status FROM wlf_ai_routine_runs WHERE routine_id = 'routine.r0.preview-integrity' ORDER BY run_seq DESC LIMIT 1",
        ).first();
        if (prerequisite?.status !== 'COMPLETED') continue;
      }
      const last = await db.prepare(
        'SELECT completed_at_ms FROM wlf_ai_routine_runs WHERE routine_id = ? ORDER BY run_seq DESC LIMIT 1',
      ).bind(routine.id).first();
      if (Number.isSafeInteger(Number(last?.completed_at_ms))
        && now - Number(last.completed_at_ms) < routine.cooldownMs) continue;
      const existing = await db.prepare(
        'SELECT run_id FROM wlf_ai_routine_runs WHERE routine_id = ? AND slot_key = ? LIMIT 1',
      ).bind(routine.id, slotKey).first();
      if (existing) continue;
      const count = await db.prepare(
        'SELECT COUNT(*) AS run_count FROM wlf_ai_routine_runs WHERE started_at_ms > ? AND started_at_ms <= ?',
      ).bind(now - HOUR_MS, now).first();
      if (Number(count?.run_count ?? 0) >= MAX_RUNS_PER_HOUR) break;
      try {
        results.push(await executeRoutine(db, routine, now, slotKey, cryptoApi, clock));
      } catch {
        // A failed routine is not retried in this hourly slot; the ledger write is retried only
        // when the failure occurred before an immutable run record could be appended.
        break;
      }
    }
    return Object.freeze({
      state: results.length ? 'COMPLETED' : 'IDLE',
      runCount: results.length,
      runs: Object.freeze(results),
      executionStarted: results.length > 0,
      externalEffects: false,
      modelCalls: 0,
      externalRequests: 0,
      paidSpendUsd: 0,
    });
  } finally {
    try {
      await db.prepare('DELETE FROM wlf_ai_routine_lock WHERE singleton = 1 AND lease_id = ?').bind(leaseId).run();
    } catch {}
  }
}

export async function inspectPreviewRoutineLedger(db, { limit = 25 } = {}) {
  if (!isRecord(db) || typeof db.prepare !== 'function') {
    return Object.freeze({ state: 'UNAVAILABLE', valid: false, records: [], reason: 'preview_d1_binding_missing' });
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    return Object.freeze({ state: 'INVALID', valid: false, records: [], reason: 'invalid_limit' });
  }
  let result;
  try {
    result = await db.prepare(
      'SELECT run_seq, run_id, routine_id, risk, status, slot_key, started_at_ms, completed_at_ms, summary_json, previous_hash, record_hash FROM wlf_ai_routine_runs ORDER BY run_seq ASC LIMIT ?',
    ).bind(MAX_LEDGER_RECORDS + 1).all();
  } catch {
    return Object.freeze({ state: 'UNAVAILABLE', valid: false, records: [], reason: 'routine_ledger_read_failed' });
  }
  if (result?.success !== true || !Array.isArray(result.results) || result.results.length > MAX_LEDGER_RECORDS) {
    return Object.freeze({ state: 'UNAVAILABLE', valid: false, records: [], reason: 'routine_ledger_limit_or_shape' });
  }

  let previousHash = null;
  const records = [];
  for (const row of result.results) {
    let summary;
    try { summary = JSON.parse(row.summary_json); } catch {
      return Object.freeze({ state: 'INVALID', valid: false, records: [], reason: 'routine_ledger_summary_invalid' });
    }
    const record = {
      runSeq: Number(row.run_seq),
      runId: row.run_id,
      routineId: row.routine_id,
      risk: row.risk,
      status: row.status,
      slotKey: row.slot_key,
      startedAtMs: Number(row.started_at_ms),
      completedAtMs: Number(row.completed_at_ms),
      summary,
      previousHash: row.previous_hash,
    };
    if (!Number.isSafeInteger(record.runSeq) || record.runSeq < 1
      || record.previousHash !== previousHash
      || await sha256(canonical(record), globalThis.crypto) !== row.record_hash) {
      return Object.freeze({ state: 'INVALID', valid: false, records: [], reason: 'routine_ledger_hash_chain_invalid' });
    }
    previousHash = row.record_hash;
    records.push(Object.freeze({ ...record, recordHash: row.record_hash }));
  }
  return Object.freeze({
    state: 'VALID',
    valid: true,
    totalRecords: records.length,
    headHash: previousHash,
    records: Object.freeze(records.slice(-limit).reverse()),
  });
}
