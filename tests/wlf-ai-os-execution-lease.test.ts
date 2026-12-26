import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createD1LeaseStorage } from '../wlf-ai-os/d1-lease-storage.mjs';

// Real SQLite (same engine family as D1) with migrations 0001-0005 applied,
// wrapped in the D1 prepare/bind/first/all/run/batch surface. Batch is a
// real transaction: any failure rolls back every statement.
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
    '0007_wlf_ai_os_owner_recovery_controlled_requeue.sql',
    '0008_wlf_ai_os_owner_effect_reconciliation.sql',
    '0017_wlf_ai_os_durable_executor_reservations.sql',
  ]) {
    sqlite.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  }
  const wrap = (sql: string, values: unknown[] = []) => ({
    bind: (...next: unknown[]) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...(values as never[])) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...(values as never[])) }),
    run: async () => {
      const info = sqlite.prepare(sql).run(...(values as never[]));
      return { success: true, meta: { changes: Number(info.changes) } };
    },
    _sql: sql,
    _values: values,
  });
  const db = {
    prepare: (sql: string) => wrap(sql),
    batch: async (statements: Array<ReturnType<typeof wrap>>) => {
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

type ClaimOk = { claimed: true; attemptId: string; fencingToken: number; leaseExpiresAt: string };
function claimOk(claim: unknown): ClaimOk {
  assert.equal((claim as { claimed: boolean }).claimed, true);
  return claim as ClaimOk;
}

const T0 = new Date('2026-12-26T12:00:00.000Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
let seq = 0;

function seedTask(sqlite: DatabaseSync, overrides: Record<string, unknown> = {}) {
  seq += 1;
  const task = {
    taskId: `11111111-1111-4111-8111-${String(seq).padStart(12, '0')}`,
    action: 'classify_public_item',
    agent: 'radar',
    state: 'READY', risk: 'R1', requiresApproval: 0,
    approvalStatus: 'not_required',
    expiresAt: '2026-12-27T12:00:00.000Z',
    ...overrides,
  };
  sqlite.prepare(`
    INSERT INTO wlf_ai_tasks (
      task_id, action, agent, risk, state, requires_approval,
      approval_status, idempotency_key, payload_ref, evidence_json,
      created_at, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'wlf://test', '[]', ?, ?)
  `).run(task.taskId, task.action, task.agent, task.risk, task.state, task.requiresApproval,
    task.approvalStatus, `idem-${seq}-key`, T0.toISOString(), task.expiresAt);
  return task.taskId as string;
}


// Explicit synthetic-only bypass for isolated persistence lifecycle tests.
// Production/default storage always uses authorizeExecutorRequest.
const allowSyntheticExecution = (): { allowed: true; reason: 'authorized_no_execution_started'; executionStarted: false } => ({
  allowed: true,
  reason: 'authorized_no_execution_started',
  executionStarted: false,
});

test('lease authorization receives only the explicit mapped tool and resource', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const observed: Array<Record<string, unknown>> = [];
  const leases = createD1LeaseStorage(db, {
    authorizeExecution: (request: Record<string, unknown>) => {
      observed.push(request);
      return { allowed: false, reason: 'synthetic_mapping_probe', executionStarted: false };
    },
  });
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, false);
  assert.equal(claim.reason, 'synthetic_mapping_probe');
  assert.equal(observed.length, 1);
  assert.deepEqual({
    agentId: observed[0]!.agentId, tool: observed[0]!.tool, resource: observed[0]!.resource,
    operation: observed[0]!.operation, action: observed[0]!.action,
  }, {
    agentId: 'radar', tool: 'classify_cached_public_item',
    resource: 'ephemeral_classification_buffer', operation: 'write', action: 'classify_public_item',
  });
});

test('unmapped action is blocked by the production gate before any lease write', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite, { action: 'collect_public_sources', agent: 'radar' });
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  assert.equal(claim.claimed, false);
  assert.equal(claim.reason, 'action_tool_resource_mapping_missing');
  assert.equal(claim.executionStarted, false);
  const attempts = sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_task_attempts WHERE task_id = ?').get(taskId) as { n: number };
  const events = sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE task_id = ?').get(taskId) as { n: number };
  assert.equal(attempts.n, 0);
  assert.equal(events.n, 0);
});


