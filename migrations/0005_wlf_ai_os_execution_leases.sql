-- WLF AI OS execution leases, fencing and safe recovery (ADR 0016).
-- Additive only: does not alter migrations 0001-0004, the task lifecycle
-- triggers or the WLF-AUDIT hash chain. No executor, endpoint, cron or
-- handler is introduced. Operational metadata only: never store payload,
-- documents, credentials or fiscal content in these tables.
--
-- Task state projection (READY/RUNNING/...) and WLF-AUDIT chain events for
-- lease transitions require a coordinated parser/trigger update and are
-- intentionally deferred; lease transitions are recorded in the append-only
-- wlf_ai_lease_events table below. This adapter is not wired to any Worker
-- route, so claiming a lease here cannot start real execution.

CREATE TABLE IF NOT EXISTS wlf_ai_task_attempts (
  attempt_id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  state TEXT NOT NULL CHECK (state IN (
    'ACTIVE', 'ABANDONED', 'COMPLETED', 'FAILED', 'REVIEW_REQUIRED'
  )),
  claimed_at TEXT NOT NULL,
  heartbeat_at TEXT NOT NULL,
  lease_expires_at TEXT NOT NULL,
  finished_at TEXT,
  recovery_classification TEXT CHECK (recovery_classification IN (
    'recoverable_no_effects', 'review_effects_present', 'review_ambiguous'
  )),
  UNIQUE (task_id, fencing_token),
  CHECK (lease_expires_at > claimed_at),
  CHECK (heartbeat_at >= claimed_at),
  CHECK (
    (state = 'ACTIVE' AND finished_at IS NULL)
    OR (state <> 'ACTIVE' AND finished_at IS NOT NULL)
  )
);

-- At most one ACTIVE attempt per task, enforced by the database itself.
CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_ai_attempts_one_active
  ON wlf_ai_task_attempts (task_id) WHERE state = 'ACTIVE';

CREATE INDEX IF NOT EXISTS idx_wlf_ai_attempts_expiry
  ON wlf_ai_task_attempts (state, lease_expires_at);

