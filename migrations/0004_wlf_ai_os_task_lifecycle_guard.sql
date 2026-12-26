-- Enforce the WLF task lifecycle at the database boundary.
-- State transitions require their corresponding immutable, hash-linked audit event.
-- This prepares controlled execution; it does not add an executor or remote deployment.

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_event_actor_guard
BEFORE INSERT ON wlf_ai_audit_events
FOR EACH ROW
WHEN NOT (
  (NEW.event IN ('TASK.PLANNED', 'TASK.DUPLICATE', 'APPROVAL.REQUESTED')
    AND NEW.actor = 'central')
  OR (NEW.event = 'TASK.BLOCKED' AND NEW.actor IN ('central', 'audit'))
  OR (NEW.event IN ('APPROVAL.GRANTED', 'APPROVAL.REJECTED')
    AND NEW.actor = 'owner')
  OR (NEW.event IN ('EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED')
    AND NEW.actor = 'system')
  OR (NEW.event = 'AUDIT.ALERT' AND NEW.actor IN ('audit', 'system'))
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_event_actor_not_authorized');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_event_lifecycle_guard
BEFORE INSERT ON wlf_ai_audit_events
FOR EACH ROW
WHEN
  (NEW.event = 'TASK.PLANNED' AND NOT EXISTS (
    SELECT 1 FROM wlf_ai_tasks
    WHERE task_id = NEW.task_id
      AND state = 'READY'
      AND requires_approval = 0
      AND approval_status = 'not_required'
      AND expires_at > NEW.occurred_at
  ))
  OR (NEW.event = 'APPROVAL.REQUESTED' AND NOT EXISTS (
    SELECT 1 FROM wlf_ai_tasks
    WHERE task_id = NEW.task_id
      AND state = 'WAITING_APPROVAL'
      AND requires_approval = 1
      AND approval_status = 'pending'
      AND expires_at > NEW.occurred_at
  ))
  OR (NEW.event = 'APPROVAL.GRANTED' AND NOT EXISTS (
    SELECT 1
    FROM wlf_ai_tasks AS task
    JOIN wlf_ai_approvals AS approval ON approval.task_id = task.task_id
    WHERE task.task_id = NEW.task_id
      AND task.state = 'WAITING_APPROVAL'
      AND task.requires_approval = 1
      AND task.approval_status = 'pending'
      AND task.expires_at > NEW.occurred_at
      AND approval.decision = 'APPROVED'
      AND approval.actor = 'owner'
      AND approval.reason_code = 'approval_granted'
      AND approval.occurred_at = NEW.occurred_at
      AND NEW.decision = 'APPROVED'
      AND NEW.reason_code = 'approval_granted'
  ))
  OR (NEW.event = 'APPROVAL.REJECTED' AND NOT EXISTS (
    SELECT 1
    FROM wlf_ai_tasks AS task
    JOIN wlf_ai_approvals AS approval ON approval.task_id = task.task_id
    WHERE task.task_id = NEW.task_id
      AND task.state = 'WAITING_APPROVAL'
      AND task.requires_approval = 1
      AND task.approval_status = 'pending'
      AND task.expires_at > NEW.occurred_at
      AND approval.decision = 'REJECTED'
      AND approval.actor = 'owner'
      AND approval.reason_code = 'approval_rejected'
      AND approval.occurred_at = NEW.occurred_at
      AND NEW.decision = 'REJECTED'
      AND NEW.reason_code = 'approval_rejected'
  ))
  OR (NEW.event = 'EXECUTION.STARTED' AND NOT EXISTS (
    SELECT 1
    FROM wlf_ai_tasks AS task
    WHERE task.task_id = NEW.task_id
      AND task.state = 'READY'
      AND task.expires_at > NEW.occurred_at
      AND (
        (
          task.requires_approval = 0
          AND task.approval_status = 'not_required'
          AND task.risk IN ('R0', 'R1')
        )
        OR (
          task.requires_approval = 1
          AND task.approval_status = 'approved'
          AND EXISTS (
            SELECT 1 FROM wlf_ai_approvals AS approval
            WHERE approval.task_id = task.task_id
              AND approval.decision = 'APPROVED'
              AND approval.actor = 'owner'
          )
        )
      )
      AND NOT EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = NEW.task_id AND event = 'EXECUTION.STARTED'
      )
      AND NEW.decision = 'STARTED'
      AND NEW.reason_code = 'execution_started'
  ))
  OR (NEW.event IN ('EXECUTION.SUCCEEDED', 'EXECUTION.FAILED') AND NOT EXISTS (
    SELECT 1
    FROM wlf_ai_tasks AS task
    WHERE task.task_id = NEW.task_id
      AND task.state = 'RUNNING'
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = NEW.task_id AND event = 'EXECUTION.STARTED'
      )
      AND NOT EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = NEW.task_id
          AND event IN ('EXECUTION.SUCCEEDED', 'EXECUTION.FAILED')
      )
      AND (
        (NEW.event = 'EXECUTION.SUCCEEDED' AND NEW.decision = 'SUCCEEDED'
          AND NEW.reason_code = 'execution_succeeded')
        OR
        (NEW.event = 'EXECUTION.FAILED' AND NEW.decision = 'FAILED'
          AND NEW.reason_code = 'execution_failed')
      )
  ))
  -- Persisted AUDIT.ALERT is deferred: the current task table has no
  -- REVIEW_REQUIRED state, so accepting it would make the D1 projection diverge.
  OR NEW.event = 'AUDIT.ALERT'
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_event_lifecycle_precondition_failed');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_task_state_transition_guard
BEFORE UPDATE OF state, approval_status ON wlf_ai_tasks
FOR EACH ROW
WHEN NEW.state IS NOT OLD.state OR NEW.approval_status IS NOT OLD.approval_status
BEGIN
  SELECT CASE WHEN NOT (
    (
      OLD.state = 'WAITING_APPROVAL'
      AND OLD.approval_status = 'pending'
      AND NEW.state = 'READY'
      AND NEW.approval_status = 'approved'
      AND EXISTS (
        SELECT 1 FROM wlf_ai_approvals
        WHERE task_id = OLD.task_id
          AND decision = 'APPROVED'
          AND actor = 'owner'
      )
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id
          AND event = 'APPROVAL.GRANTED'
          AND actor = 'owner'
          AND decision = 'APPROVED'
      )
    )
    OR (
      OLD.state = 'WAITING_APPROVAL'
      AND OLD.approval_status = 'pending'
      AND NEW.state = 'BLOCKED'
      AND NEW.approval_status = 'rejected'
      AND EXISTS (
        SELECT 1 FROM wlf_ai_approvals
        WHERE task_id = OLD.task_id
          AND decision = 'REJECTED'
          AND actor = 'owner'
      )
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id
          AND event = 'APPROVAL.REJECTED'
          AND actor = 'owner'
          AND decision = 'REJECTED'
      )
    )
    OR (
      OLD.state = 'READY'
      AND NEW.state = 'RUNNING'
      AND NEW.approval_status = OLD.approval_status
      AND (
        (
          OLD.requires_approval = 0
          AND OLD.approval_status = 'not_required'
          AND OLD.risk IN ('R0', 'R1')
        )
        OR (
          OLD.requires_approval = 1
          AND OLD.approval_status = 'approved'
          AND EXISTS (
            SELECT 1 FROM wlf_ai_approvals
            WHERE task_id = OLD.task_id
              AND decision = 'APPROVED'
              AND actor = 'owner'
          )
        )
      )
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id
          AND event = 'EXECUTION.STARTED'
          AND actor = 'system'
          AND decision = 'STARTED'
      )
    )
    OR (
      OLD.state = 'RUNNING'
      AND NEW.state = 'SUCCEEDED'
      AND NEW.approval_status = OLD.approval_status
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id
          AND event = 'EXECUTION.SUCCEEDED'
          AND actor = 'system'
          AND decision = 'SUCCEEDED'
      )
    )
    OR (
      OLD.state = 'RUNNING'
      AND NEW.state = 'FAILED'
      AND NEW.approval_status = OLD.approval_status
      AND EXISTS (
        SELECT 1 FROM wlf_ai_audit_events
        WHERE task_id = OLD.task_id
          AND event = 'EXECUTION.FAILED'
          AND actor = 'system'
          AND decision = 'FAILED'
      )
    )
  ) THEN RAISE(ABORT, 'wlf_ai_task_state_transition_not_authorized') END;
END;


-- The accepted audit event is also the atomic command for its state projection.
-- If the transition guard rejects the update, SQLite rolls back the event insert.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_apply_task_lifecycle
AFTER INSERT ON wlf_ai_audit_events
FOR EACH ROW
WHEN NEW.event IN (
  'APPROVAL.GRANTED', 'APPROVAL.REJECTED',
  'EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED'
)
BEGIN
  UPDATE wlf_ai_tasks
  SET
    state = CASE NEW.event
      WHEN 'APPROVAL.GRANTED' THEN 'READY'
      WHEN 'APPROVAL.REJECTED' THEN 'BLOCKED'
      WHEN 'EXECUTION.STARTED' THEN 'RUNNING'
      WHEN 'EXECUTION.SUCCEEDED' THEN 'SUCCEEDED'
      WHEN 'EXECUTION.FAILED' THEN 'FAILED'
    END,
    approval_status = CASE NEW.event
      WHEN 'APPROVAL.GRANTED' THEN 'approved'
      WHEN 'APPROVAL.REJECTED' THEN 'rejected'
      ELSE approval_status
    END
  WHERE task_id = NEW.task_id;
END;