test('executor authorization blocks lease claims by default before any attempt or audit write', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db);
  const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });

  assert.equal(claim.claimed, false);
  assert.equal(claim.reason, 'invalid_execution_binding');
  assert.equal(claim.executionStarted, false);
  const attempts = sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_task_attempts WHERE task_id = ?',
  ).get(taskId) as { n: number };
  const events = sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE task_id = ?',
  ).get(taskId) as { n: number };
  const task = sqlite.prepare(
    'SELECT state FROM wlf_ai_tasks WHERE task_id = ?',
  ).get(taskId) as { state: string };
  assert.equal(attempts.n, 0);
  assert.equal(events.n, 0);
  assert.equal(task.state, 'READY');
});

test('claim concede lease com fencing token 1 e registra evento', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  assert.equal(claim.claimed, true);
  assert.equal(claim.fencingToken, 1);
  const events = sqlite.prepare(
    'SELECT event FROM wlf_ai_lease_events WHERE task_id = ?',
  ).all(taskId) as Array<{ event: string }>;
  assert.deepEqual(events.map((row) => row.event), ['LEASE.CLAIMED']);
});

test('claims concorrentes: só um dono válido, segundo recebe conflito', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const [a, b] = await Promise.all([
    leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }),
    leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }),
  ]);
  assert.equal([a, b].filter((claim) => claim.claimed).length, 1);
  const active = sqlite.prepare(
    "SELECT COUNT(*) AS n FROM wlf_ai_task_attempts WHERE task_id = ? AND state = 'ACTIVE'",
  ).get(taskId) as { n: number };
  assert.equal(active.n, 1);
});

test('tarefa inelegível não pode ser reivindicada (fail-closed)', async () => {
  const { sqlite, db } = createDb();
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  for (const overrides of [
    { state: 'WAITING_APPROVAL', requiresApproval: 1, approvalStatus: 'pending' },
    { risk: 'R3' },
    { expiresAt: '2026-12-26T11:00:00.000Z' },
  ]) {
    const taskId = seedTask(sqlite, overrides);
    const claim = await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
    assert.equal(claim.claimed, false);
  }
});

test('heartbeat renova antes da expiração e é recusado depois dela', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const renewed = await leases.heartbeat({
    attemptId: claim.attemptId, fencingToken: 1, leaseMs: 60_000, now: at(30_000),
  });
  assert.equal(renewed.renewed, true);
  assert.equal(renewed.leaseExpiresAt, at(90_000).toISOString());
  const late = await leases.heartbeat({
    attemptId: claim.attemptId, fencingToken: 1, leaseMs: 60_000, now: at(95_000),
  });
  assert.equal(late.renewed, false);
});

test('recuperação sem efeitos: abandonada recuperável, novo claim com token maior, sem retry automático', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 });
  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0]!.state, 'ABANDONED');
  assert.equal(recovered[0]!.classification, 'recoverable_no_effects');
  assert.equal(recovered[0]!.automaticRetry, false);
  const second = await leases.claimTask({ taskId, leaseMs: 60_000, now: at(62_000) });
  assert.equal(second.claimed, false, 'recovery blocks requeue until an owner-authorized recovery flow exists');
  const task = sqlite.prepare('SELECT state, recovery_status FROM wlf_ai_tasks WHERE task_id = ?').get(taskId) as { state: string; recovery_status: string };
  assert.deepEqual({ ...task }, { state: 'BLOCKED', recovery_status: 'RECOVERABLE_NO_EFFECTS' });
});

