-- ADR 0031: durable, single-use owner authorization receipts.
-- Expand the append-only audit vocabulary without resetting its hash chain.
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_guard_head;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_advance_head;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_events_no_update;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_events_no_delete;
ALTER TABLE wlf_ai_evidence_registry_events RENAME TO wlf_ai_evidence_registry_events_v1;
CREATE TABLE wlf_ai_evidence_registry_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'PROVIDER_REGISTERED', 'KEY_PINNED', 'KEY_ROTATED', 'KEY_REVOKED',
    'PROVIDER_REVOKED', 'EVIDENCE_ACCEPTED', 'EVIDENCE_REJECTED',
    'OWNER_AUTHORIZATION_RECEIPT_ISSUED', 'OWNER_AUTHORIZATION_RECEIPT_CONSUMED'
  )),
  provider_id TEXT, key_id TEXT, key_version INTEGER, evidence_id TEXT,
  occurred_at TEXT NOT NULL, reason_code TEXT NOT NULL,
  detail_hash TEXT NOT NULL CHECK (length(detail_hash) = 64),
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64)
);
INSERT INTO wlf_ai_evidence_registry_events
(event_id,event_type,provider_id,key_id,key_version,evidence_id,occurred_at,reason_code,detail_hash,previous_hash,record_hash)
SELECT event_id,event_type,provider_id,key_id,key_version,evidence_id,occurred_at,reason_code,detail_hash,previous_hash,record_hash
FROM wlf_ai_evidence_registry_events_v1 ORDER BY rowid;
DROP TABLE wlf_ai_evidence_registry_events_v1;
CREATE TRIGGER wlf_ai_evidence_registry_guard_head BEFORE INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW WHEN NEW.previous_hash IS NOT (SELECT head_hash FROM wlf_ai_evidence_registry_head WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_head_conflict'); END;
CREATE TRIGGER wlf_ai_evidence_registry_advance_head AFTER INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN UPDATE wlf_ai_evidence_registry_head SET head_hash=NEW.record_hash,version=version+1 WHERE singleton=1; END;
CREATE TRIGGER wlf_ai_evidence_registry_events_no_update BEFORE UPDATE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_events_are_immutable'); END;
CREATE TRIGGER wlf_ai_evidence_registry_events_no_delete BEFORE DELETE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_events_are_immutable'); END;

CREATE TABLE IF NOT EXISTS wlf_ai_owner_authorization_receipts (
  receipt_id TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL CHECK (length(action) BETWEEN 3 AND 80),
  provider_id TEXT NOT NULL,
  key_fingerprint TEXT NOT NULL CHECK (length(key_fingerprint)=64 AND key_fingerprint NOT GLOB '*[^0-9a-f]*'),
  scope_hash TEXT NOT NULL CHECK (length(scope_hash)=64 AND scope_hash NOT GLOB '*[^0-9a-f]*'),
  nonce_hash TEXT NOT NULL UNIQUE CHECK (length(nonce_hash)=64 AND nonce_hash NOT GLOB '*[^0-9a-f]*'),
  registered_by_hash TEXT NOT NULL CHECK (length(registered_by_hash)=64 AND registered_by_hash NOT GLOB '*[^0-9a-f]*'),
  approved_by_hash TEXT NOT NULL CHECK (length(approved_by_hash)=64 AND approved_by_hash NOT GLOB '*[^0-9a-f]*'),
  issued_at TEXT NOT NULL, expires_at TEXT NOT NULL,
  CHECK (registered_by_hash <> approved_by_hash), CHECK (expires_at > issued_at)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_owner_receipts_scope
ON wlf_ai_owner_authorization_receipts(provider_id,action,scope_hash,expires_at);
CREATE TABLE IF NOT EXISTS wlf_ai_owner_authorization_consumptions (
  receipt_id TEXT PRIMARY KEY NOT NULL REFERENCES wlf_ai_owner_authorization_receipts(receipt_id),
  consumed_at TEXT NOT NULL, action TEXT NOT NULL, provider_id TEXT NOT NULL,
  key_fingerprint TEXT NOT NULL, scope_hash TEXT NOT NULL,
  fencing_token INTEGER CHECK (fencing_token IS NULL OR fencing_token >= 1)
);
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_receipts_no_update BEFORE UPDATE ON wlf_ai_owner_authorization_receipts
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_receipts_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_receipts_no_delete BEFORE DELETE ON wlf_ai_owner_authorization_receipts
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_receipts_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_consumptions_no_update BEFORE UPDATE ON wlf_ai_owner_authorization_consumptions
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_consumptions_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_consumptions_no_delete BEFORE DELETE ON wlf_ai_owner_authorization_consumptions
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_consumptions_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_consumption_scope_guard
BEFORE INSERT ON wlf_ai_owner_authorization_consumptions FOR EACH ROW
WHEN NOT EXISTS (
 SELECT 1 FROM wlf_ai_owner_authorization_receipts r
 WHERE r.receipt_id=NEW.receipt_id AND r.action=NEW.action AND r.provider_id=NEW.provider_id
 AND r.key_fingerprint=NEW.key_fingerprint AND r.scope_hash=NEW.scope_hash
 AND NEW.consumed_at>=r.issued_at AND NEW.consumed_at<r.expires_at
)
BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_receipt_scope_or_expiry_mismatch'); END;
