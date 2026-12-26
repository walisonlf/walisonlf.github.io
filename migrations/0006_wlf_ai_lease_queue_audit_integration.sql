-- WLF AI OS Lease-to-Queue & WLF-AUDIT/1.1 integration.
-- This migration is additive: historical WLF-AUDIT/1.0 rows and hashes stay
-- in wlf_ai_audit_events unchanged. New lease-aware records use a separate
-- table but append to the same chain head.
-- No executor, endpoint, cron, remote binding or external effect is added.

ALTER TABLE wlf_ai_tasks
  ADD COLUMN recovery_status TEXT NOT NULL DEFAULT 'NONE'
  CHECK (recovery_status IN ('NONE', 'RECOVERABLE_NO_EFFECTS', 'REVIEW_REQUIRED'));

CREATE TABLE IF NOT EXISTS wlf_ai_audit_events_v11 (
  event_id TEXT PRIMARY KEY NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUDIT/1.1'),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  event TEXT NOT NULL CHECK (event IN (
    'EXECUTION.STARTED',
    'EXECUTION.HEARTBEAT',
    'EFFECT.RESERVED',
    'EFFECT.COMMITTED',
    'EFFECT.UNKNOWN',
    'EXECUTION.ABANDONED',
    'EXECUTION.REVIEW_REQUIRED',
    'EXECUTION.SUCCEEDED',
    'EXECUTION.FAILED'
  )),
  actor TEXT NOT NULL CHECK (actor = 'system'),
  decision TEXT NOT NULL CHECK (decision IN (
    'STARTED', 'HEARTBEAT', 'RESERVED', 'COMMITTED', 'UNKNOWN',
    'ABANDONED', 'REVIEW_REQUIRED', 'SUCCEEDED', 'FAILED'
  )),
  reason_code TEXT NOT NULL CHECK (reason_code IN (
    'execution_started', 'execution_heartbeat',
    'effect_reserved', 'effect_committed', 'effect_unknown',
    'execution_abandoned', 'execution_review_required',
    'execution_succeeded', 'execution_failed'
  )),
  occurred_at TEXT NOT NULL,
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  effect_key TEXT REFERENCES wlf_ai_effect_ledger(effect_key),
  CHECK (
    (event IN ('EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN')
      AND effect_key IS NOT NULL)
    OR
    (event NOT IN ('EFFECT.RESERVED', 'EFFECT.COMMITTED', 'EFFECT.UNKNOWN')
      AND effect_key IS NULL)
  ),
  CHECK (
    (event = 'EXECUTION.STARTED' AND decision = 'STARTED' AND reason_code = 'execution_started')
    OR (event = 'EXECUTION.HEARTBEAT' AND decision = 'HEARTBEAT' AND reason_code = 'execution_heartbeat')
    OR (event = 'EFFECT.RESERVED' AND decision = 'RESERVED' AND reason_code = 'effect_reserved')
    OR (event = 'EFFECT.COMMITTED' AND decision = 'COMMITTED' AND reason_code = 'effect_committed')
    OR (event = 'EFFECT.UNKNOWN' AND decision = 'UNKNOWN' AND reason_code = 'effect_unknown')
    OR (event = 'EXECUTION.ABANDONED' AND decision = 'ABANDONED' AND reason_code = 'execution_abandoned')
    OR (event = 'EXECUTION.REVIEW_REQUIRED' AND decision = 'REVIEW_REQUIRED' AND reason_code = 'execution_review_required')
    OR (event = 'EXECUTION.SUCCEEDED' AND decision = 'SUCCEEDED' AND reason_code = 'execution_succeeded')
    OR (event = 'EXECUTION.FAILED' AND decision = 'FAILED' AND reason_code = 'execution_failed')
  )
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v11_task_time
  ON wlf_ai_audit_events_v11 (task_id, occurred_at);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v11_attempt
  ON wlf_ai_audit_events_v11 (attempt_id, fencing_token, occurred_at);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_ai_audit_v11_attempt_terminal
  ON wlf_ai_audit_events_v11 (attempt_id, event)
  WHERE event IN (
    'EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED',
    'EXECUTION.ABANDONED', 'EXECUTION.REVIEW_REQUIRED'
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_ai_audit_v11_unique_transition
  ON wlf_ai_audit_events_v11 (attempt_id, event, occurred_at, COALESCE(effect_key, ''));

-- One global chain is shared by both protocol versions. We never backfill,
-- rewrite or rehash 1.0 records; the hash pointer is the ordering authority.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_guard_head
BEFORE INSERT ON wlf_ai_audit_events_v11
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_chain_head_conflict');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_advance_head
AFTER INSERT ON wlf_ai_audit_events_v11
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_audit_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_no_update
BEFORE UPDATE ON wlf_ai_audit_events_v11
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_no_delete
BEFORE DELETE ON wlf_ai_audit_events_v11
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

-- Each version 1.1 event must describe a real, already-persisted transition.
-- Statements in a D1 batch run in order; a failed condition rolls the batch back.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_event_guard
BEFORE INSERT ON wlf_ai_audit_events_v11
FOR EACH ROW
WHEN NOT (
  (
    NEW.event = 'EXECUTION.STARTED'
    AND NEW.occurred_at IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_task_attempts AS attempt
      JOIN wlf_ai_tasks AS task ON task.task_id = attempt.task_id
      WHERE attempt.attempt_id = NEW.attempt_id
        AND attempt.task_id = NEW.task_id
        AND attempt.fencing_token = NEW.fencing_token
        AND attempt.state = 'ACTIVE'
        AND attempt.claimed_at = NEW.occurred_at
        AND attempt.lease_expires_at > NEW.occurred_at
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND task.state = 'READY'
        AND task.recovery_status = 'NONE'
        AND task.expires_at > NEW.occurred_at
        AND (
          (task.requires_approval = 0 AND task.approval_status = 'not_required' AND task.risk IN ('R0', 'R1'))
          OR
          (task.requires_approval = 1 AND task.approval_status = 'approved'
            AND EXISTS (
              SELECT 1 FROM wlf_ai_approvals AS approval
              WHERE approval.task_id = task.task_id
                AND approval.decision = 'APPROVED'
                AND approval.actor = 'owner'
            ))
        )
    )
  )
  OR (
    NEW.event = 'EXECUTION.HEARTBEAT'
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_task_attempts AS attempt
      JOIN wlf_ai_tasks AS task ON task.task_id = attempt.task_id
      WHERE attempt.attempt_id = NEW.attempt_id
        AND attempt.task_id = NEW.task_id
        AND attempt.fencing_token = NEW.fencing_token
        AND attempt.state = 'ACTIVE'
        AND attempt.heartbeat_at = NEW.occurred_at
        AND attempt.heartbeat_at > attempt.claimed_at
        AND attempt.lease_expires_at > NEW.occurred_at
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
  OR (
    NEW.event = 'EFFECT.RESERVED'
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_effect_ledger AS effect
      JOIN wlf_ai_task_attempts AS attempt ON attempt.attempt_id = effect.attempt_id
      JOIN wlf_ai_tasks AS task ON task.task_id = effect.task_id
      WHERE effect.effect_key = NEW.effect_key
        AND effect.task_id = NEW.task_id
        AND effect.attempt_id = NEW.attempt_id
        AND effect.fencing_token = NEW.fencing_token
        AND effect.state = 'RESERVED'
        AND effect.reserved_at = NEW.occurred_at
        AND attempt.state = 'ACTIVE'
        AND attempt.lease_expires_at > NEW.occurred_at
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
  OR (
    NEW.event IN ('EFFECT.COMMITTED', 'EFFECT.UNKNOWN')
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_effect_ledger AS effect
      JOIN wlf_ai_task_attempts AS attempt ON attempt.attempt_id = effect.attempt_id
      JOIN wlf_ai_tasks AS task ON task.task_id = effect.task_id
      WHERE effect.effect_key = NEW.effect_key
        AND effect.task_id = NEW.task_id
        AND effect.attempt_id = NEW.attempt_id
        AND effect.fencing_token = NEW.fencing_token
        AND effect.state = CASE NEW.event
          WHEN 'EFFECT.COMMITTED' THEN 'COMMITTED'
          ELSE 'UNKNOWN'
        END
        AND effect.resolved_at = NEW.occurred_at
        AND attempt.state = 'ACTIVE'
        AND attempt.lease_expires_at > NEW.occurred_at
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
  OR (
    NEW.event IN ('EXECUTION.SUCCEEDED', 'EXECUTION.FAILED')
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_task_attempts AS attempt
      JOIN wlf_ai_task_results AS result
        ON result.task_id = attempt.task_id
        AND result.attempt_id = attempt.attempt_id
        AND result.fencing_token = attempt.fencing_token
      JOIN wlf_ai_tasks AS task ON task.task_id = attempt.task_id
      WHERE attempt.attempt_id = NEW.attempt_id
        AND attempt.task_id = NEW.task_id
        AND attempt.fencing_token = NEW.fencing_token
        AND attempt.state = CASE NEW.event
          WHEN 'EXECUTION.SUCCEEDED' THEN 'COMPLETED'
          ELSE 'FAILED'
        END
        AND attempt.finished_at = NEW.occurred_at
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND result.outcome = CASE NEW.event
          WHEN 'EXECUTION.SUCCEEDED' THEN 'SUCCEEDED'
          ELSE 'FAILED'
        END
        AND result.recorded_at = NEW.occurred_at
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
  OR (
    NEW.event = 'EXECUTION.ABANDONED'
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_task_attempts AS attempt
      JOIN wlf_ai_tasks AS task ON task.task_id = attempt.task_id
      WHERE attempt.attempt_id = NEW.attempt_id
        AND attempt.task_id = NEW.task_id
        AND attempt.fencing_token = NEW.fencing_token
        AND attempt.state = 'ABANDONED'
        AND attempt.finished_at = NEW.occurred_at
        AND attempt.recovery_classification = 'recoverable_no_effects'
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM wlf_ai_effect_ledger AS effect
          WHERE effect.attempt_id = attempt.attempt_id
        )
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
  OR (
    NEW.event = 'EXECUTION.REVIEW_REQUIRED'
    AND EXISTS (
      SELECT 1
      FROM wlf_ai_task_attempts AS attempt
      JOIN wlf_ai_tasks AS task ON task.task_id = attempt.task_id
      WHERE attempt.attempt_id = NEW.attempt_id
        AND attempt.task_id = NEW.task_id
        AND attempt.fencing_token = NEW.fencing_token
        AND attempt.state = 'REVIEW_REQUIRED'
        AND attempt.finished_at = NEW.occurred_at
        AND attempt.recovery_classification IN ('review_effects_present', 'review_ambiguous')
        AND attempt.fencing_token = (
          SELECT MAX(current_attempt.fencing_token)
          FROM wlf_ai_task_attempts AS current_attempt
          WHERE current_attempt.task_id = NEW.task_id
        )
        AND (
          attempt.recovery_classification = 'review_ambiguous'
          OR EXISTS (
            SELECT 1 FROM wlf_ai_effect_ledger AS effect
            WHERE effect.attempt_id = attempt.attempt_id
          )
        )
        AND task.state = 'RUNNING'
        AND task.recovery_status = 'NONE'
    )
  )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_v11_event_not_corresponding_to_transition');
END;

-- Add a migration guard that prevents re-claim after recovery. A recovered
-- task remains BLOCKED until a future, explicitly authorized owner workflow exists.
DROP TRIGGER IF EXISTS wlf_ai_attempt_claim_guard;

CREATE TRIGGER wlf_ai_attempt_claim_guard
BEFORE INSERT ON wlf_ai_task_attempts
FOR EACH ROW
WHEN NOT (
  NEW.state = 'ACTIVE'
  AND EXISTS (
    SELECT 1 FROM wlf_ai_tasks
    WHERE task_id = NEW.task_id
      AND state = 'READY'
      AND recovery_status = 'NONE'
      AND expires_at > NEW.claimed_at
      AND (
        (requires_approval = 0 AND approval_status = 'not_required' AND risk IN ('R0', 'R1'))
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

-- Extend the existing state guard without weakening the approval lifecycle.
DROP TRIGGER IF EXISTS wlf_ai_task_state_transition_guard;

CREATE TRIGGER wlf_ai_task_state_transition_guard
BEFORE UPDATE OF state, approval_status, recovery_status ON wlf_ai_tasks
FOR EACH ROW
WHEN NEW.state IS NOT OLD.state
  OR NEW.approval_status IS NOT OLD.approval_status
  OR NEW.recovery_status IS NOT OLD.recovery_status
BEGIN
  SELECT CASE WHEN NOT (
    (
      OLD.state = 'WAITING_APPROVAL'
      AND OLD.approval_status = 'pending'
      AND NEW.state = 'READY'
      AND NEW.approval_status = 'approved'
      AND NEW.recovery_status = OLD.recovery_status
      AND EXISTS (
        SELECT 1 FROM wlf_ai_approvals
        WHERE task_id = OLD.task_id AND decision = 'APPROVED' AND actor = 'owner'
      )
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id AND event = 'APPROVAL.GRANTED'
          AND actor = 'owner' AND decision = 'APPROVED'
      )
    )
    OR (
      OLD.state = 'WAITING_APPROVAL'
      AND OLD.approval_status = 'pending'
      AND NEW.state = 'BLOCKED'
      AND NEW.approval_status = 'rejected'
      AND NEW.recovery_status = OLD.recovery_status
      AND EXISTS (
        SELECT 1 FROM wlf_ai_approvals
        WHERE task_id = OLD.task_id AND decision = 'REJECTED' AND actor = 'owner'
      )
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id AND event = 'APPROVAL.REJECTED'
          AND actor = 'owner' AND decision = 'REJECTED'
      )
    )
    OR (
      OLD.state = 'READY'
      AND NEW.state = 'RUNNING'
      AND NEW.approval_status = OLD.approval_status
      AND NEW.recovery_status = 'NONE'
      AND (
        (
          OLD.recovery_status = 'NONE'
          AND (
            (OLD.requires_approval = 0 AND OLD.approval_status = 'not_required' AND OLD.risk IN ('R0', 'R1'))
            OR
            (OLD.requires_approval = 1 AND OLD.approval_status = 'approved'
              AND EXISTS (
                SELECT 1 FROM wlf_ai_approvals
                WHERE task_id = OLD.task_id AND decision = 'APPROVED' AND actor = 'owner'
              ))
          )
          AND EXISTS (
            SELECT 1 FROM wlf_ai_audit_events
            WHERE task_id = OLD.task_id AND event = 'EXECUTION.STARTED'
              AND actor = 'system' AND decision = 'STARTED'
          )
        )
        OR EXISTS (
          SELECT 1 FROM wlf_ai_audit_events_v11 AS audit
          JOIN wlf_ai_task_attempts AS attempt
            ON attempt.attempt_id = audit.attempt_id
            AND attempt.task_id = audit.task_id
            AND attempt.fencing_token = audit.fencing_token
          WHERE audit.task_id = OLD.task_id
            AND audit.event = 'EXECUTION.STARTED'
            AND audit.decision = 'STARTED'
            AND audit.actor = 'system'
            AND attempt.state = 'ACTIVE'
        )
      )
    )
    OR (
      OLD.state = 'RUNNING'
      AND NEW.state = 'SUCCEEDED'
      AND NEW.approval_status = OLD.approval_status
      AND NEW.recovery_status = 'NONE'
      AND (
        EXISTS (
          SELECT 1 FROM wlf_ai_audit_events
          WHERE task_id = OLD.task_id AND event = 'EXECUTION.SUCCEEDED'
            AND actor = 'system' AND decision = 'SUCCEEDED'
        )
        OR EXISTS (
          SELECT 1 FROM wlf_ai_audit_events_v11 AS audit
          JOIN wlf_ai_task_attempts AS attempt
            ON attempt.attempt_id = audit.attempt_id
            AND attempt.task_id = audit.task_id
            AND attempt.fencing_token = audit.fencing_token
          WHERE audit.task_id = OLD.task_id
            AND audit.event = 'EXECUTION.SUCCEEDED'
            AND audit.decision = 'SUCCEEDED'
            AND audit.actor = 'system'
            AND attempt.state = 'COMPLETED'
        )
      )
    )
    OR (
      OLD.state = 'RUNNING'
      AND NEW.state = 'FAILED'
      AND NEW.approval_status = OLD.approval_status
      AND NEW.recovery_status = 'NONE'
      AND (
        EXISTS (
          SELECT 1 FROM wlf_ai_audit_events
          WHERE task_id = OLD.task_id AND event = 'EXECUTION.FAILED'
            AND actor = 'system' AND decision = 'FAILED'
        )
        OR EXISTS (
          SELECT 1 FROM wlf_ai_audit_events_v11 AS audit
          JOIN wlf_ai_task_attempts AS attempt
            ON attempt.attempt_id = audit.attempt_id
            AND attempt.task_id = audit.task_id
            AND attempt.fencing_token = audit.fencing_token
          WHERE audit.task_id = OLD.task_id
            AND audit.event = 'EXECUTION.FAILED'
            AND audit.decision = 'FAILED'
            AND audit.actor = 'system'
            AND attempt.state = 'FAILED'
        )
      )
    )
    OR (
      OLD.state = 'RUNNING'
      AND NEW.state = 'BLOCKED'
      AND NEW.approval_status = OLD.approval_status
      AND OLD.recovery_status = 'NONE'
      AND (
        (
          NEW.recovery_status = 'RECOVERABLE_NO_EFFECTS'
          AND EXISTS (
            SELECT 1 FROM wlf_ai_audit_events_v11
            WHERE task_id = OLD.task_id AND event = 'EXECUTION.ABANDONED'
              AND decision = 'ABANDONED' AND actor = 'system'
          )
        )
        OR
        (
          NEW.recovery_status = 'REVIEW_REQUIRED'
          AND EXISTS (
            SELECT 1 FROM wlf_ai_audit_events_v11
            WHERE task_id = OLD.task_id AND event = 'EXECUTION.REVIEW_REQUIRED'
              AND decision = 'REVIEW_REQUIRED' AND actor = 'system'
          )
        )
      )
    )
  ) THEN RAISE(ABORT, 'wlf_ai_task_state_transition_not_authorized') END;
END;

-- The WLF-AUDIT/1.1 event is the atomic command that projects the task state.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v11_apply_task_lifecycle
AFTER INSERT ON wlf_ai_audit_events_v11
FOR EACH ROW
WHEN NEW.event IN (
  'EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED',
  'EXECUTION.ABANDONED', 'EXECUTION.REVIEW_REQUIRED'
)
BEGIN
  UPDATE wlf_ai_tasks
  SET
    state = CASE NEW.event
      WHEN 'EXECUTION.STARTED' THEN 'RUNNING'
      WHEN 'EXECUTION.SUCCEEDED' THEN 'SUCCEEDED'
      WHEN 'EXECUTION.FAILED' THEN 'FAILED'
      ELSE 'BLOCKED'
    END,
    recovery_status = CASE NEW.event
      WHEN 'EXECUTION.ABANDONED' THEN 'RECOVERABLE_NO_EFFECTS'
      WHEN 'EXECUTION.REVIEW_REQUIRED' THEN 'REVIEW_REQUIRED'
      ELSE recovery_status
    END
  WHERE task_id = NEW.task_id;
END;

-- The operational lease log remains a projection. New rows must link to the
-- corresponding immutable WLF-AUDIT/1.1 record; old rows may remain unlinked.
ALTER TABLE wlf_ai_lease_events
  ADD COLUMN audit_event_id TEXT REFERENCES wlf_ai_audit_events_v11(event_id);

ALTER TABLE wlf_ai_lease_events
  ADD COLUMN audit_record_hash TEXT
  CHECK (audit_record_hash IS NULL OR length(audit_record_hash) = 64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_ai_lease_events_audit_id
  ON wlf_ai_lease_events (audit_event_id)
  WHERE audit_event_id IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS wlf_ai_lease_event_audit_link_guard
BEFORE INSERT ON wlf_ai_lease_events
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1
  FROM wlf_ai_audit_events_v11 AS audit
  WHERE audit.event_id = NEW.audit_event_id
    AND audit.record_hash = NEW.audit_record_hash
    AND audit.task_id = NEW.task_id
    AND audit.attempt_id = NEW.attempt_id
    AND audit.fencing_token = NEW.fencing_token
    AND (
      (NEW.event = 'LEASE.CLAIMED' AND audit.event = 'EXECUTION.STARTED')
      OR (NEW.event = 'LEASE.HEARTBEAT' AND audit.event = 'EXECUTION.HEARTBEAT')
      OR (NEW.event = 'LEASE.ABANDONED' AND audit.event = 'EXECUTION.ABANDONED')
      OR (NEW.event = 'LEASE.REVIEW_REQUIRED' AND audit.event = 'EXECUTION.REVIEW_REQUIRED')
      OR (NEW.event = 'LEASE.COMPLETED' AND audit.event = 'EXECUTION.SUCCEEDED')
      OR (NEW.event = 'LEASE.FAILED' AND audit.event = 'EXECUTION.FAILED')
      OR (NEW.event = 'EFFECT.RESERVED' AND audit.event = 'EFFECT.RESERVED')
      OR (NEW.event = 'EFFECT.COMMITTED' AND audit.event = 'EFFECT.COMMITTED')
      OR (NEW.event = 'EFFECT.UNKNOWN' AND audit.event = 'EFFECT.UNKNOWN')
    )
    AND audit.effect_key IS NEW.effect_key
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_lease_event_audit_link_required');
END;

-- Recovery is a terminal block in this phase. No caller can turn it back into
-- READY until a separate owner-authorized recovery transition is implemented.
