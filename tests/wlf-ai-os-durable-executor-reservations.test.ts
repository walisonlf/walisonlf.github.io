import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  createD1ExecutorReservationStore,
  hashExecutorPayload,
} from '../wlf-ai-os/d1-executor-reservation-storage.mjs';

const HASH = 'a'.repeat(64);
const UUID_A = '00000000-0000-4000-8000-000000000101';
const UUID_B = '00000000-0000-4000-8000-000000000102';
const UUID_C = '00000000-0000-4000-8000-000000000103';

function fakeDb() {
  const calls: Array<{ kind?: string; sql?: string; values?: unknown[]; statements?: Array<{ sql: string }> }> = [];
  return {
    calls,
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          return {
            sql, values,
            async run() { calls.push({ kind: 'run', sql, values }); return { success: true, meta: { changes: 1 } }; },
          };
        },
      };
    },
    async batch(statements: Array<{ sql: string }>) {
      calls.push({ kind: 'batch', statements });
      return statements.map(() => ({ success: true, meta: { changes: 1 } }));
    },
  };
}

test('payload hash is canonical across object key order and changes with content', async () => {
  const a = await hashExecutorPayload({ z: 2, a: { y: true, x: 1 } });
  const b = await hashExecutorPayload({ a: { x: 1, y: true }, z: 2 });
  const c = await hashExecutorPayload({ a: { x: 2, y: true }, z: 2 });
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('payload hash rejects unsupported and non-finite values', async () => {
  await assert.rejects(hashExecutorPayload({ value: undefined }), /payload_not_canonicalizable/);
  await assert.rejects(hashExecutorPayload({ value: Number.NaN }), /payload_not_canonicalizable/);
});

test('approval nonce cannot be issued without verified server-side owner identity', async () => {
  const db = fakeDb();
  const store = createD1ExecutorReservationStore(db);
  await assert.rejects(store.issueApprovalNonce({
    ownerVerified: false, ownerPrincipalHash: HASH, payloadHash: HASH,
    agentId: 'radar', action: 'classify_public_item', resource: 'ephemeral_classification_buffer',
    environment: 'preview', nonce: 'synthetic-one-time-nonce-0001',
    now: 1000, expiresAt: 2000,
  }), /owner_authentication_required/);
  assert.equal(db.calls.length, 0);
});

test('approval nonce binds owner, action, resource, environment and payload hash', async () => {
  const db = fakeDb();
  const store = createD1ExecutorReservationStore(db);
  const issued = await store.issueApprovalNonce({
    ownerVerified: true, ownerPrincipalHash: HASH, payloadHash: HASH,
    agentId: 'radar', action: 'classify_public_item', resource: 'ephemeral_classification_buffer',
    environment: 'preview', nonce: 'synthetic-one-time-nonce-0001',
    now: 1000, expiresAt: 2000,
  });
  assert.match(issued.nonceHash, /^[a-f0-9]{64}$/);
  assert.equal(issued.reusable, false);
  assert.match(db.calls[0]?.sql ?? '', /INSERT INTO wlf_ai_executor_approval_nonces/);
  assert.equal(db.calls[0]?.values?.[0], issued.nonceHash);
});

test('R2/R3 reservation requires a nonce and returns no execution claim', async () => {
  const db = fakeDb();
  const store = createD1ExecutorReservationStore(db);
  const base = {
    reservationId: UUID_A, taskId: UUID_B, attemptId: UUID_C, fencingToken: 1,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R2',
    environment: 'preview', payloadHash: HASH, ownerPrincipalHash: HASH,
    maxCallsPerMinute: 5, maxCallsPerTask: 3, maxConcurrency: 1,
    now: 1000, leaseMs: 10000,
  };
  await assert.rejects(store.reserve(base), /invalid_approval_nonce/);
  assert.equal(db.calls.length, 0);
  const result = await store.reserve({ ...base, approvalNonce: 'synthetic-one-time-nonce-0001' });
  assert.equal(result.reserved, true);
  assert.equal(result.nonceConsumed, true);
  assert.equal(result.executionStarted, false);
  assert.equal(db.calls[0]?.kind, 'batch');
  assert.match(db.calls[0]?.statements?.[0]?.sql ?? '', /INSERT INTO wlf_ai_executor_reservations/);
});

test('R0/R1 reservation rejects approval nonce and still reserves atomically', async () => {
  const db = fakeDb();
  const store = createD1ExecutorReservationStore(db);
  const result = await store.reserve({
    reservationId: UUID_A, taskId: UUID_B, attemptId: UUID_C, fencingToken: 2,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R0',
    environment: 'preview', payloadHash: HASH, ownerPrincipalHash: HASH,
    maxCallsPerMinute: 5, maxCallsPerTask: 3, maxConcurrency: 1,
    now: 1000, leaseMs: 10000,
  });
  assert.equal(result.reserved, true);
  assert.equal(result.nonceConsumed, false);
  await assert.rejects(store.reserve({
    reservationId: UUID_A, taskId: UUID_B, attemptId: UUID_C, fencingToken: 2,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R0',
    environment: 'preview', payloadHash: HASH, ownerPrincipalHash: HASH,
    approvalNonce: 'unexpected-nonce', maxCallsPerMinute: 5, maxCallsPerTask: 3,
    maxConcurrency: 1, now: 1000, leaseMs: 10000,
  }), /approval_not_expected_for_low_risk/);
});

test('lease expiry and quota bounds are validated before storage', async () => {
  const db = fakeDb();
  const store = createD1ExecutorReservationStore(db);
  await assert.rejects(store.reserve({
    reservationId: UUID_A, taskId: UUID_B, attemptId: UUID_C, fencingToken: 0,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R0',
    environment: 'preview', payloadHash: HASH, ownerPrincipalHash: HASH,
    maxCallsPerMinute: 5, maxCallsPerTask: 3, maxConcurrency: 1,
    now: 1000, leaseMs: 10000,
  }), /invalid_reservation_identity/);
  await assert.rejects(store.reserve({
    reservationId: UUID_A, taskId: UUID_B, attemptId: UUID_C, fencingToken: 1,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R0',
    environment: 'preview', payloadHash: HASH, ownerPrincipalHash: HASH,
    maxCallsPerMinute: 0, maxCallsPerTask: 3, maxConcurrency: 1,
    now: 1000, leaseMs: 10000,
  }), /invalid_maxCallsPerMinute/);
  assert.equal(db.calls.length, 0);
});

test('D1 migration encodes cross-isolate quota, concurrency, nonce replay and binding guards', async () => {
  const sql = await readFile(new URL('../migrations/0017_wlf_ai_os_durable_executor_reservations.sql', import.meta.url), 'utf8');
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_executor_reservations/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_executor_quota_events/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS wlf_ai_executor_approval_nonces/);
  assert.match(sql, /max_calls_per_minute/);
  assert.match(sql, /max_calls_per_task/);
  assert.match(sql, /max_concurrency/);
  assert.match(sql, /wlf_executor_nonce_replay/);
  assert.match(sql, /payload_hash=NEW\.payload_hash/);
  assert.match(sql, /owner_principal_hash=NEW\.owner_principal_hash/);
});


// Adversarial integration tests use real SQLite transactions (the engine family used by D1),
// all repository migrations, and the D1 binding surface. All fixtures are synthetic.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

function realSqliteD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  for (const name of [
    '0001_wlf_ai_os_queue.sql','0002_wlf_ai_os_approvals.sql',
    '0003_wlf_ai_task_metadata_immutable.sql','0004_wlf_ai_os_task_lifecycle_guard.sql',
    '0005_wlf_ai_os_execution_leases.sql','0006_wlf_ai_lease_queue_audit_integration.sql',
    '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql','0008_wlf_ai_os_owner_effect_reconciliation.sql',
    '0009_wlf_ai_os_independent_effect_review.sql','0010_wlf_ai_os_provider_trust_registry.sql',
    '0011_wlf_ai_os_cross_isolate_trust_guards.sql','0012_wlf_ai_os_human_authorization_ledger.sql',
    '0013_wlf_ai_os_owner_authorization_receipts.sql','0014_wlf_ai_os_owner_authorization_revocations.sql',
    '0015_wlf_ai_os_registry_mutation_idempotency.sql','0016_wlf_ai_os_owner_principal_attestations.sql',
    '0017_wlf_ai_os_durable_executor_reservations.sql',
  ]) sqlite.exec(readFileSync(new URL('../migrations/' + name, import.meta.url), 'utf8'));
  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...values as never[]) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...values as never[]) }),
    run: async () => {
      const result = sqlite.prepare(sql).run(...values as never[]);
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });
  return {
    sqlite,
    db: {
      prepare: (sql: string) => wrap(sql),
      batch: async (statements: Array<{ run: () => Promise<{ success: boolean; meta: { changes: number } }> }>) => {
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
    },
  };
}

