-- ADR 0034: durable idempotency records commit atomically with receipt consumption and registry mutation.
CREATE TABLE IF NOT EXISTS wlf_ai_registry_mutation_idempotency (
 idempotency_key TEXT PRIMARY KEY NOT NULL CHECK(length(idempotency_key)=64 AND idempotency_key NOT GLOB '*[^0-9a-f]*'),
 receipt_id TEXT NOT NULL UNIQUE REFERENCES wlf_ai_owner_authorization_receipts(receipt_id),
 operation TEXT NOT NULL CHECK(operation IN ('REGISTER_PROVIDER','ROTATE_PROVIDER_KEY','REVOKE_PROVIDER_KEY','REVOKE_PROVIDER')),
 request_fingerprint TEXT NOT NULL CHECK(length(request_fingerprint)=64 AND request_fingerprint NOT GLOB '*[^0-9a-f]*'),
 result_json TEXT NOT NULL CHECK(json_valid(result_json)),
 committed_at TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS wlf_ai_registry_mutation_idempotency_no_update BEFORE UPDATE ON wlf_ai_registry_mutation_idempotency
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_registry_mutation_idempotency_is_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_registry_mutation_idempotency_no_delete BEFORE DELETE ON wlf_ai_registry_mutation_idempotency
FOR EACH ROW BEGIN SELECT RAISE(ABORT,'wlf_registry_mutation_idempotency_is_immutable'); END;
