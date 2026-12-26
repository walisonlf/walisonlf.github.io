-- ADR 0029: receipt revocation is append-only and checked in the same transaction as consumption.
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_guard_head;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_advance_head;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_events_no_update;
DROP TRIGGER IF EXISTS wlf_ai_evidence_registry_events_no_delete;
ALTER TABLE wlf_ai_evidence_registry_events RENAME TO wlf_ai_evidence_registry_events_v2;
CREATE TABLE wlf_ai_evidence_registry_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'PROVIDER_REGISTERED','KEY_PINNED','KEY_ROTATED','KEY_REVOKED','PROVIDER_REVOKED',
    'EVIDENCE_ACCEPTED','EVIDENCE_REJECTED','OWNER_AUTHORIZATION_RECEIPT_ISSUED',
    'OWNER_AUTHORIZATION_RECEIPT_CONSUMED','OWNER_AUTHORIZATION_RECEIPT_REVOKED'
  )),
  provider_id TEXT, key_id TEXT, key_version INTEGER, evidence_id TEXT,
  occurred_at TEXT NOT NULL, reason_code TEXT NOT NULL,
  detail_hash TEXT NOT NULL CHECK (length(detail_hash)=64),
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash)=64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash)=64)
);
INSERT INTO wlf_ai_evidence_registry_events
(event_id,event_type,provider_id,key_id,key_version,evidence_id,occurred_at,reason_code,detail_hash,previous_hash,record_hash)
SELECT event_id,event_type,provider_id,key_id,key_version,evidence_id,occurred_at,reason_code,detail_hash,previous_hash,record_hash
FROM wlf_ai_evidence_registry_events_v2 ORDER BY rowid;
DROP TABLE wlf_ai_evidence_registry_events_v2;
CREATE TRIGGER wlf_ai_evidence_registry_guard_head BEFORE INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW WHEN NEW.previous_hash IS NOT (SELECT head_hash FROM wlf_ai_evidence_registry_head WHERE singleton=1)
BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_head_conflict'); END;
CREATE TRIGGER wlf_ai_evidence_registry_advance_head AFTER INSERT ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN UPDATE wlf_ai_evidence_registry_head SET head_hash=NEW.record_hash,version=version+1 WHERE singleton=1; END;
CREATE TRIGGER wlf_ai_evidence_registry_events_no_update BEFORE UPDATE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_events_are_immutable'); END;
CREATE TRIGGER wlf_ai_evidence_registry_events_no_delete BEFORE DELETE ON wlf_ai_evidence_registry_events
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_evidence_registry_events_are_immutable'); END;

CREATE TABLE IF NOT EXISTS wlf_ai_owner_authorization_revocations (
  receipt_id TEXT PRIMARY KEY NOT NULL REFERENCES wlf_ai_owner_authorization_receipts(receipt_id),
  revoked_at TEXT NOT NULL,
  revoked_by_hash TEXT NOT NULL CHECK (length(revoked_by_hash)=64 AND revoked_by_hash NOT GLOB '*[^0-9a-f]*'),
  reason_hash TEXT NOT NULL CHECK (length(reason_hash)=64 AND reason_hash NOT GLOB '*[^0-9a-f]*')
);
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_revocations_no_update BEFORE UPDATE ON wlf_ai_owner_authorization_revocations
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_revocations_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_revocations_no_delete BEFORE DELETE ON wlf_ai_owner_authorization_revocations
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_revocations_are_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_consumption_not_revoked
BEFORE INSERT ON wlf_ai_owner_authorization_consumptions
FOR EACH ROW WHEN EXISTS (
  SELECT 1 FROM wlf_ai_owner_authorization_revocations WHERE receipt_id=NEW.receipt_id
)
BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_receipt_revoked'); END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_revocation_requires_unconsumed
BEFORE INSERT ON wlf_ai_owner_authorization_revocations
FOR EACH ROW WHEN EXISTS (
  SELECT 1 FROM wlf_ai_owner_authorization_consumptions WHERE receipt_id=NEW.receipt_id
)
BEGIN SELECT RAISE(ABORT,'wlf_owner_authorization_receipt_already_consumed'); END;
