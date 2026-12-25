-- Freeze task meaning and evidence after queue insertion.
-- Only state and approval_status may change through the guarded approval flow.

CREATE TRIGGER IF NOT EXISTS wlf_ai_task_metadata_immutable
BEFORE UPDATE ON wlf_ai_tasks
FOR EACH ROW
WHEN NEW.task_id IS NOT OLD.task_id
  OR NEW.action IS NOT OLD.action
  OR NEW.agent IS NOT OLD.agent
  OR NEW.risk IS NOT OLD.risk
  OR NEW.requires_approval IS NOT OLD.requires_approval
  OR NEW.idempotency_key IS NOT OLD.idempotency_key
  OR NEW.payload_ref IS NOT OLD.payload_ref
  OR NEW.evidence_json IS NOT OLD.evidence_json
  OR NEW.created_at IS NOT OLD.created_at
  OR NEW.expires_at IS NOT OLD.expires_at
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_task_metadata_is_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_task_no_delete
BEFORE DELETE ON wlf_ai_tasks
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_task_is_immutable');
END;