test('worker antigo não grava depois de perder a lease (fencing)', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const stale = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  await leases.recoverExpiredAttempts({ now: at(61_000) });
  const current = await leases.claimTask({ taskId, leaseMs: 60_000, now: at(62_000) });
  assert.equal(current.claimed, false, 'recovery must block a new claim until an owner-authorized requeue exists');
  const lateFinish = await leases.finishAttempt({
    attemptId: stale.attemptId, fencingToken: 1, outcome: 'COMPLETED', now: at(63_000),
  });
  assert.equal(lateFinish.finished, false);
  const lateEffect = await leases.reserveEffect({
    attemptId: stale.attemptId, fencingToken: 1,
    effectKey: 'efeito-tardio-1', now: at(63_000),
  });
  assert.equal(lateEffect.reserved, false);
  const results = sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_task_results WHERE task_id = ?',
  ).get(taskId) as { n: number };
  assert.equal(results.n, 0);
});

test('efeito reservado torna recuperação ambígua: revisão humana, sem novo claim automático', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const reserved = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'efeito-externo-1', now: at(1_000),
  });
  assert.equal(reserved.reserved, true);
  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered[0]!.state, 'REVIEW_REQUIRED');
  assert.equal(recovered[0]!.classification, 'review_effects_present');
});

test('ledger de efeitos é idempotente: chave duplicada nunca reserva duas vezes', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const first = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'efeito-unico-1', now: at(1_000),
  });
  const duplicate = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'efeito-unico-1', now: at(2_000),
  });
  assert.equal(first.reserved, true);
  assert.equal(duplicate.reserved, false);
  const resolved = await leases.resolveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'efeito-unico-1',
    outcome: 'UNKNOWN', now: at(3_000),
  });
  assert.equal(resolved.resolved, true);
  const again = await leases.resolveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'efeito-unico-1',
    outcome: 'COMMITTED', now: at(4_000),
  });
  assert.equal(again.resolved, false);
});

test('conclusão grava resultado sanitizado uma única vez e fecha a tentativa', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const finished = await leases.finishAttempt({
    attemptId: claim.attemptId, fencingToken: 1, outcome: 'COMPLETED', now: at(5_000),
  });
  assert.equal(finished.finished, true);
  const result = sqlite.prepare(
    'SELECT outcome, reason_code FROM wlf_ai_task_results WHERE task_id = ?',
  ).get(taskId) as { outcome: string; reason_code: string };
  assert.deepEqual({ ...result }, { outcome: 'SUCCEEDED', reason_code: 'execution_succeeded' });
  const again = await leases.finishAttempt({
    attemptId: claim.attemptId, fencingToken: 1, outcome: 'FAILED', now: at(6_000),
  });
  assert.equal(again.finished, false);
});

test('auditoria de lease é append-only e tentativas são imutáveis após terminal', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  await leases.finishAttempt({
    attemptId: claim.attemptId, fencingToken: 1, outcome: 'FAILED', now: at(5_000),
  });
  assert.throws(() => sqlite.exec(
    "UPDATE wlf_ai_lease_events SET event = 'LEASE.CLAIMED'",
  ), /immutable/);
  assert.throws(() => sqlite.exec(
    'DELETE FROM wlf_ai_task_attempts',
  ), /immutable/);
  assert.throws(() => sqlite.prepare(
    "UPDATE wlf_ai_task_attempts SET state = 'ACTIVE', finished_at = NULL WHERE attempt_id = ?",
  ).run(claim.attemptId), /not_authorized/);
});

test('recovery é terminal nesta fase e impede reuso do fencing token', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const first = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  assert.equal(first.fencingToken, 1);
  const recovered = await leases.recoverExpiredAttempts({ now: at(61_000) });
  assert.equal(recovered.length, 1);
  const next = await leases.claimTask({ taskId, leaseMs: 60_000, now: at(62_000) });
  assert.equal(next.claimed, false);
  const attempts = sqlite.prepare(
    'SELECT fencing_token FROM wlf_ai_task_attempts WHERE task_id = ? ORDER BY fencing_token',
  ).all(taskId) as Array<{ fencing_token: number }>;
  assert.deepEqual(attempts.map((row) => row.fencing_token), [1]);
});


