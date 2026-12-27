-- Restrict evidence metadata to controlled source codes; never accept free-form text.
CREATE TRIGGER IF NOT EXISTS wlf_ai_goal_measurements_evidence_source_guard
BEFORE INSERT ON wlf_ai_goal_measurements
WHEN
  (NEW.goal_id = 'growth.monthly-revenue' AND NEW.evidence_note NOT IN ('financial_control','manual_aggregate'))
  OR (NEW.goal_id = 'growth.recurring-revenue' AND NEW.evidence_note NOT IN ('signed_contracts','financial_control'))
  OR (NEW.goal_id = 'growth.sales-funnel' AND NEW.evidence_note NOT IN ('crm_aggregate','manual_aggregate'))
  OR (NEW.goal_id = 'operations.delivery-capacity' AND NEW.evidence_note NOT IN ('delivery_schedule','timesheet_aggregate','manual_aggregate'))
BEGIN
  SELECT RAISE(ABORT, 'invalid_goal_evidence_source');
END;
