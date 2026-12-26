-- Local provider trust registry and durable evidence replay ledger (ADR 0026).
-- Public keys only. No provider connection, secret, credential or remote migration.
CREATE TABLE IF NOT EXISTS wlf_ai_evidence_providers (
  provider_id TEXT PRIMARY KEY NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wlf_ai_evidence_provider_keys (
  provider_id TEXT NOT NULL REFERENCES wlf_ai_evidence_providers(provider_id),
  key_id TEXT NOT NULL,
  key_version INTEGER NOT NULL CHECK (key_version >= 1),
  algorithm TEXT NOT NULL CHECK (algorithm = 'Ed25519'),
  public_key_pem TEXT NOT NULL CHECK (
    public_key_pem LIKE '-----BEGIN PUBLIC KEY-----%'
    AND public_key_pem NOT LIKE '%PRIVATE KEY%'
  ),
  public_key_hash TEXT NOT NULL CHECK (length(public_key_hash) = 64),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED')),
  valid_from TEXT NOT NULL,
  valid_until TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revoked_at TEXT,
  PRIMARY KEY (provider_id, key_id, key_version),
  CHECK (valid_until > valid_from),
  CHECK ((status = 'ACTIVE' AND revoked_at IS NULL) OR (status = 'REVOKED' AND revoked_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_wlf_ai_evidence_one_active_key
  ON wlf_ai_evidence_provider_keys(provider_id, key_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_wlf_ai_evidence_keys_provider
  ON wlf_ai_evidence_provider_keys(provider_id, status, valid_until);
CREATE TABLE IF NOT EXISTS wlf_ai_evidence_replay_ledger (
  provider_id TEXT NOT NULL,
  evidence_id TEXT NOT NULL,
  key_id TEXT,
  key_version INTEGER,
  evidence_hash TEXT,
  task_id TEXT,
  attempt_id TEXT,
  fencing_token INTEGER,
  decision TEXT,
  status TEXT NOT NULL CHECK (status IN ('ACCEPTED', 'REJECTED')),
  reason_code TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  PRIMARY KEY (provider_id, evidence_id)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_evidence_replay_task
  ON wlf_ai_evidence_replay_ledger(task_id, attempt_id, fencing_token);
CREATE TABLE IF NOT EXISTS wlf_ai_evidence_registry_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'PROVIDER_REGISTERED', 'KEY_PINNED', 'KEY_ROTATED', 'KEY_REVOKED',
    'PROVIDER_REVOKED', 'EVIDENCE_ACCEPTED', 'EVIDENCE_REJECTED'
  )),
  provider_id TEXT,
  key_id TEXT,
  key_version INTEGER,
  evidence_id TEXT,
  occurred_at TEXT NOT NULL,
  reason_code TEXT NOT NULL,
  detail_hash TEXT NOT NULL CHECK (length(detail_hash) = 64),
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64)
);
CREATE TABLE IF NOT EXISTS wlf_ai_evidence_registry_head (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  head_hash TEXT,
  version INTEGER NOT NULL CHECK (version >= 0)
);
INSERT OR IGNORE INTO wlf_ai_evidence_registry_head(singleton, head_hash, version)
VALUES (1, NULL, 0);
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_registry_guard_head
BEFORE INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_evidence_registry_head WHERE singleton = 1
)
BEGIN SELECT RAISE(ABORT, 'wlf_evidence_registry_head_conflict'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_registry_advance_head
AFTER INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_evidence_registry_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_registry_events_no_update
BEFORE UPDATE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT, 'wlf_evidence_registry_events_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_registry_events_no_delete
BEFORE DELETE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT, 'wlf_evidence_registry_events_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_replay_no_update
BEFORE UPDATE ON wlf_ai_evidence_replay_ledger
FOR EACH ROW BEGIN SELECT RAISE(ABORT, 'wlf_evidence_replay_ledger_is_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_replay_no_delete
BEFORE DELETE ON wlf_ai_evidence_replay_ledger
FOR EACH ROW BEGIN SELECT RAISE(ABORT, 'wlf_evidence_replay_ledger_is_immutable'); END;