test('heartbeat sem alteração não deixa evento órfão nem duplica transição', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const first = await leases.heartbeat({
    attemptId: claim.attemptId, fencingToken: 1, leaseMs: 60_000, now: at(30_000),
  });
  assert.equal(first.renewed, true);
  const before = Number((sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ?',
  ).get(claim.attemptId) as { n: number }).n);
  const duplicate = await leases.heartbeat({
    attemptId: claim.attemptId, fencingToken: 1, leaseMs: 60_000, now: at(30_000),
  });
  assert.equal(duplicate.renewed, false);
  const after = Number((sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ?',
  ).get(claim.attemptId) as { n: number }).n);
  assert.equal(after, before);
});

test('resolução repetida de efeito não cria evento sem transição', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  assert.equal((await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'effect-repeat-001', now: at(1_000),
  })).reserved, true);
  assert.equal((await leases.resolveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'effect-repeat-001',
    outcome: 'UNKNOWN', now: at(2_000),
  })).resolved, true);
  const before = Number((sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ?',
  ).get(claim.attemptId) as { n: number }).n);
  const again = await leases.resolveEffect({
    attemptId: claim.attemptId, fencingToken: 1, effectKey: 'effect-repeat-001',
    outcome: 'COMMITTED', now: at(3_000),
  });
  assert.equal(again.resolved, false);
  const after = Number((sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ?',
  ).get(claim.attemptId) as { n: number }).n);
  assert.equal(after, before);
});

test('recuperação concorrente emite exatamente uma transição e um evento', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const [one, two] = await Promise.all([
    leases.recoverExpiredAttempts({ now: at(61_000) }),
    leases.recoverExpiredAttempts({ now: at(61_000) }),
  ]);
  assert.equal(one.length + two.length, 1);
  const attempt = sqlite.prepare(
    'SELECT state FROM wlf_ai_task_attempts WHERE attempt_id = ?',
  ).get(claim.attemptId) as { state: string };
  assert.equal(attempt.state, 'ABANDONED');
  const event = sqlite.prepare(
    "SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ? AND event = 'LEASE.ABANDONED'",
  ).get(claim.attemptId) as { n: number };
  assert.equal(event.n, 1);
});

test('trigger rejeita evento terminal forjado para tentativa ainda ACTIVE', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  assert.throws(() => sqlite.prepare(`
    INSERT INTO wlf_ai_lease_events (
      event_id, task_id, attempt_id, fencing_token, event, effect_key, occurred_at
    ) VALUES (?, ?, ?, ?, 'LEASE.COMPLETED', NULL, ?)
  `).run('22222222-2222-4222-8222-222222222222', taskId, claim.attemptId, 1, at(5_000).toISOString()),
  /not_corresponding_to_transition|wlf_lease_event_audit_link_required/);
});

test('trigger rejeita evento de efeito sem registro correspondente no ledger', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  assert.throws(() => sqlite.prepare(`
    INSERT INTO wlf_ai_lease_events (
      event_id, task_id, attempt_id, fencing_token, event, effect_key, occurred_at
    ) VALUES (?, ?, ?, ?, 'EFFECT.COMMITTED', ?, ?)
  `).run('33333333-3333-4333-8333-333333333333', taskId, claim.attemptId, 1,
    'effect-does-not-exist-001', at(5_000).toISOString()),
  /not_corresponding_to_transition|wlf_lease_event_audit_link_required/);
});


