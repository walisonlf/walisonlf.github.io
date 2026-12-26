import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createAuditRecord, verifyAuditChain } from '../wlf-ai-os/audit.mjs';
import { inspectAuditSnapshot } from '../wlf-ai-os/audit-integrity.mjs';
import { readD1AuditSnapshot } from '../wlf-ai-os/d1-audit-reader.mjs';
import { createD1LeaseStorage } from '../wlf-ai-os/d1-lease-storage.mjs';
import { interpretNeuraleseHistory } from '../wlf-ai-os/neuralese-runtime.mjs';

const T0 = new Date('2026-12-26T12:00:00.000Z');
const at = (ms) => new Date(T0.getTime() + ms);
let taskSequence = 0;

function createDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const name of [
    '0001_wlf_ai_os_queue.sql',
    '0002_wlf_ai_os_approvals.sql',
    '0003_wlf_ai_task_metadata_immutable.sql',
    '0004_wlf_ai_os_task_lifecycle_guard.sql',
    '0005_wlf_ai_os_execution_leases.sql',
    '0006_wlf_ai_lease_queue_audit_integration.sql',
  ]) {
    sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  }

  const wrap = (sql, values = []) => ({
    bind: (...next) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values) }),
    run: async () => {
      if (/^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)) {
        return { success: true, results: sqlite.prepare(sql).all(...values) };
      }
      const info = sqlite.prepare(sql).run(...values);
      return { success: true, meta: { changes: Number(info.changes) } };
    },
  });

  const db = {
    prepare: (sql) => wrap(sql),
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { sqlite, db };
}

function seedTask(sqlite, suffix = '') {
  taskSequence += 1;
  const id = '11111111-1111-4111-8111-' + String(taskSequence).padStart(12, '0');
  const createdAt = T0.toISOString();
  const expiresAt = '2026-12-27T12:00:00.000Z';
  sqlite.prepare(
    "INSERT INTO wlf_ai_tasks (" +
    "task_id, action, agent, risk, state, requires_approval, approval_status, " +
    "idempotency_key, payload_ref, evidence_json, created_at, expires_at" +
    ") VALUES (?, 'test_action', 'central', 'R1', 'READY', 0, 'not_required', ?, 'wlf://test/payload', '[]', ?, ?)"
  ).run(id, 'audit-integration-' + taskSequence + suffix, createdAt, expiresAt);

  const legacy = createAuditRecord({
    taskId: id,
    event: 'TASK.PLANNED',
    actor: 'central',
    decision: 'READY',
    reasonCode: 'within_autonomy_policy',
    occurredAt: createdAt,
    previousHash: null,
  });
  sqlite.prepare(
    "INSERT INTO wlf_ai_audit_events (" +
    "event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at, previous_hash, record_hash" +
    ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(
    legacy.eventId, legacy.protocol, legacy.taskId, legacy.event, legacy.actor,
    legacy.decision, legacy.reasonCode, legacy.occurredAt, legacy.previousHash, legacy.recordHash,
  );
  return { taskId: id, legacyHash: legacy.recordHash };
}

async function readState(sqlite, taskId) {
  return sqlite.prepare(
    "SELECT state, recovery_status, approval_status FROM wlf_ai_tasks WHERE task_id = ?"
  ).get(taskId);
}

test('lease lifecycle is projected into task state and a mixed WLF-AUDIT 1.0/1.1 chain', async () => {
  const { sqlite, db } = createDb();
  const { taskId, legacyHash } = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);

  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);
  assert.equal(claim.fencingToken, 1);
  assert.deepEqual({ ...await readState(sqlite, taskId) }, {
    state: 'RUNNING', recovery_status: 'NONE', approval_status: 'not_required',
  });

  const heartbeat = await leases.heartbeat({
    attemptId: claim.attemptId, fencingToken: 1, leaseMs: 60_000, now: at(10_000),
  });
  assert.equal(heartbeat.renewed, true);

  const reserved = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'integration-effect-0001', now: at(20_000),
  });
  assert.equal(reserved.reserved, true);

  const resolved = await leases.resolveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'integration-effect-0001', outcome: 'COMMITTED', now: at(30_000),
  });
  assert.equal(resolved.resolved, true);

  const finished = await leases.finishAttempt({
    attemptId: claim.attemptId, fencingToken: 1, outcome: 'COMPLETED', now: at(40_000),
  });
  assert.equal(finished.finished, true);
  assert.deepEqual({ ...await readState(sqlite, taskId) }, {
    state: 'SUCCEEDED', recovery_status: 'NONE', approval_status: 'not_required',
  });

  const mirror = sqlite.prepare(
    "SELECT event, audit_event_id, audit_record_hash FROM wlf_ai_lease_events WHERE task_id = ? ORDER BY rowid"
  ).all(taskId);
  assert.equal(mirror.length, 5);
  assert.ok(mirror.every((row) => typeof row.audit_event_id === 'string'
    && /^[a-f0-9]{64}$/i.test(row.audit_record_hash)));

  const snapshot = await readD1AuditSnapshot(db);
  assert.equal(snapshot.status, 'complete');
  assert.equal(snapshot.totalRecords, 6);
  assert.equal(snapshot.records[0].protocol, 'WLF-AUDIT/1.0');
  assert.equal(snapshot.records[0].recordHash, legacyHash);
  assert.ok(snapshot.records.slice(1).every((record) => record.protocol === 'WLF-AUDIT/1.1'));
  assert.deepEqual(verifyAuditChain(snapshot.records), { valid: true, errors: [] });
  assert.equal(inspectAuditSnapshot(snapshot.records, snapshot.head).valid, true);
  assert.equal(snapshot.records.at(-1).recordHash, snapshot.head.head_hash);

  const started = snapshot.records.find((record) => record.event === 'EXECUTION.STARTED');
  const effect = snapshot.records.find((record) => record.event === 'EFFECT.RESERVED');
  assert.equal(started.attemptId, claim.attemptId);
  assert.equal(started.fencingToken, 1);
  assert.equal(started.effectKey, null);
  assert.equal(effect.attemptId, claim.attemptId);
  assert.equal(effect.fencingToken, 1);
  assert.equal(effect.effectKey, 'integration-effect-0001');

  const runtime = interpretNeuraleseHistory(snapshot.records);
  assert.equal(runtime.valid, true);
  assert.equal(runtime.tasks[0].state, 'SUCCEEDED');
  assert.equal(runtime.tasks[0].recoveryStatus, 'NONE');
  assert.equal(runtime.tasks[0].execution.status, 'succeeded');
});