function seedLease(sqlite: DatabaseSync, now: number) {
  const taskId = randomUUID();
  const attemptId = randomUUID();
  const expires = new Date(now + 120_000).toISOString();
  sqlite.prepare(`
    INSERT INTO wlf_ai_tasks (
      task_id, action, agent, risk, state, requires_approval, approval_status,
      idempotency_key, payload_ref, evidence_json, created_at, expires_at
    ) VALUES (?, 'classify_public_item', 'radar', 'R1', 'RUNNING', 0, 'not_required',
      ?, 'wlf://synthetic', '[]', ?, ?)
  `).run(taskId, 'synthetic-' + taskId, new Date(now).toISOString(), expires);
  sqlite.prepare(`
    INSERT INTO wlf_ai_task_attempts (
      attempt_id, task_id, fencing_token, state, claimed_at, heartbeat_at, lease_expires_at
    ) VALUES (?, ?, 1, 'ACTIVE', ?, ?, ?)
  `).run(attemptId, taskId, new Date(now).toISOString(), new Date(now).toISOString(), expires);
  return { taskId, attemptId };
}

function reservationInput(overrides: Record<string, unknown> = {}) {
  const now = 1_800_000_000_000;
  const owner = 'b'.repeat(64);
  return {
    reservationId: randomUUID(), taskId: '', attemptId: '', fencingToken: 1,
    agentId: 'radar', action: 'classify_public_item', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', risk: 'R1',
    environment: 'preview', payloadHash: 'a'.repeat(64), ownerPrincipalHash: owner,
    maxCallsPerMinute: 5, maxCallsPerTask: 3, maxConcurrency: 1,
    now, leaseMs: 60_000, ...overrides,
  };
}

