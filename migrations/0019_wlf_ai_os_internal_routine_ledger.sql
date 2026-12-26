-- WLF AI OS preview-only internal R0/R1 routine ledger and cross-isolate lock.
-- Stores aggregate execution evidence only; no prompts, customer data or external payloads.
CREATE TABLE IF NOT EXISTS wlf_ai_routine_lock (
  singleton INTEGER PRIMARY KEY CHECK(singleton = 1),
  lease_id TEXT NOT NULL UNIQUE,
  owner TEXT NOT NULL CHECK(owner = 'cloudflare_cron'),
  acquired_at_ms INTEGER NOT NULL CHECK(acquired_at_ms >= 0),
  expires_at_ms INTEGER NOT NULL CHECK(expires_at_ms > acquired_at_ms AND expires_at_ms - acquired_at_ms <= 600000)
);

CREATE TABLE IF NOT EXISTS wlf_ai_routine_runs (
  run_seq INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id TEXT NOT NULL UNIQUE,
  routine_id TEXT NOT NULL CHECK(routine_id IN ('routine.r0.preview-integrity','routine.r1.audit-lifecycle-review')),
  risk TEXT NOT NULL CHECK(risk IN ('R0','R1')),
  status TEXT NOT NULL CHECK(status IN ('COMPLETED','REVIEW_REQUIRED','FAILED')),
  slot_key TEXT NOT NULL CHECK(length(slot_key) BETWEEN 1 AND 32),
  started_at_ms INTEGER NOT NULL CHECK(started_at_ms >= 0),
  completed_at_ms INTEGER NOT NULL CHECK(completed_at_ms >= started_at_ms),
  summary_json TEXT NOT NULL CHECK(length(summary_json) <= 4096),
  previous_hash TEXT CHECK(previous_hash IS NULL OR (length(previous_hash)=64 AND previous_hash NOT GLOB '*[^0-9a-f]*')),
  record_hash TEXT NOT NULL CHECK(length(record_hash)=64 AND record_hash NOT GLOB '*[^0-9a-f]*'),
  UNIQUE(routine_id, slot_key)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_routine_runs_time
  ON wlf_ai_routine_runs(started_at_ms, run_seq);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_routine_runs_routine
  ON wlf_ai_routine_runs(routine_id, completed_at_ms);

CREATE TRIGGER IF NOT EXISTS wlf_ai_routine_runs_no_update
BEFORE UPDATE ON wlf_ai_routine_runs
BEGIN SELECT RAISE(ABORT, 'wlf_ai_routine_run_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_routine_runs_no_delete
BEFORE DELETE ON wlf_ai_routine_runs
BEGIN SELECT RAISE(ABORT, 'wlf_ai_routine_run_immutable'); END;
