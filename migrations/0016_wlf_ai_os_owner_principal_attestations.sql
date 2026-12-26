-- ADR 0035: cryptographic principal attestations are single-use evidence.
CREATE TABLE IF NOT EXISTS wlf_ai_owner_principal_attestation_consumptions (
  jti_hash TEXT PRIMARY KEY NOT NULL CHECK(length(jti_hash)=64),
  principal_hash TEXT NOT NULL CHECK(length(principal_hash)=64),
  issuer_hash TEXT NOT NULL CHECK(length(issuer_hash)=64),
  audience_hash TEXT NOT NULL CHECK(length(audience_hash)=64),
  action_hash TEXT NOT NULL CHECK(length(action_hash)=64),
  attestation_hash TEXT NOT NULL CHECK(length(attestation_hash)=64),
  consumed_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  CHECK(expires_at > consumed_at)
);
CREATE INDEX IF NOT EXISTS idx_wlf_owner_attestation_principal
  ON wlf_ai_owner_principal_attestation_consumptions(principal_hash, consumed_at);
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_attestation_consumptions_no_update
BEFORE UPDATE ON wlf_ai_owner_principal_attestation_consumptions
BEGIN SELECT RAISE(ABORT, 'wlf_owner_attestation_consumption_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_owner_attestation_consumptions_no_delete
BEFORE DELETE ON wlf_ai_owner_principal_attestation_consumptions
BEGIN SELECT RAISE(ABORT, 'wlf_owner_attestation_consumption_immutable'); END;
