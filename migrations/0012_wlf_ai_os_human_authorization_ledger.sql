-- WLF AI OS durable human authorization grants (ADR 0029).
-- This is a separate append-only chain; it never changes WLF-AUDIT or task/effect state.
CREATE TABLE IF NOT EXISTS wlf_ai_authorization_chain_head (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  head_hash TEXT CHECK (
    head_hash IS NULL OR (
      length(head_hash) = 64 AND head_hash NOT GLOB '*[^0-9a-f]*'
    )
  ),
  version INTEGER NOT NULL CHECK (version >= 0)
);
INSERT OR IGNORE INTO wlf_ai_authorization_chain_head (singleton, head_hash, version)
VALUES (1, NULL, 0);

CREATE TABLE IF NOT EXISTS wlf_ai_authorization_events_v1 (
  sequence_no INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUTH/1.0'),
  grant_id TEXT NOT NULL CHECK (
    length(grant_id) BETWEEN 16 AND 128
    AND substr(grant_id, 1, 1) GLOB '[A-Za-z0-9]'
    AND grant_id NOT GLOB '*[^A-Za-z0-9._:-]*'
  ),
  event TEXT NOT NULL CHECK (event IN (
    'AUTHORIZATION.GRANT_ISSUED',
    'AUTHORIZATION.GRANT_CONSUMED',
    'AUTHORIZATION.GRANT_REVOKED'
  )),
  operation TEXT NOT NULL CHECK (operation = 'RECOVERY_REQUEUE'),
  decision TEXT NOT NULL CHECK (decision = 'APPROVE'),
  effect_decision TEXT NOT NULL CHECK (effect_decision = 'NOT_APPLIED'),
  nonce_hash TEXT NOT NULL CHECK (
    length(nonce_hash) = 64 AND nonce_hash NOT GLOB '*[^0-9a-f]*'
  ),
  subject_hash TEXT NOT NULL CHECK (
    length(subject_hash) = 64 AND subject_hash NOT GLOB '*[^0-9a-f]*'
  ),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK (fencing_token >= 1),
  effect_key_hash TEXT NOT NULL CHECK (
    length(effect_key_hash) = 64 AND effect_key_hash NOT GLOB '*[^0-9a-f]*'
  ),
  authorization_evidence_hash TEXT NOT NULL CHECK (
    length(authorization_evidence_hash) = 64
      AND authorization_evidence_hash NOT GLOB '*[^0-9a-f]*'
  ),
  owner_event_id TEXT NOT NULL REFERENCES wlf_ai_audit_events_v13(event_id),
  owner_record_hash TEXT NOT NULL CHECK (
    length(owner_record_hash) = 64 AND owner_record_hash NOT GLOB '*[^0-9a-f]*'
  ),
  review_event_id TEXT NOT NULL REFERENCES wlf_ai_audit_events_v14(event_id),
  review_record_hash TEXT NOT NULL CHECK (
    length(review_record_hash) = 64 AND review_record_hash NOT GLOB '*[^0-9a-f]*'
  ),
  owner_principal_hash TEXT NOT NULL CHECK (
    length(owner_principal_hash) = 64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  reviewer_principal_hash TEXT NOT NULL CHECK (
    length(reviewer_principal_hash) = 64 AND reviewer_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  actor_principal_hash TEXT NOT NULL CHECK (
    length(actor_principal_hash) = 64 AND actor_principal_hash NOT GLOB '*[^0-9a-f]*'
  ),
  issued_at_ms INTEGER NOT NULL CHECK (issued_at_ms >= 0),
  expires_at_ms INTEGER NOT NULL CHECK (
    expires_at_ms > issued_at_ms AND expires_at_ms - issued_at_ms <= 900000
  ),
  occurred_at_ms INTEGER NOT NULL CHECK (occurred_at_ms >= issued_at_ms),
  previous_hash TEXT CHECK (
    previous_hash IS NULL OR (
      length(previous_hash) = 64 AND previous_hash NOT GLOB '*[^0-9a-f]*'
    )
  ),
  record_hash TEXT NOT NULL UNIQUE CHECK (
    length(record_hash) = 64 AND record_hash NOT GLOB '*[^0-9a-f]*'
  ),
  CHECK (owner_principal_hash <> reviewer_principal_hash),
  CHECK (actor_principal_hash = owner_principal_hash),
  CHECK (
    (event = 'AUTHORIZATION.GRANT_ISSUED' AND occurred_at_ms = issued_at_ms)
    OR event <> 'AUTHORIZATION.GRANT_ISSUED'
  ),
  UNIQUE (grant_id, event)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_auth_issued_nonce
  ON wlf_ai_authorization_events_v1 (nonce_hash)
  WHERE event = 'AUTHORIZATION.GRANT_ISSUED';
CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_auth_issued_review
  ON wlf_ai_authorization_events_v1 (review_event_id)
  WHERE event = 'AUTHORIZATION.GRANT_ISSUED';
CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_auth_terminal_grant
  ON wlf_ai_authorization_events_v1 (grant_id)
  WHERE event IN (
    'AUTHORIZATION.GRANT_CONSUMED',
    'AUTHORIZATION.GRANT_REVOKED'
  );
CREATE INDEX IF NOT EXISTS idx_wlf_auth_grant_sequence
  ON wlf_ai_authorization_events_v1 (grant_id, sequence_no);

CREATE TRIGGER IF NOT EXISTS wlf_ai_authorization_guard_head
BEFORE INSERT ON wlf_ai_authorization_events_v1
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_authorization_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_authorization_chain_head_conflict');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_authorization_advance_head
AFTER INSERT ON wlf_ai_authorization_events_v1
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_authorization_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_authorization_no_update
BEFORE UPDATE ON wlf_ai_authorization_events_v1
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_authorization_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_authorization_no_delete
BEFORE DELETE ON wlf_ai_authorization_events_v1
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_authorization_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_authorization_event_guard
BEFORE INSERT ON wlf_ai_authorization_events_v1
FOR EACH ROW
WHEN
  NEW.occurred_at_ms < COALESCE((
    SELECT MAX(prior.occurred_at_ms) FROM wlf_ai_authorization_events_v1 AS prior
  ), 0)
  OR (
    NEW.event = 'AUTHORIZATION.GRANT_ISSUED'
    AND (
      EXISTS (
        SELECT 1 FROM wlf_ai_authorization_events_v1 AS prior
        WHERE prior.event = 'AUTHORIZATION.GRANT_ISSUED'
          AND (
            prior.grant_id = NEW.grant_id
            OR prior.nonce_hash = NEW.nonce_hash
            OR prior.review_event_id = NEW.review_event_id
          )
      )
      OR EXISTS (
        SELECT 1
        FROM wlf_ai_authorization_events_v1 AS pending
        WHERE pending.event = 'AUTHORIZATION.GRANT_ISSUED'
          AND pending.subject_hash = NEW.subject_hash
          AND NOT EXISTS (
            SELECT 1 FROM wlf_ai_authorization_events_v1 AS terminal
            WHERE terminal.grant_id = pending.grant_id
              AND terminal.event IN (
                'AUTHORIZATION.GRANT_CONSUMED',
                'AUTHORIZATION.GRANT_REVOKED'
              )
          )
      )
      OR NOT EXISTS (
        SELECT 1
        FROM wlf_ai_audit_events_v13 AS owner_event
        JOIN wlf_ai_audit_events_v14 AS review_event
          ON review_event.target_event_id = owner_event.event_id
          AND review_event.target_record_hash = owner_event.record_hash
        JOIN wlf_ai_tasks AS task
          ON task.task_id = owner_event.task_id
          AND task.task_id = NEW.task_id
        JOIN wlf_ai_task_attempts AS attempt
          ON attempt.task_id = task.task_id
          AND attempt.attempt_id = owner_event.attempt_id
          AND attempt.fencing_token = owner_event.fencing_token
          AND attempt.attempt_id = NEW.attempt_id
          AND attempt.fencing_token = NEW.fencing_token
          AND owner_event.task_id = NEW.task_id
          AND owner_event.attempt_id = NEW.attempt_id
          AND owner_event.fencing_token = NEW.fencing_token
        JOIN wlf_ai_effect_ledger AS effect
          ON effect.task_id = task.task_id
          AND effect.attempt_id = attempt.attempt_id
          AND effect.fencing_token = attempt.fencing_token
          AND effect.effect_key = owner_event.effect_key
        WHERE owner_event.event_id = NEW.owner_event_id
          AND owner_event.record_hash = NEW.owner_record_hash
          AND owner_event.protocol = 'WLF-AUDIT/1.3'
          AND owner_event.event = 'EFFECT.OWNER_RECONCILED'
          AND owner_event.decision = NEW.effect_decision
          AND review_event.event_id = NEW.review_event_id
          AND review_event.record_hash = NEW.review_record_hash
          AND review_event.protocol = 'WLF-AUDIT/1.4'
          AND review_event.event = 'EFFECT.INDEPENDENTLY_REVIEWED'
          AND review_event.decision = 'CONFIRMED'
          AND review_event.evidence_hash = NEW.authorization_evidence_hash
          AND review_event.owner_principal_hash = owner_event.owner_principal_hash
          AND review_event.reviewer_principal_hash = NEW.reviewer_principal_hash
          AND owner_event.owner_principal_hash = NEW.owner_principal_hash
          AND NEW.owner_principal_hash <> NEW.reviewer_principal_hash
          AND task.state = 'BLOCKED'
          AND task.recovery_status = 'REVIEW_REQUIRED'
          AND attempt.state = 'REVIEW_REQUIRED'
          AND attempt.recovery_classification IN (
            'review_effects_present', 'review_ambiguous'
          )
          AND effect.state IN ('RESERVED', 'UNKNOWN')
          AND owner_event.record_hash = (
            SELECT latest.record_hash
            FROM wlf_ai_audit_events_v13 AS latest
            WHERE latest.task_id = owner_event.task_id
              AND latest.attempt_id = owner_event.attempt_id
              AND latest.fencing_token = owner_event.fencing_token
              AND latest.effect_key = owner_event.effect_key
            ORDER BY latest.reconciliation_no DESC
            LIMIT 1
          )
      )
    )
  )
  OR
  (
    NEW.event IN (
      'AUTHORIZATION.GRANT_CONSUMED',
      'AUTHORIZATION.GRANT_REVOKED'
    )
    AND (
      NOT EXISTS (
        SELECT 1
        FROM wlf_ai_authorization_events_v1 AS issued
        WHERE issued.grant_id = NEW.grant_id
          AND issued.event = 'AUTHORIZATION.GRANT_ISSUED'
          AND issued.operation = NEW.operation
          AND issued.decision = NEW.decision
          AND issued.effect_decision = NEW.effect_decision
          AND issued.nonce_hash = NEW.nonce_hash
          AND issued.subject_hash = NEW.subject_hash
          AND issued.task_id = NEW.task_id
          AND issued.attempt_id = NEW.attempt_id
          AND issued.fencing_token = NEW.fencing_token
          AND issued.effect_key_hash = NEW.effect_key_hash
          AND issued.authorization_evidence_hash = NEW.authorization_evidence_hash
          AND issued.owner_event_id = NEW.owner_event_id
          AND issued.owner_record_hash = NEW.owner_record_hash
          AND issued.review_event_id = NEW.review_event_id
          AND issued.review_record_hash = NEW.review_record_hash
          AND issued.owner_principal_hash = NEW.owner_principal_hash
          AND issued.reviewer_principal_hash = NEW.reviewer_principal_hash
          AND issued.actor_principal_hash = NEW.actor_principal_hash
          AND issued.issued_at_ms = NEW.issued_at_ms
          AND issued.expires_at_ms = NEW.expires_at_ms
      )
      OR EXISTS (
        SELECT 1 FROM wlf_ai_authorization_events_v1 AS terminal
        WHERE terminal.grant_id = NEW.grant_id
          AND terminal.event IN (
            'AUTHORIZATION.GRANT_CONSUMED',
            'AUTHORIZATION.GRANT_REVOKED'
          )
      )
      OR (
        NEW.event = 'AUTHORIZATION.GRANT_CONSUMED'
        AND NEW.occurred_at_ms >= NEW.expires_at_ms
      )
    )
  )
BEGIN
  SELECT RAISE(ABORT, 'wlf_authorization_transition_not_authorized');
END;
