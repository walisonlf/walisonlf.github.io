import { createD1AuditRecordV11 } from './d1-audit-record-v11.mjs';
import { authorizeExecutorRequest } from './executor-authorization.mjs';
import { resolveExecutorActionBinding } from './executor-action-bindings.mjs';
import { AGENT_CAPABILITY_CONTRACTS } from './agent-capability-contract.mjs';
import { createD1ExecutorReservationStore } from './d1-executor-reservation-storage.mjs';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EFFECT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/i;
const MIN_LEASE_MS = 5_000;
const MAX_LEASE_MS = 15 * 60_000;

const AUDIT_INSERT_SQL = "INSERT INTO wlf_ai_audit_events_v11 (" +
  "event_id, protocol, task_id, event, actor, decision, reason_code, occurred_at, " +
  "previous_hash, record_hash, attempt_id, fencing_token, effect_key" +
  ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

const AUDIT_HEAD_SQL = "SELECT head_hash, version FROM wlf_ai_audit_chain_head WHERE singleton = 1 LIMIT 1";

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

function auditInsert(db, record) {
  return db.prepare(AUDIT_INSERT_SQL).bind(
    record.eventId,
    record.protocol,
    record.taskId,
    record.event,
    record.actor,
    record.decision,
    record.reasonCode,
    record.occurredAt,
    record.previousHash,
    record.recordHash,
    record.attemptId,
    record.fencingToken,
    record.effectKey,
  );
}

function leaseEvent(db, cryptoApi, taskId, attemptId, fencingToken, event, occurredAt, effectKey, auditRecord) {
  return db.prepare(
    "INSERT INTO wlf_ai_lease_events (" +
    "event_id, task_id, attempt_id, fencing_token, event, effect_key, occurred_at, " +
    "audit_event_id, audit_record_hash" +
    ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).bind(
    cryptoApi.randomUUID(),
    taskId,
    attemptId,
    fencingToken,
    event,
    effectKey ?? null,
    occurredAt,
    auditRecord.eventId,
    auditRecord.recordHash,
  );
}

function mapAuditEvent(event) {
  const mapping = {
    'LEASE.CLAIMED': ['EXECUTION.STARTED', 'STARTED', 'execution_started'],
    'LEASE.HEARTBEAT': ['EXECUTION.HEARTBEAT', 'HEARTBEAT', 'execution_heartbeat'],
    'EFFECT.RESERVED': ['EFFECT.RESERVED', 'RESERVED', 'effect_reserved'],
    'EFFECT.COMMITTED': ['EFFECT.COMMITTED', 'COMMITTED', 'effect_committed'],
    'EFFECT.UNKNOWN': ['EFFECT.UNKNOWN', 'UNKNOWN', 'effect_unknown'],
    'LEASE.ABANDONED': ['EXECUTION.ABANDONED', 'ABANDONED', 'execution_abandoned'],
    'LEASE.REVIEW_REQUIRED': ['EXECUTION.REVIEW_REQUIRED', 'REVIEW_REQUIRED', 'execution_review_required'],
    'LEASE.COMPLETED': ['EXECUTION.SUCCEEDED', 'SUCCEEDED', 'execution_succeeded'],
    'LEASE.FAILED': ['EXECUTION.FAILED', 'FAILED', 'execution_failed'],
  };
  return mapping[event] ?? null;
}

