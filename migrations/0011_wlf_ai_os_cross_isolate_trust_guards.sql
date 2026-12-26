-- Cross-isolate guards: active provider/key state is checked inside the same D1 transaction
-- that inserts a new active key or accepts provider evidence.
CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_active_key_requires_active_provider
BEFORE INSERT ON wlf_ai_evidence_provider_keys
FOR EACH ROW
WHEN NEW.status = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1 FROM wlf_ai_evidence_providers
    WHERE provider_id = NEW.provider_id AND status = 'ACTIVE'
  )
BEGIN
  SELECT RAISE(ABORT, 'wlf_evidence_provider_not_active');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_evidence_acceptance_requires_active_trust
BEFORE INSERT ON wlf_ai_evidence_replay_ledger
FOR EACH ROW
WHEN NEW.status = 'ACCEPTED'
  AND NOT EXISTS (
    SELECT 1
    FROM wlf_ai_evidence_providers p
    JOIN wlf_ai_evidence_provider_keys k
      ON k.provider_id = p.provider_id
    WHERE p.provider_id = NEW.provider_id
      AND p.status = 'ACTIVE'
      AND k.key_id = NEW.key_id
      AND k.key_version = NEW.key_version
      AND k.status = 'ACTIVE'
      AND NEW.first_seen_at >= k.valid_from
      AND NEW.first_seen_at < k.valid_until
  )
BEGIN
  SELECT RAISE(ABORT, 'wlf_evidence_provider_or_key_not_active');
END;
