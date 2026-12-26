// @ts-nocheck
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';
import { createD1AuditTransactionCoordinator } from '../wlf-ai-os/d1-audit-transaction-coordinator.mjs';

const MIGRATION = readFileSync(new URL('../migrations/0010_wlf_ai_os_provider_trust_registry.sql', import.meta.url), 'utf8');
const MIGRATION_0011 = readFileSync(new URL('../migrations/0011_wlf_ai_os_cross_isolate_trust_guards.sql', import.meta.url), 'utf8');
const NOW = () => new Date('2026-12-26T14:00:00.000Z');
const HASH = 'a'.repeat(64);

function openD1(filename) {
  const sqlite = new DatabaseSync(filename);
  sqlite.exec('PRAGMA busy_timeout = 5000');
  sqlite.exec('PRAGMA journal_mode = WAL');
  const wrap = (sql, values = []) => ({
    bind: (...next) => wrap(sql, next),
    first: async () => sqlite.prepare(sql).get(...values) ?? null,
    all: async () => ({ success: true, results: sqlite.prepare(sql).all(...values) }),
    run: () => {
      const result = sqlite.prepare(sql).run(...values);
      return { success: true, meta: { changes: Number(result.changes) } };
    },
  });
  return {
    sqlite,
    db: {
      prepare: (sql) => wrap(sql),
      batch: (statements) => {
        sqlite.exec('BEGIN IMMEDIATE');
        try {
          const results = [];
          for (const statement of statements) results.push(statement.run());
          sqlite.exec('COMMIT');
          return results;
        } catch (error) {
          sqlite.exec('ROLLBACK');
          throw error;
        }
      },
    },
    close: () => sqlite.close(),
  };
}

function fixture() {
  const directory = mkdtempSync(join(tmpdir(), 'wlf-cross-isolate-'));
  const filename = join(directory, 'registry.sqlite');
  const first = openD1(filename);
  first.sqlite.exec(MIGRATION);
  first.sqlite.exec(MIGRATION_0011);
  const connections = [first, openD1(filename), openD1(filename), openD1(filename)];
  const coordinators = connections.map(({ db }) => createD1AuditTransactionCoordinator(db, {
    cryptoApi: webcrypto,
    clock: NOW,
    maxConflicts: 16,
    sleep: async () => {},
  }));
  return {
    directory, filename, connections, coordinators,
    close() { for (const connection of connections) connection.close(); rmSync(directory, { recursive: true, force: true }); },
  };
}

function event(eventType, reasonCode, detail = {}) {
  return { eventType, reasonCode, detail };
}

test('isolates independentes conciliam 32 gravações concorrentes sem perder eventos nem quebrar a cadeia', async () => {
  const state = fixture();
  try {
    const results = await Promise.all(Array.from({ length: 32 }, (_, index) =>
      state.coordinators[index % state.coordinators.length].commit({
        statements: [],
        events: [event('KEY_PINNED', 'key_pinned', { sequence: index })],
      }),
    ));
    assert.equal(results.length, 32);
    assert.ok(results.every((result) => result.committed));
    const audit = await state.coordinators[0].verify();
    assert.equal(audit.valid, true);
    assert.equal(audit.eventCount, 32);
    assert.equal(audit.headVersion, 32);
  } finally { state.close(); }
});

test('mutação e evento são atômicos: falha intermediária reverte ambos', async () => {
  const state = fixture();
  try {
    await assert.rejects(state.coordinators[0].commit({
      statements: [
        state.connections[0].db.prepare(
          'INSERT INTO wlf_ai_evidence_providers(provider_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)',
        ).bind('atomic-fixture', 'ACTIVE', NOW().toISOString(), NOW().toISOString()),
        state.connections[0].db.prepare('INSERT INTO table_that_does_not_exist(value) VALUES (?)').bind('force-rollback'),
      ],
      events: [event('PROVIDER_REGISTERED', 'provider_registered', { providerId: 'atomic-fixture' })],
    }));
    assert.equal(state.connections[0].sqlite.prepare(
      'SELECT COUNT(*) AS count FROM wlf_ai_evidence_providers WHERE provider_id = ?',
    ).get('atomic-fixture').count, 0);
    assert.equal(state.connections[0].sqlite.prepare(
      'SELECT COUNT(*) AS count FROM wlf_ai_evidence_registry_events',
    ).get().count, 0);
    assert.equal((await state.coordinators[0].verify()).eventCount, 0);
  } finally { state.close(); }
});

