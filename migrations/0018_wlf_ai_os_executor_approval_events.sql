-- Append-only evidence that an owner-bound executor approval capability was issued.
-- The raw nonce and Access JWT are never stored.
CREATE TABLE IF NOT EXISTS wlf_ai_executor_approval_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  nonce_hash TEXT NOT NULL UNIQUE REFERENCES wlf_ai_executor_approval_nonces(nonce_hash),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  owner_principal_hash TEXT NOT NULL CHECK(length(owner_principal_hash)=64 AND owner_principal_hash NOT GLOB '*[^0-9a-f]*'),
  agent_id TEXT NOT NULL CHECK(length(agent_id) BETWEEN 1 AND 64),
  action TEXT NOT NULL CHECK(length(action) BETWEEN 1 AND 96),
  resource TEXT NOT NULL CHECK(length(resource) BETWEEN 1 AND 128),
  environment TEXT NOT NULL CHECK(environment='preview'),
  payload_hash TEXT NOT NULL CHECK(length(payload_hash)=64 AND payload_hash NOT GLOB '*[^0-9a-f]*'),
  event TEXT NOT NULL CHECK(event='OWNER.APPROVAL_NONCE_ISSUED'),
  actor TEXT NOT NULL CHECK(actor='owner'),
  occurred_at_ms INTEGER NOT NULL CHECK(occurred_at_ms >= 0),
  expires_at_ms INTEGER NOT NULL CHECK(expires_at_ms > occurred_at_ms AND expires_at_ms - occurred_at_ms <= 900000)
);
CREATE TRIGGER IF NOT EXISTS wlf_executor_approval_events_no_update
BEFORE UPDATE ON wlf_ai_executor_approval_events
BEGIN SELECT RAISE(ABORT, 'wlf_executor_approval_event_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_executor_approval_events_no_delete
BEFORE DELETE ON wlf_ai_executor_approval_events
BEGIN SELECT RAISE(ABORT, 'wlf_executor_approval_event_immutable'); END;
CREATE INDEX IF NOT EXISTS idx_wlf_executor_approval_events_task
  ON wlf_ai_executor_approval_events(task_id, occurred_at_ms);
