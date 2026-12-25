-- WLF AI OS approval persistence v2.
-- One immutable decision per task. Task state changes and audit append are
-- performed together by the server-side D1 approval adapter.

CREATE TABLE IF NOT EXISTS wlf_ai_approvals (
  approval_id TEXT PRIMARY KEY NOT NULL,
  task_id TEXT NOT NULL UNIQUE REFERENCES wlf_ai_tasks(task_id),
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED', 'REJECTED')),
  actor TEXT NOT NULL CHECK (actor = 'owner'),
  reason_code TEXT NOT NULL CHECK (reason_code IN ('approval_granted', 'approval_rejected')),
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_approvals_occurred
  ON wlf_ai_approvals (occurred_at);

CREATE TRIGGER IF NOT EXISTS wlf_ai_approvals_no_update
BEFORE UPDATE ON wlf_ai_approvals
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_approvals_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_approvals_no_delete
BEFORE DELETE ON wlf_ai_approvals
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_ai_approvals_are_immutable');
END;