test('replay cross-isolate mantém a primeira decisão e audita a tentativa concorrente', async () => {
  const state = fixture();
  const providerId = 'fixture-provider';
  const evidenceId = '21111111-1111-4111-8111-000000000001';
  const insertAccepted = state.connections[0].db.prepare(
    'INSERT INTO wlf_ai_evidence_replay_ledger(provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).bind(providerId, evidenceId, 'key-a', 1, HASH, 'task-a', 'attempt-a', 7, 'NOT_APPLIED', 'ACCEPTED', 'evidence_verified', NOW().toISOString());
  try {
    const attempts = await Promise.allSettled([
      state.coordinators[0].commit({ statements: [insertAccepted], events: [event('EVIDENCE_ACCEPTED', 'evidence_verified', { fencingToken: 7 })] }),
      state.coordinators[1].commit({
        statements: [state.connections[1].db.prepare(
          'INSERT INTO wlf_ai_evidence_replay_ledger(provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(providerId, evidenceId, 'key-a', 1, HASH, 'task-a', 'attempt-a', 6, 'NOT_APPLIED', 'ACCEPTED', 'evidence_verified', NOW().toISOString())],
        events: [event('EVIDENCE_ACCEPTED', 'evidence_verified', { fencingToken: 6 })],
      }),
    ]);
    assert.equal(attempts.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(attempts.filter((result) => result.status === 'rejected').length, 1);
    await state.coordinators[1].commit({
      statements: [state.connections[1].db.prepare(
        'INSERT OR IGNORE INTO wlf_ai_evidence_replay_ledger(provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(providerId, evidenceId, 'key-a', 1, HASH, 'task-a', 'attempt-a', 6, 'NOT_APPLIED', 'REJECTED', 'evidence_replay_detected', NOW().toISOString())],
      events: [event('EVIDENCE_REJECTED', 'evidence_replay_detected', { fencingToken: 6 })],
    });
    const row = state.connections[0].sqlite.prepare(
      'SELECT status, fencing_token FROM wlf_ai_evidence_replay_ledger WHERE provider_id = ? AND evidence_id = ?',
    ).get(providerId, evidenceId);
    assert.equal(row.status, 'ACCEPTED');
    assert.equal(row.fencing_token, 7);
    const audit = await state.coordinators[0].verify();
    assert.equal(audit.valid, true);
    assert.equal(audit.eventCount, 2);
  } finally { state.close(); }
});

test('rotação, revogação e submissão rejeitada concorrentes preservam estado final e trilha íntegra', async () => {
  const state = fixture();
  const now = NOW().toISOString();
  try {
    await state.connections[0].db.batch([
      state.connections[0].db.prepare(
        'INSERT INTO wlf_ai_evidence_providers(provider_id, status, created_at, updated_at) VALUES (?, ?, ?, ?)',
      ).bind('fixture-provider', 'ACTIVE', now, now),
      state.connections[0].db.prepare(
        'INSERT INTO wlf_ai_evidence_provider_keys(provider_id, key_id, key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until, created_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
      ).bind('fixture-provider', 'fixture-key', 1, 'Ed25519', '-----BEGIN PUBLIC KEY-----\nPUBLIC\n-----END PUBLIC KEY-----', HASH, 'ACTIVE', '2026-12-26T13:00:00.000Z', '2026-12-26T15:00:00.000Z', now),
    ]);

    const rotate = state.coordinators[0].commit({
      statements: [
        state.connections[0].db.prepare(
          'UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? WHERE provider_id = ? AND key_id = ? AND status = ?',
        ).bind('REVOKED', now, 'fixture-provider', 'fixture-key', 'ACTIVE'),
        state.connections[0].db.prepare(
          'INSERT INTO wlf_ai_evidence_provider_keys(provider_id, key_id, key_version, algorithm, public_key_pem, public_key_hash, status, valid_from, valid_until, created_at, revoked_at) ' +
          'SELECT ?, ?, 2, ?, ?, ?, ?, ?, ?, ?, NULL WHERE EXISTS (SELECT 1 FROM wlf_ai_evidence_providers WHERE provider_id = ? AND status = ?)',
        ).bind('fixture-provider', 'fixture-key', 'Ed25519', '-----BEGIN PUBLIC KEY-----\nROTATED\n-----END PUBLIC KEY-----', 'b'.repeat(64), 'ACTIVE', now, '2026-12-26T16:00:00.000Z', now, 'fixture-provider', 'ACTIVE'),
      ],
      events: [event('KEY_ROTATED', 'key_rotated', { nextVersion: 2 })],
    });
    const revoke = state.coordinators[1].commit({
      statements: [
        state.connections[1].db.prepare(
          'UPDATE wlf_ai_evidence_providers SET status = ?, updated_at = ? WHERE provider_id = ?',
        ).bind('REVOKED', now, 'fixture-provider'),
        state.connections[1].db.prepare(
          'UPDATE wlf_ai_evidence_provider_keys SET status = ?, revoked_at = ? WHERE provider_id = ? AND status = ?',
        ).bind('REVOKED', now, 'fixture-provider', 'ACTIVE'),
      ],
      events: [event('PROVIDER_REVOKED', 'provider_revoked', { providerId: 'fixture-provider' })],
    });
    const rejectedSubmission = state.coordinators[2].commit({
      statements: [state.connections[2].db.prepare(
        'INSERT OR IGNORE INTO wlf_ai_evidence_replay_ledger(provider_id, evidence_id, key_id, key_version, evidence_hash, task_id, attempt_id, fencing_token, decision, status, reason_code, first_seen_at) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind('fixture-provider', '21111111-1111-4111-8111-000000000002', 'fixture-key', 1, HASH, 'task-a', 'attempt-a', 8, 'NOT_APPLIED', 'REJECTED', 'key_not_authorized', now)],
      events: [event('EVIDENCE_REJECTED', 'key_not_authorized', { fencingToken: 8 })],
    });
    const results = await Promise.all([rotate, revoke, rejectedSubmission]);
    assert.ok(results.every((result) => result.committed));
    const provider = state.connections[0].sqlite.prepare(
      'SELECT status FROM wlf_ai_evidence_providers WHERE provider_id = ?',
    ).get('fixture-provider');
    const activeKeys = state.connections[0].sqlite.prepare(
      'SELECT COUNT(*) AS count FROM wlf_ai_evidence_provider_keys WHERE provider_id = ? AND status = ?',
    ).get('fixture-provider', 'ACTIVE').count;
    const ledger = state.connections[0].sqlite.prepare(
      'SELECT status, reason_code FROM wlf_ai_evidence_replay_ledger WHERE evidence_id = ?',
    ).get('21111111-1111-4111-8111-000000000002');
    assert.equal(provider.status, 'REVOKED');
    assert.equal(activeKeys, 0);
    assert.equal(ledger.status, 'REJECTED');
    assert.equal(ledger.reason_code, 'key_not_authorized');
    assert.equal((await state.coordinators[0].verify()).valid, true);
  } finally { state.close(); }
});

test('verificador independente detecta alteração indevida no histórico', async () => {
  const state = fixture();
  try {
    await state.coordinators[0].commit({
      statements: [],
      events: [event('PROVIDER_REGISTERED', 'provider_registered', { providerId: 'fixture-provider' })],
    });
    state.connections[0].sqlite.exec('DROP TRIGGER wlf_ai_evidence_registry_events_no_update');
    state.connections[0].sqlite.prepare(
      'UPDATE wlf_ai_evidence_registry_events SET detail_hash = ? WHERE rowid = 1',
    ).run('f'.repeat(64));
    const audit = await state.coordinators[1].verify();
    assert.equal(audit.valid, false);
    assert.equal(audit.reason, 'record_hash_mismatch');
  } finally { state.close(); }
});
