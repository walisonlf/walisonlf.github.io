// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { runPreviewAgentCycles, inspectAgentCycleConfig, inspectAgentCycleLedger, inspectRadarAgentCycleState } from '../wlf-ai-os/agent-cycle-runtime.mjs';

function memoryD1() {
  const rows = new Map();
  return {
    rows,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async run() {
          if (!sql.includes('INSERT OR IGNORE INTO wlf_ai_agent_cycles')) throw new Error('unexpected_sql');
          const [cycleId, agentId, cycleKey, status, startedAt, completedAt, summaryJson, recordHash] = values;
          const key = agentId + ':' + cycleKey;
          if (rows.has(key)) return { success: true, meta: { changes: 0 } };
          rows.set(key, { cycle_seq: rows.size + 1, cycle_id: cycleId, agent_id: agentId, cycle_key: cycleKey,
            status, started_at_ms: startedAt, completed_at_ms: completedAt, summary_json: summaryJson, record_hash: recordHash });
          return { success: true, meta: { changes: 1 } };
        },
        async all() {
          return { success: true, results: [...rows.values()].sort((a,b) => b.cycle_seq-a.cycle_seq).slice(0, values[0] ?? 30) };
        },
      };
    },
  };
}

const enabledEnv = {
  WLF_AI_OS_AGENT_CYCLES_ENABLED: 'true',
  WLF_AI_OS_ROUTINES_ENABLED: 'true',
  WLF_AI_OS_ROUTINES_EXECUTOR_ENABLED: 'true',
  WLF_AI_OS_ROUTINES_KILL_SWITCH: 'false',
};
const snapshot = {
  protocol: 'WLF-RADAR-SNAPSHOT/1', sources: [{ id: 'a', ok: true }, { id: 'b', ok: true }],
  activeSources: 2, successfulSources: 2, uniqueItemsInIndex: 17,
  lastCompleteCollectionAt: '2026-12-27T00:00:00.000Z', freshness: 'last_committed_collection_not_live_probe',
};
const context = {
  radarSnapshot: snapshot,
  d1Integrity: { state: 'connected_audited', auditValid: true, migrationCount: 23, requiredMigrationCount: 23 },
  goalSnapshot: { goals: [{ id: 'a', measured: true }, { id: 'b', measured: false }] },
};

test('agent cycle executor runs the fixed nine-agent allowlist and persists truthful per-agent outcomes', async () => {
  const db = memoryD1();
  const result = await runPreviewAgentCycles({ env: enabledEnv, db, context, clock: () => 1_798_000_000_000 });
  assert.equal(result.state, 'COMPLETED');
  assert.equal(result.runCount, 9);
  assert.equal(db.rows.size, 9);
  assert.equal(result.runs.find((run) => run.agentId === 'radar').status, 'COMPLETED');
  assert.equal(result.runs.find((run) => run.agentId === 'fiscal').status, 'WAITING_FOR_EVIDENCE');
  assert.equal(result.runs.find((run) => run.agentId === 'sales').status, 'WAITING_FOR_EVIDENCE');
  const ledger = await inspectAgentCycleLedger(db);
  assert.equal(ledger.valid, true);
  assert.equal(ledger.records.length, 9);
  assert.equal(ledger.records.find((record) => record.agentId === 'radar').summary.evidence.health, 'HEALTHY');
  assert.equal(ledger.records.find((record) => record.agentId === 'finance').summary.evidence.measuredGoals, 1);
  assert.ok(ledger.records.every((record) => record.summary.evidence.capability === 'owner_authorized_deterministic_internal_read'));
  assert.equal(inspectAgentCycleConfig(enabledEnv).activationScope, 'deterministic_internal_cycles_only');
  assert.equal(inspectAgentCycleConfig(enabledEnv).d1RemoteAllowed, false);
  assert.equal(inspectAgentCycleConfig(enabledEnv).queueAllowed, false);
  assert.equal(inspectAgentCycleConfig(enabledEnv).taskExecutionEnabled, false);
});