-- Claim guard: task must exist, be READY and unexpired at claim time, the
-- fencing token must be exactly max+1 (monotonic, never reused) and no
-- other ACTIVE attempt may exist for the task.
CREATE TRIGGER IF NOT EXISTS wlf_ai_attempt_claim_guard
BEFORE INSERT ON wlf_ai_task_attempts
FOR EACH ROW
WHEN NOT (
  NEW.state = 'ACTIVE'
  AND EXISTS (
    SELECT 1 FROM wlf_ai_tasks
    WHERE task_id = NEW.task_id
      AND state = 'READY'
      AND expires_at > NEW.claimed_at
      AND (
        (requires_approval = 0 AND approval_status = 'not_required'
          AND risk IN ('R0', 'R1'))
        OR (requires_approval = 1 AND approval_status = 'approved')
      )
  )
  AND NEW.fencing_token = COALESCE((
    SELECT MAX(fencing_token) FROM wlf_ai_task_attempts
    WHERE task_id = NEW.task_id
  ), 0) + 1
  AND NOT EXISTS (
    SELECT 1 FROM wlf_ai_task_attempts
    WHERE task_id = NEW.task_id AND state = 'ACTIVE'
  )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_lease_claim_not_authorized');
END;

-- Attempt mutation guard: identity fields are immutable; only the ACTIVE
-- attempt holding the current (maximum) fencing token may heartbeat before
-- expiry or reach a terminal state; an expired ACTIVE attempt may only be
-- marked ABANDONED or REVIEW_REQUIRED by recovery. Terminal states are
-- immutable, so a stale worker can never write after losing its lease.
CREATE TRIGGER IF NOT EXISTS wlf_ai_attempt_mutation_guard
BEFORE UPDATE ON wlf_ai_task_attempts
FOR EACH ROW
WHEN NOT (
  NEW.attempt_id = OLD.attempt_id
  AND NEW.task_id = OLD.task_id
  AND NEW.fencing_token = OLD.fencing_token
  AND NEW.claimed_at = OLD.claimed_at
  AND OLD.state = 'ACTIVE'
  AND OLD.fencing_token = (
    SELECT MAX(fencing_token) FROM wlf_ai_task_attempts
    WHERE task_id = OLD.task_id
  )
  AND (
    -- Heartbeat: still ACTIVE, lease not yet expired at heartbeat time,
    -- expiry only moves forward.
    (
      NEW.state = 'ACTIVE'
      AND NEW.finished_at IS NULL
      AND NEW.heartbeat_at > OLD.heartbeat_at
      AND NEW.heartbeat_at < OLD.lease_expires_at
      AND NEW.lease_expires_at > OLD.lease_expires_at
      AND NEW.recovery_classification IS OLD.recovery_classification
    )
    -- Terminal completion/failure by the current token holder before expiry.
    OR (
      NEW.state IN ('COMPLETED', 'FAILED')
      AND NEW.finished_at IS NOT NULL
      AND NEW.finished_at < OLD.lease_expires_at
      AND NEW.heartbeat_at = OLD.heartbeat_at
      AND NEW.lease_expires_at = OLD.lease_expires_at
    )
    -- Recovery of an expired attempt: abandon or require human review.
    -- Timeout alone never authorizes repeating effects.
    OR (
      NEW.state IN ('ABANDONED', 'REVIEW_REQUIRED')
      AND NEW.finished_at IS NOT NULL
      AND NEW.finished_at >= OLD.lease_expires_at
      AND NEW.heartbeat_at = OLD.heartbeat_at
      AND NEW.lease_expires_at = OLD.lease_expires_at
      AND NEW.recovery_classification IS NOT NULL
    )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_lease_mutation_not_authorized');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_attempt_no_delete
BEFORE DELETE ON wlf_ai_task_attempts
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_task_attempts_are_immutable');
END;

-- Per-effect idempotency ledger. The stable effect key is reserved before
-- any (future) external call; a duplicate key can never be reserved twice.
CREATE TABLE IF NOT EXISTS wlf_ai_effect_ledger (
  effect_key TEXT PRIMARY KEY NOT NULL
    CHECK (length(effect_key) BETWEEN 8 AND 200),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  state TEXT NOT NULL CHECK (state IN ('RESERVED', 'COMMITTED', 'UNKNOWN')),
  reserved_at TEXT NOT NULL,
  resolved_at TEXT,
  CHECK (
    (state = 'RESERVED' AND resolved_at IS NULL)
    OR (state <> 'RESERVED' AND resolved_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_effect_task
  ON wlf_ai_effect_ledger (task_id, state);

-- Only the ACTIVE attempt with the current fencing token and an unexpired
-- lease may reserve an effect.
CREATE TRIGGER IF NOT EXISTS wlf_ai_effect_reserve_guard
BEFORE INSERT ON wlf_ai_effect_ledger
FOR EACH ROW
WHEN NOT (
  NEW.state = 'RESERVED'
  AND EXISTS (
    SELECT 1 FROM wlf_ai_task_attempts
    WHERE attempt_id = NEW.attempt_id
      AND task_id = NEW.task_id
      AND fencing_token = NEW.fencing_token
      AND state = 'ACTIVE'
      AND lease_expires_at > NEW.reserved_at
      AND fencing_token = (
        SELECT MAX(fencing_token) FROM wlf_ai_task_attempts
        WHERE task_id = NEW.task_id
      )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_effect_reserve_not_authorized');
END;

-- Only the same current token holder may resolve its reserved effect.
CREATE TRIGGER IF NOT EXISTS wlf_ai_effect_resolve_guard
BEFORE UPDATE ON wlf_ai_effect_ledger
FOR EACH ROW
WHEN NOT (
  NEW.effect_key = OLD.effect_key
  AND NEW.task_id = OLD.task_id
  AND NEW.attempt_id = OLD.attempt_id
  AND NEW.fencing_token = OLD.fencing_token
  AND NEW.reserved_at = OLD.reserved_at
  AND OLD.state = 'RESERVED'
  AND NEW.state IN ('COMMITTED', 'UNKNOWN')
  AND NEW.resolved_at IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM wlf_ai_task_attempts
    WHERE attempt_id = OLD.attempt_id
      AND state = 'ACTIVE'
      AND lease_expires_at > NEW.resolved_at
      AND fencing_token = (
        SELECT MAX(fencing_token) FROM wlf_ai_task_attempts
        WHERE task_id = OLD.task_id
      )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_effect_resolve_not_authorized');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_effect_no_delete
BEFORE DELETE ON wlf_ai_effect_ledger
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_effect_ledger_is_immutable');
END;

-- Sanitized result: operational status only, one per task, written only by
-- the current fencing token holder. No payload or fiscal content.
CREATE TABLE IF NOT EXISTS wlf_ai_task_results (
  task_id TEXT PRIMARY KEY NOT NULL REFERENCES wlf_ai_tasks(task_id),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  outcome TEXT NOT NULL CHECK (outcome IN ('SUCCEEDED', 'FAILED')),
  reason_code TEXT NOT NULL CHECK (reason_code IN (
    'execution_succeeded', 'execution_failed'
  )),
  recorded_at TEXT NOT NULL
);

CREATE TRIGGER IF NOT EXISTS wlf_ai_result_guard
BEFORE INSERT ON wlf_ai_task_results
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1 FROM wlf_ai_task_attempts
  WHERE attempt_id = NEW.attempt_id
    AND task_id = NEW.task_id
    AND fencing_token = NEW.fencing_token
    AND state = 'ACTIVE'
    AND lease_expires_at > NEW.recorded_at
    AND fencing_token = (
      SELECT MAX(fencing_token) FROM wlf_ai_task_attempts
      WHERE task_id = NEW.task_id
    )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_result_write_not_authorized');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_result_no_update
BEFORE UPDATE ON wlf_ai_task_results
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_task_results_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_result_no_delete
BEFORE DELETE ON wlf_ai_task_results
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_task_results_are_immutable');
END;

-- Append-only lease transition log (operational audit for this phase).
CREATE TABLE IF NOT EXISTS wlf_ai_lease_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  event TEXT NOT NULL CHECK (event IN (
    'LEASE.CLAIMED', 'LEASE.HEARTBEAT', 'LEASE.ABANDONED',
    'LEASE.REVIEW_REQUIRED', 'LEASE.COMPLETED', 'LEASE.FAILED',
    'EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN'
  )),
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_lease_events_task
  ON wlf_ai_lease_events (task_id, occurred_at);

CREATE TRIGGER IF NOT EXISTS wlf_ai_lease_event_guard
BEFORE INSERT ON wlf_ai_lease_events
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1 FROM wlf_ai_task_attempts
  WHERE attempt_id = NEW.attempt_id
    AND task_id = NEW.task_id
    AND fencing_token = NEW.fencing_token
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_lease_event_not_authorized');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_lease_event_no_update
BEFORE UPDATE ON wlf_ai_lease_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_lease_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_lease_event_no_delete
BEFORE DELETE ON wlf_ai_lease_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_lease_events_are_immutable');
END;
