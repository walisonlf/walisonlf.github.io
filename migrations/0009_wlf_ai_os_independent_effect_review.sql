-- WLF AI OS independent second-person effect review (ADR 0023).
-- A reviewer attests to the latest owner reconciliation; no operational state changes.
CREATE TABLE IF NOT EXISTS wlf_ai_audit_events_v14 (
  event_id TEXT PRIMARY KEY NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUDIT/1.4'),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  event TEXT NOT NULL CHECK (event = 'EFFECT.INDEPENDENTLY_REVIEWED'),
  actor TEXT NOT NULL CHECK (actor = 'reviewer'),
  decision TEXT NOT NULL CHECK (decision IN ('CONFIRMED', 'CHALLENGED')),
  reason_code TEXT NOT NULL CHECK (
    (decision = 'CONFIRMED' AND reason_code = 'effect_review_confirmed')
    OR (decision = 'CHALLENGED' AND reason_code = 'effect_review_challenged')
  ),
  occurred_at TEXT NOT NULL,
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  effect_key TEXT NOT NULL REFERENCES wlf_ai_effect_ledger(effect_key),
  target_event_id TEXT NOT NULL UNIQUE REFERENCES wlf_ai_audit_events_v13(event_id),
  target_record_hash TEXT NOT NULL CHECK (
    length(target_record_hash) = 64 AND target_record_hash NOT GLOB '*[^0-9a-f]*'
  ),
  owner_principal_hash TEXT NOT NULL CHECK (
    length(owner_principal_hash) = 64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  reviewer_principal_hash TEXT NOT NULL CHECK (
    length(reviewer_principal_hash) = 64 AND reviewer_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  evidence_hash TEXT NOT NULL CHECK (
    length(evidence_hash) = 64 AND evidence_hash NOT GLOB '*[^0-9a-f]*'
  ),
  evidence_kind TEXT NOT NULL CHECK (
    evidence_kind IN ('PROVIDER_CONFIRMATION', 'INTERNAL_TRACE', 'MANUAL_REVIEW')
  ),
  CHECK (owner_principal_hash <> reviewer_principal_hash)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v14_task_time
  ON wlf_ai_audit_events_v14 (task_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_v14_effect
  ON wlf_ai_audit_events_v14 (task_id, attempt_id, effect_key, occurred_at);

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v14_guard_head
BEFORE INSERT ON wlf_ai_audit_events_v14
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_chain_head_conflict');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v14_advance_head
AFTER INSERT ON wlf_ai_audit_events_v14
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_audit_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v14_no_update
BEFORE UPDATE ON wlf_ai_audit_events_v14
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v14_no_delete
BEFORE DELETE ON wlf_ai_audit_events_v14
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_v14_event_guard
BEFORE INSERT ON wlf_ai_audit_events_v14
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
  JOIN wlf_ai_audit_events_v13 AS owner_event
    ON owner_event.event_id = NEW.target_event_id
    AND owner_event.task_id = task.task_id
    AND owner_event.attempt_id = attempt.attempt_id
    AND owner_event.fencing_token = attempt.fencing_token
    AND owner_event.effect_key = effect.effect_key
  WHERE task.task_id = NEW.task_id
    AND task.state = 'BLOCKED'
    AND task.recovery_status = 'REVIEW_REQUIRED'
    AND attempt.state = 'REVIEW_REQUIRED'
    AND attempt.recovery_classification IN ('review_effects_present', 'review_ambiguous')
    AND effect.state IN ('RESERVED', 'COMMITTED', 'UNKNOWN')
    AND owner_event.protocol = 'WLF-AUDIT/1.3'
    AND owner_event.event = 'EFFECT.OWNER_RECONCILED'
    AND owner_event.record_hash = NEW.target_record_hash
    AND owner_event.owner_principal_hash = NEW.owner_principal_hash
    AND owner_event.record_hash = (
      SELECT latest.record_hash
      FROM wlf_ai_audit_events_v13 AS latest
      WHERE latest.task_id = NEW.task_id
        AND latest.attempt_id = NEW.attempt_id
        AND latest.fencing_token = NEW.fencing_token
        AND latest.effect_key = NEW.effect_key
      ORDER BY latest.reconciliation_no DESC
      LIMIT 1
    )
    AND NEW.owner_principal_hash <> NEW.reviewer_principal_hash
    AND NEW.occurred_at >= owner_event.occurred_at
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_independent_effect_review_precondition_failed');
END;