test('recovery without effects is audited and leaves the canonical task BLOCKED', async () => {
  const { sqlite, db } = createDb();
  const { taskId } = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);

  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].state, 'ABANDONED');
  assert.equal(recovered[0].automaticRetry, false);
  assert.deepEqual({ ...await readState(sqlite, taskId) }, {
    state: 'BLOCKED', recovery_status: 'RECOVERABLE_NO_EFFECTS', approval_status: 'not_required',
  });

  const attemptedRequeue = await leases.claimTask({ taskId, leaseMs: 60_000, now: at(62_000) });
  assert.equal(attemptedRequeue.claimed, false);

  const snapshot = await readD1AuditSnapshot(db);
  assert.equal(verifyAuditChain(snapshot.records).valid, true);
  const runtime = interpretNeuraleseHistory(snapshot.records);
  assert.equal(runtime.valid, true);
  assert.equal(runtime.tasks[0].state, 'BLOCKED');
  assert.equal(runtime.tasks[0].recoveryStatus, 'RECOVERABLE_NO_EFFECTS');
  assert.equal(runtime.tasks[0].reviewRequired, false);
});

test('recovery with a reserved effect requires review and cannot be re-claimed', async () => {
  const { sqlite, db } = createDb();
  const { taskId } = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);
  assert.equal((await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'integration-effect-ambiguous', now: at(10_000),
  })).reserved, true);

  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].state, 'REVIEW_REQUIRED');
  assert.deepEqual({ ...await readState(sqlite, taskId) }, {
    state: 'BLOCKED', recovery_status: 'REVIEW_REQUIRED', approval_status: 'not_required',
  });
  assert.equal((await leases.claimTask({ taskId, leaseMs: 60_000, now: at(62_000) })).claimed, false);

  const snapshot = await readD1AuditSnapshot(db);
  assert.equal(verifyAuditChain(snapshot.records).valid, true);
  assert.ok(snapshot.records.some((record) => record.event === 'EXECUTION.REVIEW_REQUIRED'));
  const runtime = interpretNeuraleseHistory(snapshot.records);
  assert.equal(runtime.valid, true);
  assert.equal(runtime.tasks[0].state, 'BLOCKED');
  assert.equal(runtime.tasks[0].recoveryStatus, 'REVIEW_REQUIRED');
  assert.equal(runtime.tasks[0].reviewRequired, true);
});

test('the 1.1 hash binds attempt and fencing metadata; tampering is detected', async () => {
  const { sqlite, db } = createDb();
  const { taskId } = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);
  const snapshot = await readD1AuditSnapshot(db);
  const startedIndex = snapshot.records.findIndex((record) => record.event === 'EXECUTION.STARTED');
  const changed = snapshot.records.map((record) => ({ ...record }));
  changed[startedIndex].fencingToken = 99;
  assert.equal(verifyAuditChain(changed).valid, false);
});

test('a forged terminal event cannot project a task whose attempt is still ACTIVE', async () => {
  const { sqlite, db } = createDb();
  const { taskId } = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, true);
  const head = sqlite.prepare(
    'SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1'
  ).get();
  assert.throws(() => sqlite.prepare(
    "INSERT INTO wlf_ai_audit_events_v11 (" +
    "event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at, " +
    "previous_hash, record_hash, attempt_id, fencing_token, effect_key" +
    ") VALUES (?, 'WLF-AUDIT/1.1', ?, 'EXECUTION.SUCCEEDED', 'system', 'SUCCEEDED', " +
    "'execution_succeeded', ?, ?, ?, ?, 1, NULL)"
  ).run(
    '22222222-2222-4222-8222-222222222222',
    taskId,
    at(5_000).toISOString(),
    head.head_hash,
    'a'.repeat(64),
    claim.attemptId,
  ), /wlf_audit_v11_event_not_corresponding_to_transition/);
});