/** @param {any} db @param {any} options */
export function createD1LeaseStorage(db, {
  maxAuditRetries = 3,
  cryptoApi = globalThis.crypto,
  authorizeExecution = authorizeExecutorRequest,
  authorizationContext = {},
  durableReservations = null,
} = {}) {
  assertDb(db);
  if (!Number.isSafeInteger(maxAuditRetries) || maxAuditRetries < 1 || maxAuditRetries > 5) {
    throw new TypeError('invalid_audit_retry_limit');
  }
  if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function'
    || typeof cryptoApi.subtle?.digest !== 'function') {
    throw new TypeError('web_crypto_unavailable');
  }

  const durableReservationsRequired = durableReservations?.required === true;
  const durableReservationsEnabled = durableReservations?.enabled === true;
  const reservationStore = durableReservationsEnabled
    ? createD1ExecutorReservationStore(db, { cryptoApi })
    : null;

  async function readAuditHead() {
    const head = await db.prepare(AUDIT_HEAD_SQL).first();
    if (!isRecord(head) || !Number.isSafeInteger(Number(head.version))) {
      throw new Error('wlf_lease_audit_schema_not_initialized');
    }
    const headHash = head.head_hash ?? null;
    if (headHash !== null && !HASH_PATTERN.test(String(headHash))) {
      throw new Error('wlf_audit_head_invalid');
    }
    return { version: Number(head.version), headHash };
  }

  async function commitAudited(input, statementsFactory) {
    const mapped = mapAuditEvent(input.leaseEvent);
    if (!mapped) throw new TypeError('unsupported_lease_audit_event');

    for (let attempt = 0; attempt < maxAuditRetries; attempt += 1) {
      const snapshot = await readAuditHead();
      const auditRecord = await createD1AuditRecordV11({
        taskId: input.taskId,
        event: mapped[0],
        actor: 'system',
        decision: mapped[1],
        reasonCode: mapped[2],
        occurredAt: input.occurredAt,
        attemptId: input.attemptId,
        fencingToken: input.fencingToken,
        effectKey: input.effectKey ?? null,
      }, snapshot.headHash, cryptoApi);

      const statements = await statementsFactory(auditRecord);
      statements.push(auditInsert(db, auditRecord));
      statements.push(leaseEvent(
        db, cryptoApi, input.taskId, input.attemptId, input.fencingToken,
        input.leaseEvent, input.occurredAt, input.effectKey, auditRecord,
      ));

      try {
        const results = await db.batch(statements);
        if (!Array.isArray(results) || results.length !== statements.length
          || results.some((result) => !isRecord(result) || result.success !== true)) {
          throw new Error('d1_lease_batch_not_successful');
        }
        return auditRecord;
      } catch (error) {
        const current = await readAuditHead();
        if (current.version !== snapshot.version || current.headHash !== snapshot.headHash) {
          continue;
        }
        throw error;
      }
    }
    throw new Error('wlf_lease_audit_retry_exhausted');
  }

  async function getAttempt(attemptId) {
    const attempt = await db.prepare(
      "SELECT task_id FROM wlf_ai_task_attempts WHERE attempt_id = ? LIMIT 1"
    ).bind(attemptId).first();
    return isRecord(attempt) ? attempt : null;
  }

  return Object.freeze({
    /**
     * Claims an eligible READY task. The attempt, WLF-AUDIT/1.1 event,
     * task projection to RUNNING and operational lease mirror commit together.
     * No handler is selected or invoked.
     */
    async claimTask({ taskId, leaseMs, now }) {
      if (!UUID_PATTERN.test(String(taskId))) throw new TypeError('invalid_task_id');
      assertLeaseMs(leaseMs);
      const claimedAt = assertClock(now);
      const task = await db.prepare(
        "SELECT task_id, action, agent, risk, payload_ref, evidence_json " +
        "FROM wlf_ai_tasks WHERE task_id = ? AND state = 'READY' LIMIT 1"
      ).bind(taskId).first();
      if (!isRecord(task)) return Object.freeze({ claimed: false, reason: 'task_not_claimable', executionStarted: false });

      let evidenceRefs = [];
      try {
        const evidence = JSON.parse(String(task.evidence_json ?? '[]'));
        if (!Array.isArray(evidence)) return Object.freeze({ claimed: false, reason: 'executor_evidence_invalid', executionStarted: false });
        evidenceRefs = evidence.map((item) => item?.ref).filter((ref) => typeof ref === 'string');
      } catch {
        return Object.freeze({ claimed: false, reason: 'executor_evidence_invalid', executionStarted: false });
      }

      const binding = resolveExecutorActionBinding(task.action, task.agent);
      const usesDefaultAuthorization = authorizeExecution === authorizeExecutorRequest;
      if (!binding && usesDefaultAuthorization) {
        return Object.freeze({
          claimed: false,
          reason: 'action_tool_resource_mapping_missing',
          executionStarted: false,
        });
      }
      // Injected authorizers are test-only dependency overrides. Production uses
      // authorizeExecutorRequest and therefore always requires the explicit binding.
      const capability = binding ?? {
        agentId: task.agent,
        tool: task.action,
        resource: task.action,
        operation: 'write',
      };

      let authorization;
      try {
        authorization = authorizeExecution({
          agentId: capability.agentId,
          tool: capability.tool,
          resource: capability.resource,
          operation: capability.operation,
          action: task.action,
          risk: task.risk,
          taskId: task.task_id,
          environment: authorizationContext.environment ?? 'production',
          payloadHash: authorizationContext.payloadHashByTask?.[taskId],
          evidenceRefs,
          inputBytes: authorizationContext.inputBytesByTask?.[taskId] ?? 0,
          outputBytes: authorizationContext.outputBytesByTask?.[taskId] ?? 0,
          paidSpendUsd: 0,
          externalRequests: 0,
          modelCalls: 0,
        }, authorizationContext.context ?? {});
      } catch {
        return Object.freeze({ claimed: false, reason: 'executor_authorization_failed', executionStarted: false });
      }
      if (authorization?.allowed !== true) {
        return Object.freeze({
          claimed: false,
          reason: typeof authorization?.reason === 'string' ? authorization.reason : 'executor_authorization_denied',
          executionStarted: false,
        });
      }
      const expiresAt = new Date(now.getTime() + leaseMs).toISOString();
      const head = await db.prepare(
        "SELECT COALESCE(MAX(fencing_token), 0) AS max_token FROM wlf_ai_task_attempts WHERE task_id = ?"
      ).bind(taskId).first();
      const fencingToken = Number(head?.max_token ?? 0) + 1;
      const attemptId = cryptoApi.randomUUID();
      let reservationStatement = null;
      let reservationMetadata = null;
      if (durableReservationsRequired && !durableReservationsEnabled) {
        return Object.freeze({ claimed: false, reason: 'durable_reservation_required_but_disabled', executionStarted: false });
      }
      if (durableReservationsEnabled) {
        const ownerPrincipalHash = durableReservations.ownerPrincipalHash;
        const payloadHash = durableReservations.payloadHashByTask?.[taskId]
          ?? authorizationContext.payloadHashByTask?.[taskId];
        const contract = AGENT_CAPABILITY_CONTRACTS[capability.agentId];
        if (!reservationStore || !contract || typeof ownerPrincipalHash !== 'string'
          || typeof payloadHash !== 'string') {
          return Object.freeze({ claimed: false, reason: 'durable_reservation_context_unavailable', executionStarted: false });
        }
        try {
          const prepared = await reservationStore.prepareReservation({
            reservationId: cryptoApi.randomUUID(),
            taskId,
            attemptId,
            fencingToken,
            agentId: capability.agentId,
            action: task.action,
            tool: capability.tool,
            resource: capability.resource,
            operation: capability.operation,
            risk: task.risk,
            environment: durableReservations.environment ?? authorizationContext.environment ?? 'production',
            payloadHash,
            ownerPrincipalHash,
            approvalNonce: durableReservations.approvalNonceByTask?.[taskId],
            maxCallsPerMinute: contract.limits.maxCallsPerMinute,
            maxCallsPerTask: contract.limits.maxCallsPerTask,
            maxConcurrency: contract.limits.concurrency,
            now: now.getTime(),
            leaseMs,
          });
          reservationStatement = prepared.statement;
          reservationMetadata = prepared.metadata;
        } catch {
          return Object.freeze({ claimed: false, reason: 'durable_reservation_preparation_denied', executionStarted: false });
        }
      }

      try {
        const auditRecord = await commitAudited({
          taskId, attemptId, fencingToken, leaseEvent: 'LEASE.CLAIMED', occurredAt: claimedAt,
        }, async () => {
          const statements = [
            db.prepare(
              "INSERT INTO wlf_ai_task_attempts (" +
              "attempt_id, task_id, fencing_token, state, claimed_at, heartbeat_at, lease_expires_at" +
              ") VALUES (?, ?, ?, 'ACTIVE', ?, ?, ?)"
            ).bind(attemptId, taskId, fencingToken, claimedAt, claimedAt, expiresAt),
          ];
          if (reservationStatement) statements.push(reservationStatement);
          return statements;
        });
        return Object.freeze({
          claimed: true, taskId, attemptId, fencingToken,
          claimedAt, leaseExpiresAt: expiresAt, auditHash: auditRecord.recordHash,
          reservationId: reservationMetadata?.reservationId ?? null,
          reservationExpiresAt: reservationMetadata?.expiresAt ?? null,
        });
      } catch {
        return Object.freeze({ claimed: false, reason: 'lease_conflict_or_task_not_claimable' });
      }
    },

    /** Renews only the current ACTIVE lease; heartbeat and audit append are atomic. */
    async heartbeat({ attemptId, fencingToken, leaseMs, now }) {
      assertAttemptRef(attemptId, fencingToken);
      assertLeaseMs(leaseMs);
      const heartbeatAt = assertClock(now);
      const expiresAt = new Date(now.getTime() + leaseMs).toISOString();
      const attempt = await getAttempt(attemptId);
      if (!attempt) return Object.freeze({ renewed: false, reason: 'attempt_unknown' });
      try {
        const auditRecord = await commitAudited({
          taskId: attempt.task_id, attemptId, fencingToken,
          leaseEvent: 'LEASE.HEARTBEAT', occurredAt: heartbeatAt,
        }, async () => [
          db.prepare(
            "UPDATE wlf_ai_task_attempts SET heartbeat_at = ?, lease_expires_at = ? " +
            "WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE' " +
            "AND heartbeat_at < ? AND ? < lease_expires_at AND lease_expires_at < ?"
          ).bind(heartbeatAt, expiresAt, attemptId, fencingToken,
            heartbeatAt, heartbeatAt, expiresAt),
        ]);
        return Object.freeze({ renewed: true, leaseExpiresAt: expiresAt, auditHash: auditRecord.recordHash });
      } catch {
        return Object.freeze({ renewed: false, reason: 'lease_not_current_or_expired' });
      }
    },

    /** Reserves one stable effect key before any future external call. */
    async reserveEffect({ attemptId, fencingToken, effectKey, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!EFFECT_KEY_PATTERN.test(String(effectKey))) throw new TypeError('invalid_effect_key');
      const reservedAt = assertClock(now);
      const attempt = await getAttempt(attemptId);
      if (!attempt) return Object.freeze({ reserved: false, reason: 'attempt_unknown' });
      try {
        const auditRecord = await commitAudited({
          taskId: attempt.task_id, attemptId, fencingToken,
          leaseEvent: 'EFFECT.RESERVED', effectKey, occurredAt: reservedAt,
        }, async () => [
          db.prepare(
            "INSERT INTO wlf_ai_effect_ledger " +
            "(effect_key, task_id, attempt_id, fencing_token, state, reserved_at) " +
            "VALUES (?, ?, ?, ?, 'RESERVED', ?)"
          ).bind(effectKey, attempt.task_id, attemptId, fencingToken, reservedAt),
        ]);
        return Object.freeze({ reserved: true, effectKey, auditHash: auditRecord.recordHash });
      } catch {
        return Object.freeze({ reserved: false, reason: 'effect_duplicate_or_lease_not_current' });
      }
    },

    /** Resolves a reserved effect and appends its WLF-AUDIT/1.1 event atomically. */
    async resolveEffect({ attemptId, fencingToken, effectKey, outcome, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!EFFECT_KEY_PATTERN.test(String(effectKey))
        || !['COMMITTED', 'UNKNOWN'].includes(outcome)) {
        throw new TypeError('invalid_effect_resolution');
      }
      const resolvedAt = assertClock(now);
      const attempt = await getAttempt(attemptId);
      if (!attempt) return Object.freeze({ resolved: false, reason: 'attempt_unknown' });
      const event = outcome === 'COMMITTED' ? 'EFFECT.COMMITTED' : 'EFFECT.UNKNOWN';
      try {
        const auditRecord = await commitAudited({
          taskId: attempt.task_id, attemptId, fencingToken,
          leaseEvent: event, effectKey, occurredAt: resolvedAt,
        }, async () => [
          db.prepare(
            "UPDATE wlf_ai_effect_ledger SET state = ?, resolved_at = ? " +
            "WHERE effect_key = ? AND attempt_id = ? AND fencing_token = ? AND state = 'RESERVED'"
          ).bind(outcome, resolvedAt, effectKey, attemptId, fencingToken),
        ]);
        return Object.freeze({ resolved: true, effectKey, outcome, auditHash: auditRecord.recordHash });
      } catch {
        return Object.freeze({ resolved: false, reason: 'effect_not_reserved_or_lease_not_current' });
      }
    },

    /**
     * Persists a sanitized result, closes the attempt, projects the task
     * terminal state, appends WLF-AUDIT/1.1 and mirrors the operational event.
     */
    async finishAttempt({ attemptId, fencingToken, outcome, now }) {
      assertAttemptRef(attemptId, fencingToken);
      if (!['COMPLETED', 'FAILED'].includes(outcome)) throw new TypeError('invalid_attempt_outcome');
      const finishedAt = assertClock(now);
      const attempt = await getAttempt(attemptId);
      if (!attempt) return Object.freeze({ finished: false, reason: 'attempt_unknown' });
      const succeeded = outcome === 'COMPLETED';
      const event = succeeded ? 'LEASE.COMPLETED' : 'LEASE.FAILED';
      try {
        const auditRecord = await commitAudited({
          taskId: attempt.task_id, attemptId, fencingToken,
          leaseEvent: event, occurredAt: finishedAt,
        }, async () => {
          const statements = [
            db.prepare(
              "INSERT INTO wlf_ai_task_results " +
              "(task_id, attempt_id, fencing_token, outcome, reason_code, recorded_at) " +
              "VALUES (?, ?, ?, ?, ?, ?)"
            ).bind(attempt.task_id, attemptId, fencingToken,
              succeeded ? 'SUCCEEDED' : 'FAILED',
              succeeded ? 'execution_succeeded' : 'execution_failed', finishedAt),
            db.prepare(
              "UPDATE wlf_ai_task_attempts SET state = ?, finished_at = ? " +
              "WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE'"
            ).bind(outcome, finishedAt, attemptId, fencingToken),
          ];
          if (durableReservationsEnabled) {
            statements.push(db.prepare(
              "UPDATE wlf_ai_executor_reservations SET state = 'RELEASED', released_at_ms = ? " +
              "WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE'"
            ).bind(Date.parse(finishedAt), attemptId, fencingToken));
          }
          return statements;
        });
        return Object.freeze({ finished: true, outcome, auditHash: auditRecord.recordHash });
      } catch {
        return Object.freeze({ finished: false, reason: 'lease_not_current_expired_or_result_exists' });
      }
    },

    /**
     * Expired attempts are closed and projected to BLOCKED. No automatic
     * retry or requeue is performed. Effects are counted per attempt, not task.
     */
    async recoverExpiredAttempts({ now, limit = 50 }) {
      const recoveredAt = assertClock(now);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
        throw new TypeError('invalid_recovery_limit');
      }
      const query = await db.prepare(
        "SELECT attempt.attempt_id, attempt.task_id, attempt.fencing_token, " +
        "(SELECT COUNT(*) FROM wlf_ai_effect_ledger AS effect " +
        " WHERE effect.attempt_id = attempt.attempt_id) AS effect_count " +
        "FROM wlf_ai_task_attempts AS attempt " +
        "WHERE attempt.state = 'ACTIVE' AND attempt.lease_expires_at <= ? " +
        "ORDER BY attempt.lease_expires_at ASC LIMIT ?"
      ).bind(recoveredAt, limit).all();
      if (!isRecord(query) || !Array.isArray(query.results)) {
        throw new Error('lease_recovery_query_failed');
      }

      const classifications = [];
      for (const row of query.results) {
        const hasEffects = Number(row.effect_count) > 0;
        const state = hasEffects ? 'REVIEW_REQUIRED' : 'ABANDONED';
        const classification = hasEffects ? 'review_effects_present' : 'recoverable_no_effects';
        const event = hasEffects ? 'LEASE.REVIEW_REQUIRED' : 'LEASE.ABANDONED';
        try {
          const auditRecord = await commitAudited({
            taskId: row.task_id,
            attemptId: row.attempt_id,
            fencingToken: Number(row.fencing_token),
            leaseEvent: event,
            occurredAt: recoveredAt,
          }, async () => [
            db.prepare(
              "UPDATE wlf_ai_task_attempts " +
              "SET state = ?, finished_at = ?, recovery_classification = ? " +
              "WHERE attempt_id = ? AND fencing_token = ? AND state = 'ACTIVE' " +
              "AND lease_expires_at <= ?"
            ).bind(state, recoveredAt, classification,
              row.attempt_id, row.fencing_token, recoveredAt),
          ]);
          classifications.push(Object.freeze({
            taskId: row.task_id,
            attemptId: row.attempt_id,
            fencingToken: Number(row.fencing_token),
            state,
            classification,
            taskState: 'BLOCKED',
            automaticRetry: false,
            auditHash: auditRecord.recordHash,
          }));
        } catch {
          // A concurrent recovery or state transition won; no partial event remains.
          continue;
        }
      }
      return Object.freeze(classifications);
    },
  });
}
