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
