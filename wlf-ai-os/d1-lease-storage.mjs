/**
 * Execution Lease & Recovery adapter (ADR 0016).
 *
 * Library only: no endpoint, no handler registry, no executor and no
 * external effect is started by this module. It is not imported by the
 * administrative Worker. All timestamps come from the caller-provided
 * trusted server clock (`now`); client-supplied clocks are never accepted
 * by any route because no route exposes this adapter.
 *
 * Safety rules enforced here and again by migration 0005 triggers:
 * - one ACTIVE attempt per task; fencing tokens are monotonic per task and
 *   never reused;
 * - heartbeat/complete/fail/effect writes only by the current token holder
 *   before lease expiry (a stale worker cannot write after losing lease);
 * - expiry never authorizes repeating effects: recovery classifies the
 *   abandoned attempt as recoverable only when no effect was ever reserved,
 *   otherwise it requires human review;
 * - no automatic retry: a new claim after recovery is an explicit caller
 *   decision, never performed by recoverExpiredAttempts().
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const MIN_LEASE_MS = 5_000;
const MAX_LEASE_MS = 15 * 60_000;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function assertDb(db) {
  if (!isRecord(db) || typeof db.prepare !== 'function' || typeof db.batch !== 'function') {
    throw new TypeError('invalid_d1_binding');
  }
}

function assertClock(now) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('invalid_server_clock');
  }
  return now.toISOString();
}

function assertLeaseMs(leaseMs) {
  if (!Number.isSafeInteger(leaseMs) || leaseMs < MIN_LEASE_MS || leaseMs > MAX_LEASE_MS) {
    throw new TypeError('invalid_lease_duration');
  }
}

function assertAttemptRef(attemptId, fencingToken) {
  if (!UUID_PATTERN.test(String(attemptId))
    || !Number.isSafeInteger(fencingToken) || fencingToken < 1) {
    throw new TypeError('invalid_attempt_reference');
  }
}

async function runBatch(db, statements) {
  const results = await db.batch(statements);
  if (!Array.isArray(results) || results.length !== statements.length
    || results.some((result) => !isRecord(result) || result.success !== true)) {
    throw new Error('d1_batch_not_successful');
  }
  return results;
}

function changesOf(result) {
  return Number(result?.meta?.changes ?? 0);
}

export function createD1LeaseStorage(db, { cryptoApi = globalThis.crypto } = {}) {
  assertDb(db);
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  function leaseEvent(taskId, attemptId, fencingToken, event, occurredAt, effectKey = null) {
    return db.prepare(`
      INSERT INTO wlf_ai_lease_events (
        event_id, task_id, attempt_id, fencing_token, event, effect_key, occurred_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(cryptoApi.randomUUID(), taskId, attemptId, fencingToken, event, effectKey, occurredAt);
  }

  return Object.freeze({
    /**
     * Claims a READY, eligible, unexpired task. Returns the attempt with its
     * fencing token, or a conflict result when another ACTIVE lease exists
     * or the task is not claimable. Never retries automatically.
     */
    async claimTask({ taskId, leaseMs, now }) {
      if (!UUID_PATTERN.test(String(taskId))) throw new TypeError('invalid_task_id');
      assertLeaseMs(leaseMs);
      const claimedAt = assertClock(now);
      const expiresAt = new Date(now.getTime() + leaseMs).toISOString();

      const head = await db.prepare(`
        SELECT COALESCE(MAX(fencing_token), 0) AS max_token
        FROM wlf_ai_task_attempts WHERE task_id = ?
      `).bind(taskId).first();
      const fencingToken = Number(head?.max_token ?? 0) + 1;
      const attemptId = cryptoApi.randomUUID();

      try {
        await runBatch(db, [
          db.prepare(`
            INSERT INTO wlf_ai_task_attempts (
              attempt_id, task_id, fencing_token, state,
              claimed_at, heartbeat_at, lease_expires_at
            ) VALUES (?, ?, ?, 'ACTIVE', ?, ?, ?)
          `).bind(attemptId, taskId, fencingToken, claimedAt, claimedAt, expiresAt),
          leaseEvent(taskId, attemptId, fencingToken, 'LEASE.CLAIMED', claimedAt),
        ]);
      } catch {
        // Claim guard / one-active index rejected: concurrent claim, stale
        // token computation or ineligible task. Fail closed as conflict.
        return Object.freeze({ claimed: false, reason: 'lease_conflict_or_task_not_claimable' });
      }
      return Object.freeze({
        claimed: true, attemptId, taskId, fencingToken,
        claimedAt, leaseExpiresAt: expiresAt,
      });
    },

    /** Renews the lease only for the current token holder before expiry. */
    async heartbeat({ attemptId, fencingToken, leaseMs, now }) {
      assertAttemptRef(attemptId, fencingToken);
      assertLeaseMs(leaseMs);
      const heartbeatAt = assertClock(now);
      const expiresAt = new Date(now.getTime() + leaseMs).toISOString();
      const attempt = await db.prepare(`
        SELECT task_id FROM wlf_ai_task_attempts WHERE attempt_id = ?
      `).bind(attemptId).first();
      if (!attempt) return Object.freeze({ renewed: false, reason: 'attempt_unknown' });
      try {
        const results = await runBatch(db, [
          db.prepare(`
            UPDATE wlf_ai_task_attempts
            SET heartbeat_at = ?, lease_expires_at = ?
            WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE'
              AND heartbeat_at < ? AND ? < lease_expires_at
              AND lease_expires_at < ?
          `).bind(heartbeatAt, expiresAt, attemptId, fencingToken,
            heartbeatAt, heartbeatAt, expiresAt),
          leaseEvent(attempt.task_id, attemptId, fencingToken, 'LEASE.HEARTBEAT', heartbeatAt),
        ]);
        if (changesOf(results[0]) !== 1) throw new Error('heartbeat_not_applied');
      } catch {
        return Object.freeze({ renewed: false, reason: 'lease_not_current_or_expired' });
      }
      return Object.freeze({ renewed: true, leaseExpiresAt: expiresAt });
    },

    /**
     * Reserves a per-effect idempotency key before any future external
     * call. Duplicate keys and stale token holders are rejected.
     */
    async reserveEffect({ attemptId, fencingToken, effectKey, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!EFFECT_KEY_PATTERN.test(String(effectKey))) {
        throw new TypeError('invalid_effect_key');
      }
      const reservedAt = assertClock(now);
      const attempt = await db.prepare(`
        SELECT task_id FROM wlf_ai_task_attempts WHERE attempt_id = ?
      `).bind(attemptId).first();
      if (!attempt) return Object.freeze({ reserved: false, reason: 'attempt_unknown' });
      try {
        await runBatch(db, [
          db.prepare(`
            INSERT INTO wlf_ai_effect_ledger (
              effect_key, task_id, attempt_id, fencing_token, state, reserved_at
            ) VALUES (?, ?, ?, ?, 'RESERVED', ?)
          `).bind(effectKey, attempt.task_id, attemptId, fencingToken, reservedAt),
          leaseEvent(attempt.task_id, attemptId, fencingToken, 'EFFECT.RESERVED', reservedAt, effectKey),
        ]);
      } catch {
        return Object.freeze({ reserved: false, reason: 'effect_duplicate_or_lease_not_current' });
      }
      return Object.freeze({ reserved: true, effectKey });
    },

    /** Resolves a reserved effect as COMMITTED or UNKNOWN (ambiguous). */
    async resolveEffect({ attemptId, fencingToken, effectKey, outcome, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!EFFECT_KEY_PATTERN.test(String(effectKey))
        || !['COMMITTED', 'UNKNOWN'].includes(outcome)) {
        throw new TypeError('invalid_effect_resolution');
      }
      const resolvedAt = assertClock(now);
      const attempt = await db.prepare(`
        SELECT task_id FROM wlf_ai_task_attempts WHERE attempt_id = ?
      `).bind(attemptId).first();
      if (!attempt) return Object.freeze({ resolved: false, reason: 'attempt_unknown' });
      try {
        const results = await runBatch(db, [
          db.prepare(`
            UPDATE wlf_ai_effect_ledger
            SET state = ?, resolved_at = ?
            WHERE effect_key = ? AND attempt_id = ? AND fencing_token = ?
              AND state = 'RESERVED'
          `).bind(outcome, resolvedAt, effectKey, attemptId, fencingToken),
          leaseEvent(attempt.task_id, attemptId, fencingToken,
            outcome === 'COMMITTED' ? 'EFFECT.COMMITTED' : 'EFFECT.UNKNOWN', resolvedAt, effectKey),
        ]);
        if (changesOf(results[0]) !== 1) throw new Error('resolve_not_applied');
      } catch {
        return Object.freeze({ resolved: false, reason: 'effect_not_reserved_or_lease_not_current' });
      }
      return Object.freeze({ resolved: true, effectKey, outcome });
    },

    /**
     * Finishes the attempt (COMPLETED/FAILED) and records the sanitized
     * result atomically. Only the current token holder before expiry; a
     * stale worker's late write is rejected and nothing is overwritten.
     */
    async finishAttempt({ attemptId, fencingToken, outcome, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!['COMPLETED', 'FAILED'].includes(outcome)) {
        throw new TypeError('invalid_attempt_outcome');
      }
      const finishedAt = assertClock(now);
      const attempt = await db.prepare(`
        SELECT task_id FROM wlf_ai_task_attempts WHERE attempt_id = ?
      `).bind(attemptId).first();
      if (!attempt) return Object.freeze({ finished: false, reason: 'attempt_unknown' });
      const succeeded = outcome === 'COMPLETED';
      try {
        const results = await runBatch(db, [
          db.prepare(`
            INSERT INTO wlf_ai_task_results (
              task_id, attempt_id, fencing_token, outcome, reason_code, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?)
          `).bind(attempt.task_id, attemptId, fencingToken,
            succeeded ? 'SUCCEEDED' : 'FAILED',
            succeeded ? 'execution_succeeded' : 'execution_failed', finishedAt),
          db.prepare(`
            UPDATE wlf_ai_task_attempts
            SET state = ?, finished_at = ?
            WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE'
          `).bind(outcome, finishedAt, attemptId, fencingToken),
          leaseEvent(attempt.task_id, attemptId, fencingToken,
            succeeded ? 'LEASE.COMPLETED' : 'LEASE.FAILED', finishedAt),
        ]);
        if (changesOf(results[1]) !== 1) throw new Error('finish_not_applied');
      } catch {
        return Object.freeze({ finished: false, reason: 'lease_not_current_expired_or_result_exists' });
      }
      return Object.freeze({ finished: true, outcome });
    },

    /**
     * Detects expired ACTIVE attempts and classifies each one:
     * - no effect ever reserved  -> ABANDONED / recoverable_no_effects
     *   (a later explicit claim may create a new attempt; never automatic);
     * - any effect present       -> REVIEW_REQUIRED / review_effects_present
     *   (cannot prove the previous attempt produced no effect).
     * Returns the classification of every recovered attempt.
     */
    async recoverExpiredAttempts({ now, limit = 50 }) {
      const recoveredAt = assertClock(now);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
        throw new TypeError('invalid_recovery_limit');
      }
      const { results: expired } = await db.prepare(`
        SELECT a.attempt_id, a.task_id, a.fencing_token,
          (SELECT COUNT(*) FROM wlf_ai_effect_ledger e
            WHERE e.task_id = a.task_id) AS effect_count
        FROM wlf_ai_task_attempts a
        WHERE a.state = 'ACTIVE' AND a.lease_expires_at <= ?
        ORDER BY a.lease_expires_at ASC
        LIMIT ?
      `).bind(recoveredAt, limit).all();

      const classifications = [];
      for (const row of expired ?? []) {
        const hasEffects = Number(row.effect_count) > 0;
        const state = hasEffects ? 'REVIEW_REQUIRED' : 'ABANDONED';
        const classification = hasEffects
          ? 'review_effects_present' : 'recoverable_no_effects';
        try {
          const results = await runBatch(db, [
            db.prepare(`
              UPDATE wlf_ai_task_attempts
              SET state = ?, finished_at = ?, recovery_classification = ?
              WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE'
            `).bind(state, recoveredAt, classification, row.attempt_id, row.fencing_token),
            leaseEvent(row.task_id, row.attempt_id, row.fencing_token,
              hasEffects ? 'LEASE.REVIEW_REQUIRED' : 'LEASE.ABANDONED', recoveredAt),
          ]);
          if (changesOf(results[0]) !== 1) continue;
          classifications.push(Object.freeze({
            taskId: row.task_id,
            attemptId: row.attempt_id,
            fencingToken: Number(row.fencing_token),
            state,
            classification,
            // A new claim is always an explicit human/policy decision.
            automaticRetry: false,
          }));
        } catch {
          // Another recovery won the race; the attempt is no longer ACTIVE.
          continue;
        }
      }
      return Object.freeze(classifications);
    },
  });
}
