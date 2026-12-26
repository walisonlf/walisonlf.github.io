-- ADR 0036: durable cross-isolate execution reservations.
-- This migration creates storage primitives only. It does not enable agents or handlers.
CREATE TABLE IF NOT EXISTS wlf_ai_executor_approval_nonces (
  nonce_hash TEXT PRIMARY KEY NOT NULL CHECK(length(nonce_hash)=64 AND nonce_hash NOT GLOB '*[^0-9a-f]*'),
  owner_principal_hash TEXT NOT NULL CHECK(length(owner_principal_hash)=64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'),
  agent_id TEXT NOT NULL CHECK(length(agent_id) BETWEEN 1 AND 64),
  action TEXT NOT NULL CHECK(length(action) BETWEEN 1 AND 96),
  resource TEXT NOT NULL CHECK(length(resource) BETWEEN 1 AND 128),
  environment TEXT NOT NULL CHECK(length(environment) BETWEEN 1 AND 32),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64 AND payload_hash NOT GLOB '*[^0-9a-f]*'),
  issued_at_ms INTEGER NOT NULL CHECK(issued_at_ms >= 0),
  expires_at_ms INTEGER NOT NULL CHECK(expires_at_ms > issued_at_ms AND expires_at_ms - issued_at_ms <= 900000),
  consumed_at_ms INTEGER,
  consumed_by_attempt_id TEXT,
  CHECK((consumed_at_ms IS NULL AND consumed_by_attempt_id IS NULL) OR
        (consumed_at_ms IS NOT NULL AND consumed_by_attempt_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_wlf_executor_nonce_expiry
  ON wlf_ai_executor_approval_nonces(expires_at_ms, consumed_at_ms);
CREATE TRIGGER IF NOT EXISTS wlf_executor_nonce_no_delete
BEFORE DELETE ON wlf_ai_executor_approval_nonces
BEGIN SELECT RAISE(ABORT, 'wlf_executor_nonce_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_executor_nonce_update_guard
BEFORE UPDATE ON wlf_ai_executor_approval_nonces
FOR EACH ROW WHEN NOT (
  OLD.consumed_at_ms IS NULL AND OLD.consumed_by_attempt_id IS NULL
  AND NEW.consumed_at_ms IS NOT NULL AND NEW.consumed_by_attempt_id IS NOT NULL
  AND NEW.nonce_hash = OLD.nonce_hash
  AND NEW.owner_principal_hash = OLD.owner_principal_hash
  AND NEW.agent_id = OLD.agent_id AND NEW.action = OLD.action
  AND NEW.resource = OLD.resource AND NEW.environment = OLD.environment
  AND NEW.payload_hash = OLD.payload_hash
  AND NEW.issued_at_ms = OLD.issued_at_ms AND NEW.expires_at_ms = OLD.expires_at_ms
)
BEGIN SELECT RAISE(ABORT, 'wlf_executor_nonce_update_not_authorized'); END;

CREATE TABLE IF NOT EXISTS wlf_ai_executor_reservations (
  reservation_id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  attempt_id TEXT NOT NULL REFERENCES wlf_ai_task_attempts(attempt_id),
  fencing_token INTEGER NOT NULL CHECK(fencing_token >= 1),
  agent_id TEXT NOT NULL CHECK(length(agent_id) BETWEEN 1 AND 64),
  action TEXT NOT NULL CHECK(length(action) BETWEEN 1 AND 96),
  tool TEXT NOT NULL CHECK(length(tool) BETWEEN 1 AND 128),
  resource TEXT NOT NULL CHECK(length(resource) BETWEEN 1 AND 128),
  operation TEXT NOT NULL CHECK(operation IN ('read','write')),
  risk TEXT NOT NULL CHECK(risk IN ('R0','R1','R2','R3')),
  environment TEXT NOT NULL CHECK(length(environment) BETWEEN 1 AND 32),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64 AND payload_hash NOT GLOB '*[^0-9a-f]*'),
  owner_principal_hash TEXT NOT NULL CHECK(length(owner_principal_hash)=64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'),
  nonce_hash TEXT REFERENCES wlf_ai_executor_approval_nonces(nonce_hash),
  max_calls_per_minute INTEGER NOT NULL CHECK(max_calls_per_minute BETWEEN 1 AND 1000),
  max_calls_per_task INTEGER NOT NULL CHECK(max_calls_per_task BETWEEN 1 AND 100),
  max_concurrency INTEGER NOT NULL CHECK(max_concurrency BETWEEN 1 AND 32),
  created_at_ms INTEGER NOT NULL CHECK(created_at_ms >= 0),
  expires_at_ms INTEGER NOT NULL CHECK(expires_at_ms > created_at_ms AND expires_at_ms - created_at_ms <= 900000),
  state TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(state IN ('ACTIVE','RELEASED')),
  released_at_ms INTEGER,
  UNIQUE(attempt_id),
  CHECK((state='ACTIVE' AND released_at_ms IS NULL) OR (state='RELEASED' AND released_at_ms IS NOT NULL)),
  CHECK((risk IN ('R0','R1') AND nonce_hash IS NULL) OR
        (risk IN ('R2','R3') AND nonce_hash IS NOT NULL))
);

-- Reservation must be fenced by the currently active, unexpired lease attempt.
CREATE TRIGGER IF NOT EXISTS wlf_executor_reservation_attempt_guard
BEFORE INSERT ON wlf_ai_executor_reservations
FOR EACH ROW WHEN NOT EXISTS (
  SELECT 1 FROM wlf_ai_task_attempts a
  WHERE a.attempt_id=NEW.attempt_id
    AND a.task_id=NEW.task_id
    AND a.fencing_token=NEW.fencing_token
    AND a.state='ACTIVE'
    AND CAST(strftime('%s', a.lease_expires_at) AS INTEGER) * 1000 > NEW.created_at_ms
)
BEGIN SELECT RAISE(ABORT, 'wlf_executor_stale_fencing_token'); END;

CREATE INDEX IF NOT EXISTS idx_wlf_executor_reservations_active
  ON wlf_ai_executor_reservations(agent_id, state, expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_wlf_executor_reservations_task
  ON wlf_ai_executor_reservations(task_id, created_at_ms);

CREATE TABLE IF NOT EXISTS wlf_ai_executor_quota_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  reservation_id TEXT NOT NULL UNIQUE REFERENCES wlf_ai_executor_reservations(reservation_id),
  task_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  occurred_at_ms INTEGER NOT NULL CHECK(occurred_at_ms >= 0),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64 AND payload_hash NOT GLOB '*[^0-9a-f]*')
);
CREATE INDEX IF NOT EXISTS idx_wlf_executor_quota_agent_time
  ON wlf_ai_executor_quota_events(agent_id, occurred_at_ms);
CREATE INDEX IF NOT EXISTS idx_wlf_executor_quota_task_time
  ON wlf_ai_executor_quota_events(task_id, occurred_at_ms);

CREATE TRIGGER IF NOT EXISTS wlf_executor_reservation_guard
BEFORE INSERT ON wlf_ai_executor_reservations
FOR EACH ROW
WHEN
  (SELECT COUNT(*) FROM wlf_ai_executor_quota_events q
    WHERE q.agent_id=NEW.agent_id AND q.occurred_at_ms > NEW.created_at_ms - 60000
      AND q.occurred_at_ms <= NEW.created_at_ms) >= NEW.max_calls_per_minute
  OR
  (SELECT COUNT(*) FROM wlf_ai_executor_quota_events q
    WHERE q.task_id=NEW.task_id) >= NEW.max_calls_per_task
  OR
  (SELECT COUNT(*) FROM wlf_ai_executor_reservations r
    WHERE r.agent_id=NEW.agent_id AND r.state='ACTIVE'
      AND r.expires_at_ms > NEW.created_at_ms) >= NEW.max_concurrency
  OR
  (NEW.risk IN ('R2','R3') AND NOT EXISTS (
    SELECT 1 FROM wlf_ai_executor_approval_nonces n
    WHERE n.nonce_hash=NEW.nonce_hash
      AND n.owner_principal_hash=NEW.owner_principal_hash
      AND n.agent_id=NEW.agent_id AND n.action=NEW.action
      AND n.resource=NEW.resource AND n.environment=NEW.environment
      AND n.payload_hash=NEW.payload_hash
      AND n.consumed_at_ms IS NULL
      AND n.issued_at_ms <= NEW.created_at_ms
      AND n.expires_at_ms > NEW.created_at_ms
  ))
  OR
  (NEW.risk IN ('R0','R1') AND NEW.nonce_hash IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'wlf_executor_reservation_denied'); END;

CREATE TRIGGER IF NOT EXISTS wlf_executor_reservation_consume_nonce
AFTER INSERT ON wlf_ai_executor_reservations
FOR EACH ROW WHEN NEW.nonce_hash IS NOT NULL
BEGIN
  UPDATE wlf_ai_executor_approval_nonces
  SET consumed_at_ms=NEW.created_at_ms, consumed_by_attempt_id=NEW.attempt_id
  WHERE nonce_hash=NEW.nonce_hash AND consumed_at_ms IS NULL;
  SELECT CASE WHEN changes() <> 1 THEN RAISE(ABORT, 'wlf_executor_nonce_replay') END;
END;

CREATE TRIGGER IF NOT EXISTS wlf_executor_reservation_quota_event
AFTER INSERT ON wlf_ai_executor_reservations
FOR EACH ROW
BEGIN
  INSERT INTO wlf_ai_executor_quota_events
    (event_id,reservation_id,task_id,agent_id,occurred_at_ms,payload_hash)
  VALUES (lower(hex(randomblob(16))),NEW.reservation_id,NEW.task_id,NEW.agent_id,NEW.created_at_ms,NEW.payload_hash);
END;

CREATE TRIGGER IF NOT EXISTS wlf_executor_reservation_state_guard
BEFORE UPDATE ON wlf_ai_executor_reservations
FOR EACH ROW WHEN NOT (
  OLD.state='ACTIVE' AND NEW.state='RELEASED'
  AND NEW.released_at_ms IS NOT NULL AND NEW.released_at_ms >= OLD.created_at_ms
  AND NEW.reservation_id=OLD.reservation_id AND NEW.task_id=OLD.task_id
  AND NEW.attempt_id=OLD.attempt_id AND NEW.fencing_token=OLD.fencing_token
  AND NEW.agent_id=OLD.agent_id AND NEW.action=OLD.action AND NEW.tool=OLD.tool
  AND NEW.resource=OLD.resource AND NEW.operation=OLD.operation AND NEW.risk=OLD.risk
  AND NEW.environment=OLD.environment AND NEW.payload_hash=OLD.payload_hash
  AND NEW.owner_principal_hash=OLD.owner_principal_hash AND NEW.nonce_hash IS OLD.nonce_hash
  AND NEW.max_calls_per_minute=OLD.max_calls_per_minute
  AND NEW.max_calls_per_task=OLD.max_calls_per_task AND NEW.max_concurrency=OLD.max_concurrency
  AND NEW.created_at_ms=OLD.created_at_ms AND NEW.expires_at_ms=OLD.expires_at_ms
)
BEGIN SELECT RAISE(ABORT, 'wlf_executor_reservation_transition_denied'); END;
CREATE TRIGGER IF NOT EXISTS wlf_executor_quota_events_no_update
BEFORE UPDATE ON wlf_ai_executor_quota_events
BEGIN SELECT RAISE(ABORT, 'wlf_executor_quota_events_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_executor_quota_events_no_delete
BEFORE DELETE ON wlf_ai_executor_quota_events
BEGIN SELECT RAISE(ABORT, 'wlf_executor_quota_events_immutable'); END;
