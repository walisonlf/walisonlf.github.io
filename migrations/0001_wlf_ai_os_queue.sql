-- WLF AI OS queue schema v1.
-- This migration stores task metadata only. Never store customer documents,
-- tax files, CPF/CNPJ, credentials or free-form prompts in these tables.

CREATE TABLE IF NOT EXISTS wlf_ai_tasks (
  task_id TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  agent TEXT NOT NULL CHECK (agent IN (
    'central', 'fiscal', 'radar', 'sales', 'service',
    'marketing', 'product', 'finance', 'audit', 'owner'
  )),
  risk TEXT NOT NULL CHECK (risk IN ('R0', 'R1', 'R2', 'R3')),
  state TEXT NOT NULL CHECK (state IN (
    'READY', 'WAITING_APPROVAL', 'RUNNING', 'SUCCEEDED', 'FAILED', 'BLOCKED'
  )),
  requires_approval INTEGER NOT NULL CHECK (requires_approval IN (0, 1)),
  approval_status TEXT NOT NULL CHECK (approval_status IN (
    'not_required', 'pending', 'approved', 'rejected'
  )),
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 8 AND 128),
  payload_ref TEXT NOT NULL CHECK (length(payload_ref) BETWEEN 7 AND 248 AND payload_ref LIKE 'wlf://%'),
  evidence_json TEXT NOT NULL CHECK (json_valid(evidence_json)),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  CHECK (
    (requires_approval = 0 AND approval_status = 'not_required')
    OR
    (requires_approval = 1 AND approval_status IN ('pending', 'approved', 'rejected'))
  )
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_tasks_state_created
  ON wlf_ai_tasks (state, created_at);

CREATE TABLE IF NOT EXISTS wlf_ai_audit_chain_head (
  singleton INTEGER PRIMARY KEY NOT NULL CHECK (singleton = 1),
  head_hash TEXT,
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0)
);

INSERT OR IGNORE INTO wlf_ai_audit_chain_head (singleton, head_hash, version)
VALUES (1, NULL, 0);

CREATE TABLE IF NOT EXISTS wlf_ai_audit_events (
  event_id TEXT PRIMARY KEY NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol = 'WLF-AUDIT/1.0'),
  task_id TEXT NOT NULL REFERENCES wlf_ai_tasks(task_id),
  event TEXT NOT NULL CHECK (event IN (
    'TASK.PLANNED', 'TASK.BLOCKED', 'TASK.DUPLICATE',
    'APPROVAL.REQUESTED', 'APPROVAL.GRANTED', 'APPROVAL.REJECTED',
    'EXECUTION.STARTED', 'EXECUTION.SUCCEEDED', 'EXECUTION.FAILED', 'AUDIT.ALERT'
  )),
  actor TEXT NOT NULL CHECK (actor IN (
    'central', 'fiscal', 'radar', 'sales', 'service',
    'marketing', 'product', 'finance', 'audit', 'owner', 'system'
  )),
  decision TEXT NOT NULL CHECK (decision IN (
    'READY', 'BLOCK', 'DUPLICATE', 'WAITING_APPROVAL', 'APPROVED',
    'REJECTED', 'STARTED', 'SUCCEEDED', 'FAILED', 'ALERT'
  )),
  reason_code TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  previous_hash TEXT CHECK (previous_hash IS NULL OR length(previous_hash) = 64),
  record_hash TEXT NOT NULL UNIQUE CHECK (length(record_hash) = 64)
);

CREATE INDEX IF NOT EXISTS idx_wlf_ai_audit_task_time
  ON wlf_ai_audit_events (task_id, occurred_at);

-- Optimistic concurrency guard: a batch based on an outdated audit head fails
-- and rolls back both the task insert and audit append.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_guard_head
BEFORE INSERT ON wlf_ai_audit_events
FOR EACH ROW
WHEN NEW.previous_hash IS NOT (
  SELECT head_hash FROM wlf_ai_audit_chain_head WHERE singleton = 1
)
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_chain_head_conflict');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_advance_head
AFTER INSERT ON wlf_ai_audit_events
FOR EACH ROW
BEGIN
  UPDATE wlf_ai_audit_chain_head
  SET head_hash = NEW.record_hash, version = version + 1
  WHERE singleton = 1;
END;

-- Audit history is immutable to application code. Corrections must append a
-- compensating event; never rewrite or delete historical evidence.
CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_no_update
BEFORE UPDATE ON wlf_ai_audit_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;

CREATE TRIGGER IF NOT EXISTS wlf_ai_audit_no_delete
BEFORE DELETE ON wlf_ai_audit_events
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'wlf_audit_events_are_immutable');
END;
