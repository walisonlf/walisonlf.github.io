-- Durable, idempotent evidence for bounded deterministic internal agent cycles.
-- This ledger records only aggregate diagnostics; no prompts, customer payloads or secrets.
CREATE TABLE IF NOT EXISTS wlf_ai_agent_cycles (
  cycle_seq INTEGER PRIMARY KEY AUTOINCREMENT,
  cycle_id TEXT NOT NULL UNIQUE,
  agent_id TEXT NOT NULL CHECK(agent_id IN ('central','fiscal','radar','sales','service','marketing','product','finance','audit')),
  cycle_key TEXT NOT NULL CHECK(length(cycle_key) BETWEEN 1 AND 64),
  status TEXT NOT NULL CHECK(status IN ('COMPLETED','WAITING_FOR_EVIDENCE','FAILED')),
  started_at_ms INTEGER NOT NULL CHECK(started_at_ms >= 0),
  completed_at_ms INTEGER NOT NULL CHECK(completed_at_ms >= started_at_ms),
  summary_json TEXT NOT NULL CHECK(length(summary_json) <= 4096),
  record_hash TEXT NOT NULL CHECK(length(record_hash)=64 AND record_hash NOT GLOB '*[^0-9a-f]*'),
  UNIQUE(agent_id, cycle_key)
);
CREATE INDEX IF NOT EXISTS idx_wlf_ai_agent_cycles_latest
  ON wlf_ai_agent_cycles(agent_id, cycle_seq DESC);
CREATE TRIGGER IF NOT EXISTS wlf_ai_agent_cycles_no_update
BEFORE UPDATE ON wlf_ai_agent_cycles
BEGIN SELECT RAISE(ABORT, 'wlf_ai_agent_cycle_immutable'); END;
CREATE TRIGGER IF NOT EXISTS wlf_ai_agent_cycles_no_delete
BEFORE DELETE ON wlf_ai_agent_cycles
BEGIN SELECT RAISE(ABORT, 'wlf_ai_agent_cycle_immutable'); END;