test('real SQLite: concurrent reservations enforce cross-task concurrency=1', async () => {
  const { sqlite, db } = realSqliteD1();
  const one = seedLease(sqlite, 1_800_000_000_000);
  const two = seedLease(sqlite, 1_800_000_000_000);
  const store = createD1ExecutorReservationStore(db);
  const results = await Promise.allSettled([
    store.reserve(reservationInput(one)),
    store.reserve(reservationInput(two)),
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(results.filter((item) => item.status === 'rejected').length, 1);
  const active = sqlite.prepare("SELECT COUNT(*) AS n FROM wlf_ai_executor_reservations WHERE state='ACTIVE'").get() as { n: number };
  assert.equal(active.n, 1);
  sqlite.close();
});

test('real SQLite: approval nonce is bound, single-use and replay is denied', async () => {
  const { sqlite, db } = realSqliteD1();
  const now = 1_800_000_000_000;
  const lease = seedLease(sqlite, now);
  const store = createD1ExecutorReservationStore(db);
  const nonce = 'synthetic-approval-nonce-' + randomUUID();
  const base = reservationInput({ ...lease, risk: 'R2', now, approvalNonce: nonce });
  await store.issueApprovalNonce({
    ownerVerified: true, ownerPrincipalHash: base.ownerPrincipalHash, payloadHash: base.payloadHash,
    agentId: base.agentId, action: base.action, resource: base.resource, environment: base.environment,
    nonce, now, expiresAt: now + 30_000,
  });
  const accepted = await store.reserve(base);
  assert.equal(accepted.nonceConsumed, true);
  const secondLease = seedLease(sqlite, now);
  await assert.rejects(store.reserve(reservationInput({
    ...secondLease, risk: 'R2', approvalNonce: nonce, now,
  })), /executor_reservation_denied/);
  sqlite.close();
});

test('real SQLite: expired approval, owner mismatch and payload mismatch fail closed', async () => {
  const cases = [
    { name: 'expired', mutate: (base: Record<string, unknown>) => ({ ...base, now: 1_800_000_000_000 + 30_000 }) },
    { name: 'owner', mutate: (base: Record<string, unknown>) => ({ ...base, ownerPrincipalHash: 'c'.repeat(64) }) },
    { name: 'payload', mutate: (base: Record<string, unknown>) => ({ ...base, payloadHash: 'd'.repeat(64) }) },
  ];
  for (const scenario of cases) {
    const { sqlite, db } = realSqliteD1();
    const now = 1_800_000_000_000;
    const lease = seedLease(sqlite, now);
    const store = createD1ExecutorReservationStore(db);
    const nonce = 'synthetic-' + scenario.name + '-' + randomUUID();
    const base = reservationInput({ ...lease, risk: 'R2', approvalNonce: nonce, now });
    await store.issueApprovalNonce({
      ownerVerified: true, ownerPrincipalHash: base.ownerPrincipalHash, payloadHash: base.payloadHash,
      agentId: base.agentId, action: base.action, resource: base.resource, environment: base.environment,
      nonce, now, expiresAt: now + 30_000,
    });
    await assert.rejects(store.reserve(scenario.mutate(base)), /executor_reservation_denied/);
    sqlite.close();
  }
});

test('real SQLite: stale fencing token and per-task quota are denied', async () => {
  const { sqlite, db } = realSqliteD1();
  const now = 1_800_000_000_000;
  const lease = seedLease(sqlite, now);
  const store = createD1ExecutorReservationStore(db);
  await assert.rejects(store.reserve(reservationInput({ ...lease, fencingToken: 2, now })), /wlf_executor_stale_fencing_token/);
  await store.reserve(reservationInput({ ...lease, maxCallsPerTask: 1, now }));
  const secondAttemptId = randomUUID();
  sqlite.prepare(`
    INSERT INTO wlf_ai_task_attempts (
      attempt_id, task_id, fencing_token, state, claimed_at, heartbeat_at, lease_expires_at
    ) VALUES (?, ?, 2, 'ACTIVE', ?, ?, ?)
  `).run(secondAttemptId, lease.taskId, new Date(now).toISOString(), new Date(now).toISOString(), new Date(now + 120_000).toISOString());
  await assert.rejects(store.reserve(reservationInput({
    ...lease, attemptId: secondAttemptId, fencingToken: 2, maxCallsPerTask: 1, now,
  })), /executor_reservation_denied/);
  sqlite.close();
});

test('real SQLite: a failed batch rolls back reservation and nonce consumption', async () => {
  const { sqlite, db } = realSqliteD1();
  const now = 1_800_000_000_000;
  const lease = seedLease(sqlite, now);
  const store = createD1ExecutorReservationStore(db);
  const nonce = 'synthetic-rollback-' + randomUUID();
  const base = reservationInput({ ...lease, risk: 'R2', approvalNonce: nonce, now });
  await store.issueApprovalNonce({
    ownerVerified: true, ownerPrincipalHash: base.ownerPrincipalHash, payloadHash: base.payloadHash,
    agentId: base.agentId, action: base.action, resource: base.resource, environment: base.environment,
    nonce, now, expiresAt: now + 30_000,
  });
  const nonceHash = await hashExecutorPayload({ nonce });
  const prepared = db.prepare('INSERT INTO wlf_ai_executor_reservations ' +
    '(reservation_id,task_id,attempt_id,fencing_token,agent_id,action,tool,resource,operation,risk,environment,payload_hash,owner_principal_hash,nonce_hash,max_calls_per_minute,max_calls_per_task,max_concurrency,created_at_ms,expires_at_ms,state) ' +
    "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'ACTIVE')").bind(
      base.reservationId, base.taskId, base.attemptId, base.fencingToken, base.agentId, base.action,
      base.tool, base.resource, base.operation, base.risk, base.environment, base.payloadHash,
      base.ownerPrincipalHash, await (async () => {
        // The store hashes approval nonces internally; derive the same SHA-256 digest.
        const bytes = new TextEncoder().encode(nonce);
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
      })(),
      base.maxCallsPerMinute, base.maxCallsPerTask, base.maxConcurrency, base.now, base.now + base.leaseMs,
    );
  await assert.rejects(db.batch([prepared, db.prepare('INSERT INTO table_that_does_not_exist VALUES (1)')]), /no such table/);
  assert.equal((sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_executor_reservations').get() as { n: number }).n, 0);
  assert.equal((sqlite.prepare('SELECT consumed_at_ms FROM wlf_ai_executor_approval_nonces').get() as { consumed_at_ms: number | null }).consumed_at_ms, null);
  sqlite.close();
});
