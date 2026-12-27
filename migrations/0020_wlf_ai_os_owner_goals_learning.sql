-- Owner-entered goal measurements and proposal-only learning governance.
-- Idempotent D1 migration. Aggregate values only; never store customer identifiers or free-form feedback.
CREATE TABLE IF NOT EXISTS wlf_ai_goal_measurements (
  measurement_id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL CHECK(goal_id IN ('growth.monthly-revenue','growth.recurring-revenue','growth.sales-funnel','operations.delivery-capacity')),
  period_key TEXT NOT NULL CHECK(length(period_key) BETWEEN 7 AND 20),
  target_period INTEGER NOT NULL CHECK(target_period BETWEEN 1 AND 3),
  metric_json TEXT NOT NULL CHECK(length(metric_json) <= 2048),
  evidence_note TEXT NOT NULL CHECK(length(evidence_note) BETWEEN 8 AND 500),
  actor TEXT NOT NULL CHECK(actor = 'owner'),
  created_at TEXT NOT NULL,
  UNIQUE(goal_id, period_key)
);
CREATE INDEX IF NOT EXISTS idx_wlf_goal_measurements_latest
  ON wlf_ai_goal_measurements(goal_id, created_at DESC);
CREATE TABLE IF NOT EXISTS wlf_ai_learning_proposals (
  proposal_id TEXT PRIMARY KEY,
  dedupe_key TEXT NOT NULL UNIQUE,
  proposal_type TEXT NOT NULL CHECK(proposal_type IN ('goal_measurement_gap','agent_governance_review','routine_evidence_review')),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 8 AND 180),
  rationale TEXT NOT NULL CHECK(length(rationale) BETWEEN 20 AND 1200),
  evidence_json TEXT NOT NULL CHECK(length(evidence_json) <= 4096),
  status TEXT NOT NULL CHECK(status IN ('pending_human_approval','approved_manual_followup','rejected')),
  created_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT,
  decision_note TEXT,
  applied_at TEXT,
  CHECK((status = 'pending_human_approval' AND decided_at IS NULL AND decided_by IS NULL)
     OR (status <> 'pending_human_approval' AND decided_at IS NOT NULL AND decided_by = 'owner')),
  CHECK(applied_at IS NULL)
);
CREATE INDEX IF NOT EXISTS idx_wlf_learning_proposals_status
  ON wlf_ai_learning_proposals(status, created_at DESC);
CREATE TABLE IF NOT EXISTS wlf_ai_governance_audit (
  audit_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL CHECK(event_type IN ('goal_measurement_recorded','learning_proposal_created','learning_proposal_approved','learning_proposal_rejected')),
  entity_id TEXT NOT NULL,
  actor TEXT NOT NULL CHECK(actor = 'owner' OR actor = 'internal_routine'),
  details_json TEXT NOT NULL CHECK(length(details_json) <= 4096),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wlf_governance_audit_entity
  ON wlf_ai_governance_audit(entity_id, created_at DESC);
CREATE TRIGGER IF NOT EXISTS wlf_ai_goal_measurements_no_update
BEFORE UPDATE ON wlf_ai_goal_measurements
BEGIN SELECT RAISE(ABORT, 'wlf_goal_measurement_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_goal_measurements_no_delete
BEFORE DELETE ON wlf_ai_goal_measurements
BEGIN SELECT RAISE(ABORT, 'wlf_goal_measurement_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_learning_proposals_no_delete
BEFORE DELETE ON wlf_ai_learning_proposals
BEGIN SELECT RAISE(ABORT, 'wlf_learning_proposal_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_governance_audit_no_update
BEFORE UPDATE ON wlf_ai_governance_audit
BEGIN SELECT RAISE(ABORT, 'wlf_governance_audit_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_governance_audit_no_delete
BEFORE DELETE ON wlf_ai_governance_audit
BEGIN SELECT RAISE(ABORT, 'wlf_governance_audit_immutable'); END;
