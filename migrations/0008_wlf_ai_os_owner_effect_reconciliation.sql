-- WLF AI OS owner effect reconciliation (ADR 0020).
-- Owner attestations only: no effect/task/queue/execution state mutation.
CREATE TABLE IF NOT EXISTS wlf_ai_audit_events_v13 (
  event_id TEXT PRIMARY KEY NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUDIT/1.3'),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  event TEXT NOT NULL CHECK (event = 'EFFECT.OWNER_RECONCILED'),
  actor TEXT NOT NULL CHECK (actor = 'owner'),
  decision TEXT NOT NULL CHECK (decision IN ('APPLIED', 'NOT_APPLIED', 'UNRESOLVED')),
  reason_code TEXT NOT NULL CHECK (reason_code IN (
    'owner_effect_applied', 'owner_effect_not_applied', 'owner_effect_unresolved'
  )),
  occurred_at TEXT NOT NULL,
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  effect_key TEXT NOT NULL REFERENCES wlf_ai_effect_ledger(effect_key),
  owner_principal_hash TEXT NOT NULL CHECK (
    length(owner_principal_hash) = 64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  evidence_hash TEXT NOT NULL CHECK (
    length(evidence_hash) = 64 AND evidence_hash NOT GLOB '*[^0-9a-f]*'
  ),
  evidence_kind TEXT NOT NULL CHECK (evidence_kind IN (
    'PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW'
  )),
  reconciliation_no INTEGER NOT NULL CHECK (reconciliation_no >= 1),
  CHECK (
    (decision = 'APPLIED' AND reason_code = 'owner_effect_applied')
    OR (decision = 'NOT_APPLIED' AND reason_code = 'owner_effect_not_applied')
    OR (decision = 'UNRESOLVED' AND reason_code = 'owner_effect_unresolved')
  ),
  UNIQUE (task_id, attempt_id, effect_key, reconciliation_no)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v13_task_time
  ON wlf_ai_audit_events_v13 (task_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v13_effect
  ON wlf_ai_audit_events_v13 (task_id, attempt_id, effect_key, reconciliation_no);
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v13_guard_head
BEFORE INSERT ON wlf_ai_audit_events_v13
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_chain_head_conflict');
END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v13_advance_head
AFTER INSERT ON wlf_ai_audit_events_v13
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_audit_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v13_no_update
BEFORE UPDATE ON wlf_ai_audit_events_v13
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v13_no_delete
BEFORE DELETE ON wlf_ai_audit_events_v13
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v13_event_guard
BEFORE INSERT ON wlf_ai_audit_events_v13
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1
  FROM wlf_ai_tasks AS task
  JOIN wlf_ai_task_attempts AS attempt
    ON attempt.task_id = task.task_id
    AND attempt.attempt_id = NEW.attempt_id
    AND attempt.fencing_token = NEW.fencing_token
  JOIN wlf_ai_effect_ledger AS effect
    ON effect.task_id = task.task_id
    AND effect.attempt_id = attempt.attempt_id
    AND effect.fencing_token = attempt.fencing_token
    AND effect.effect_key = NEW.effect_key
  WHERE task.task_id = NEW.task_id
    AND task.state = 'BLOCKED'
    AND task.recovery_status = 'REVIEW_REQUIRED'
    AND attempt.state = 'REVIEW_REQUIRED'
    AND attempt.recovery_classification IN ('review_effects_present', 'review_ambiguous')
    AND effect.state IN ('RESERVED', 'COMMITTED', 'UNKNOWN')
    AND NEW.occurred_at >= COALESCE(effect.resolved_at, effect.reserved_at)
    AND NEW.reconciliation_no = (
      SELECT COALESCE(MAX(prior.reconciliation_no), 0) + 1
      FROM wlf_ai_audit_events_v13 AS prior
      WHERE prior.task_id = NEW.task_id
        AND prior.attempt_id = NEW.attempt_id
        AND prior.effect_key = NEW.effect_key
    )
    AND (effect.state <> 'COMMITTED' OR NEW.decision = 'APPLIED')
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_owner_effect_reconciliation_precondition_failed');
END;
