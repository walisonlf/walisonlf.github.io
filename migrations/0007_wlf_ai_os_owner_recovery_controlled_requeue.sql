-- WLF AI OS Owner Recovery & Controlled Requeue (ADR 0018).
-- Additive only. A signed Cloudflare Access identity and explicit owner decision
-- are required to transition BLOCKED -> READY. No execution or retry is triggered.

CREATE TABLE IF NOT EXISTS wlf_ai_audit_events_v12 (
  event_id TEXT PRIMARY KEY NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUDIT/1.2'),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  event TEXT NOT NULL CHECK (event = 'EXECUTION.OWNER_REQUEUE_APPROVED'),
  actor TEXT NOT NULL CHECK (actor = 'owner'),
  decision TEXT NOT NULL CHECK (decision = 'REQUEUE_APPROVED'),
  reason_code TEXT NOT NULL CHECK (reason_code = 'owner_requeue_approved'),
  occurred_at TEXT NOT NULL,
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  next_fencing_token INTEGER NOT NULL CHECK (next_fencing_token = fencing_token + 1),
  owner_principal_hash TEXT NOT NULL CHECK (
    length(owner_principal_hash) = 64
    AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  effect_count INTEGER NOT NULL CHECK (effect_count = 0),
  UNIQUE (task_id, attempt_id, event)
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v12_task_time
  ON wlf_ai_audit_events_v12 (task_id, occurred_at);

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_guard_head
BEFORE INSERT ON wlf_ai_audit_events_v12
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_chain_head_conflict');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_advance_head
AFTER INSERT ON wlf_ai_audit_events_v12
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_audit_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_no_update
BEFORE UPDATE ON wlf_ai_audit_events_v12
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_no_delete
BEFORE DELETE ON wlf_ai_audit_events_v12
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

-- D1 rechecks durable task, attempt, fencing and effect facts; the owner adapter verifies the Access JWT signature and claims.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_event_guard
BEFORE INSERT ON wlf_ai_audit_events_v12
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1
  FROM wlf_ai_tasks AS task
  JOIN wlf_ai_task_attempts AS attempt
    ON attempt.task_id = task.task_id
    AND attempt.attempt_id = NEW.attempt_id
    AND attempt.fencing_token = NEW.fencing_token
  WHERE task.task_id = NEW.task_id
    AND task.state = 'BLOCKED'
    AND task.recovery_status = 'RECOVERABLE_NO_EFFECTS'
    AND task.expires_at > NEW.occurred_at
    AND (
      (task.requires_approval = 0
        AND task.approval_status = 'not_required'
        AND task.risk IN ('R0', 'R1'))
      OR
      (task.requires_approval = 1 AND task.approval_status = 'approved')
    )
    AND attempt.state = 'ABANDONED'
    AND attempt.recovery_classification = 'recoverable_no_effects'
    AND attempt.fencing_token = (
      SELECT MAX(current_attempt.fencing_token)
      FROM wlf_ai_task_attempts AS current_attempt
      WHERE current_attempt.task_id = NEW.task_id
    )
    AND NEW.fencing_token = (
      SELECT COALESCE(MAX(current_attempt.fencing_token), 0)
      FROM wlf_ai_task_attempts AS current_attempt
      WHERE current_attempt.task_id = NEW.task_id
    )
    AND NEW.next_fencing_token = (
      SELECT COALESCE(MAX(current_attempt.fencing_token), 0) + 1
      FROM wlf_ai_task_attempts AS current_attempt
      WHERE current_attempt.task_id = NEW.task_id
    )
    AND NEW.effect_count = 0
    AND NOT EXISTS (
      SELECT 1 FROM wlf_ai_effect_ledger AS effect
      WHERE effect.task_id = NEW.task_id
    )
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_owner_requeue_precondition_failed');
END;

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
    OR (
      OLD.state = 'BLOCKED'
      AND OLD.recovery_status = 'RECOVERABLE_NO_EFFECTS'
      AND NEW.state = 'READY'
      AND NEW.recovery_status = 'NONE'
      AND NEW.approval_status = OLD.approval_status
      AND EXISTS (
        SELECT 1
        FROM wlf_ai_audit_events_v12 AS audit
        JOIN wlf_ai_task_attempts AS attempt
          ON attempt.attempt_id = audit.attempt_id
          AND attempt.task_id = audit.task_id
          AND attempt.fencing_token = audit.fencing_token
        WHERE audit.task_id = OLD.task_id
          AND audit.event = 'EXECUTION.OWNER_REQUEUE_APPROVED'
          AND audit.actor = 'owner'
          AND audit.decision = 'REQUEUE_APPROVED'
          AND audit.reason_code = 'owner_requeue_approved'
          AND audit.effect_count = 0
          AND audit.next_fencing_token = (
            SELECT COALESCE(MAX(current_attempt.fencing_token), 0) + 1
            FROM wlf_ai_task_attempts AS current_attempt
            WHERE current_attempt.task_id = OLD.task_id
          )
          AND attempt.state = 'ABANDONED'
          AND attempt.recovery_classification = 'recoverable_no_effects'
          AND NOT EXISTS (
            SELECT 1 FROM wlf_ai_effect_ledger AS effect
            WHERE effect.task_id = OLD.task_id
          )
      )
    )
  ) THEN RAISE(ABORT, 'wlf_ai_task_state_transition_not_authorized') END;
END;

-- The WLF-AUDIT/1.2 event is the sole command that changes BLOCKED back to READY.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v12_apply_owner_requeue
AFTER INSERT ON wlf_ai_audit_events_v12
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_tasks
  SET state = 'READY', recovery_status = 'NONE'
  WHERE task_id = NEW.task_id;
END;