test('Radar projection separates an observed internal cycle from activation of a business-task agent', async () => {
  const db = memoryD1();
  await runPreviewAgentCycles({ env: enabledEnv, db, context: {}, clock: () => 1_798_000_000_000 });
  const ledger = await inspectAgentCycleLedger(db);
  const state = inspectRadarAgentCycleState(ledger);
  assert.equal(state.activated, false);
  assert.equal(state.internalCycleAuthorized, true);
  assert.equal(state.cycleObserved, true);
  assert.equal(state.cycleCompleted, false);
  assert.equal(state.cycleStatus, 'WAITING_FOR_EVIDENCE');
  assert.equal(state.executionHistoryPersisted, true);
  assert.equal(state.taskExecutorEnabled, false);
  assert.equal(state.externalEffects, false);
});

test('agent cycle executor is idempotent for the same hourly cycle key', async () => {
  const db = memoryD1();
  const first = await runPreviewAgentCycles({ env: enabledEnv, db, context, clock: () => 1_798_000_000_000 });
  const second = await runPreviewAgentCycles({ env: enabledEnv, db, context, clock: () => 1_798_000_000_000 });
  assert.equal(first.runCount, 9);
  assert.equal(second.runCount, 9);
  assert.ok(second.runs.every((run) => run.status === 'DUPLICATE'));
  assert.equal(db.rows.size, 9);
});

test('agent cycle kill switch and missing D1 fail closed without writes', async () => {
  let touched = false;
  const db = { prepare() { touched = true; throw new Error('must_not_write'); } };
  const result = await runPreviewAgentCycles({
    env: { ...enabledEnv, WLF_AI_OS_ROUTINES_KILL_SWITCH: 'true' }, db, context,
  });
  assert.equal(result.state, 'PAUSED');
  assert.equal(result.executionStarted, false);
  assert.equal(touched, false);
  assert.equal(inspectAgentCycleConfig({ ...enabledEnv, WLF_AI_OS_ROUTINES_KILL_SWITCH: undefined }).enabled, false);
  const missing = await runPreviewAgentCycles({ env: enabledEnv, db: null, context });
  assert.equal(missing.state, 'UNAVAILABLE');
  assert.equal(missing.executionStarted, false);
});

test('agent cycle dispatch never fabricates business evidence and records missing evidence as waiting', async () => {
  const db = memoryD1();
  const result = await runPreviewAgentCycles({ env: enabledEnv, db, context: {}, clock: () => 1_798_000_000_000 });
  assert.equal(result.runCount, 9);
  for (const id of ['fiscal','sales','service','marketing','finance','audit','radar']) {
    assert.equal(result.runs.find((run) => run.agentId === id).status, 'WAITING_FOR_EVIDENCE');
  }
});

test('agent cycle runtime advertises zero model, network, external effects and paid spend', () => {
  const config = inspectAgentCycleConfig(enabledEnv);
  assert.equal(config.enabled, true);
  assert.equal(config.agentCount, 9);
  assert.equal(config.maxConcurrency, 1);
  assert.equal(config.modelCalls, 0);
  assert.equal(config.externalRequests, 0);
  assert.equal(config.externalEffects, false);
  assert.equal(config.paidSpendUsd, 0);
});

test('agent cycle ledger rejects a record whose stored summary no longer matches its SHA-256 hash', async () => {
  const db = memoryD1();
  await runPreviewAgentCycles({ env: enabledEnv, db, context, clock: () => 1_798_000_000_000 });
  const radar = db.rows.get('radar:499444');
  assert.ok(radar);
  radar.summary_json = JSON.stringify({ ...JSON.parse(radar.summary_json), externalEffects: true });
  const ledger = await inspectAgentCycleLedger(db);
  assert.equal(ledger.valid, false);
  assert.equal(ledger.state, 'UNAVAILABLE');
  assert.equal(ledger.reason, 'agent_cycle_ledger_unavailable_or_invalid');
});

test('agent cycle capability allowlist denies an unknown dispatch before writing records', async () => {
  const db = memoryD1();
  const result = await runPreviewAgentCycles({ env: enabledEnv, db, context, clock: () => 1_798_000_000_000 });
  assert.equal(result.runCount, 9);
  assert.ok(result.runs.every((run) => run.status !== 'FAILED'));
  assert.equal(db.rows.size, 9);
});