test('efeitos distintos podem ser reservados no mesmo instante sem colisão', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const leases = createD1LeaseStorage(db, { authorizeExecution: allowSyntheticExecution });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const first = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'effect-parallel-001', now: at(1_000),
  });
  const second = await leases.reserveEffect({
    attemptId: claim.attemptId, fencingToken: 1,
    effectKey: 'effect-parallel-002', now: at(1_000),
  });
  assert.equal(first.reserved, true);
  assert.equal(second.reserved, true);
  const rows = sqlite.prepare(
    "SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE attempt_id = ? AND event = 'EFFECT.RESERVED'",
  ).get(claim.attemptId) as { n: number };
  assert.equal(rows.n, 2);
});


test('durable reservation, lease, fencing and audit commit in one D1 batch', async () => {
  const { sqlite, db } = createDb();
  const taskId = seedTask(sqlite);
  const payloadHash = 'a'.repeat(64);
  const ownerPrincipalHash = 'b'.repeat(64);
  const leases = createD1LeaseStorage(db, {
    authorizeExecution: allowSyntheticExecution,
    authorizationContext: {
      environment: 'preview',
      payloadHashByTask: { [taskId]: payloadHash },
    },
    durableReservations: {
      enabled: true,
      required: true,
      environment: 'preview',
      ownerPrincipalHash,
    },
  });
  const claim = claimOk(await leases.claimTask({ taskId, leaseMs: 60_000, now: T0 }));
  const reservation = sqlite.prepare(
    'SELECT task_id, attempt_id, fencing_token, payload_hash, owner_principal_hash, state FROM wlf_ai_executor_reservations WHERE task_id = ?',
  ).get(taskId) as Record<string, unknown>;
  assert.equal(reservation.task_id, taskId);
  assert.equal(reservation.attempt_id, claim.attemptId);
  assert.equal(reservation.fencing_token, claim.fencingToken);
  assert.equal(reservation.payload_hash, payloadHash);
  assert.equal(reservation.owner_principal_hash, ownerPrincipalHash);
  assert.equal(reservation.state, 'ACTIVE');
  const quota = sqlite.prepare(
    'SELECT COUNT(*) AS n FROM wlf_ai_executor_quota_events WHERE task_id = ?',
  ).get(taskId) as { n: number };
  const audit = sqlite.prepare(
    "SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE task_id = ? AND event = 'LEASE.CLAIMED'",
  ).get(taskId) as { n: number };
  assert.equal(quota.n, 1);
  assert.equal(audit.n, 1);
  sqlite.close();
});

test('durable reservation denial rolls back attempt, task projection and audit together', async () => {
  const { sqlite, db } = createDb();
  const firstTask = seedTask(sqlite);
  const secondTask = seedTask(sqlite);
  const payloadHashByTask = { [firstTask]: 'a'.repeat(64), [secondTask]: 'c'.repeat(64) };
  const leases = createD1LeaseStorage(db, {
    authorizeExecution: allowSyntheticExecution,
    authorizationContext: { environment: 'preview', payloadHashByTask },
    durableReservations: {
      enabled: true,
      required: true,
      environment: 'preview',
      ownerPrincipalHash: 'b'.repeat(64),
    },
  });
  const first = await leases.claimTask({ taskId: firstTask, leaseMs: 60_000, now: T0 });
  assert.equal(first.claimed, true);
  const second = await leases.claimTask({ taskId: secondTask, leaseMs: 60_000, now: T0 });
  assert.equal(second.claimed, false);
  const attempts = sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_task_attempts WHERE task_id = ?').get(secondTask) as { n: number };
  const reservations = sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_executor_reservations WHERE task_id = ?').get(secondTask) as { n: number };
  const audit = sqlite.prepare('SELECT COUNT(*) AS n FROM wlf_ai_lease_events WHERE task_id = ?').get(secondTask) as { n: number };
  const task = sqlite.prepare('SELECT state FROM wlf_ai_tasks WHERE task_id = ?').get(secondTask) as { state: string };
  assert.equal(attempts.n, 0);
  assert.equal(reservations.n, 0);
  assert.equal(audit.n, 0);
  assert.equal(task.state, 'READY');
  sqlite.close();
});
