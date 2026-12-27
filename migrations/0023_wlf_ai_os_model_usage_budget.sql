CREATE TABLE IF NOT EXISTS wlf_ai_model_usage_daily (
  utc_day TEXT PRIMARY KEY,
  reserved_neurons INTEGER NOT NULL DEFAULT 0 CHECK (reserved_neurons >= 0 AND reserved_neurons <= 8000),
  successful_calls INTEGER NOT NULL DEFAULT 0 CHECK (successful_calls >= 0),
  last_agent_id TEXT CHECK (last_agent_id IS NULL OR last_agent_id IN ('central','fiscal','radar','sales','service','marketing','product','finance','audit')),
  last_provider_id TEXT CHECK (last_provider_id IS NULL OR last_provider_id = 'cloudflare-workers-ai'),
  last_model_id TEXT CHECK (last_model_id IS NULL OR last_model_id = '@cf/google/gemma-4-26b-a4b-it'),
  last_success_at_ms INTEGER CHECK (last_success_at_ms IS NULL OR last_success_at_ms >= 0),
  updated_at_ms INTEGER NOT NULL CHECK (updated_at_ms >= 0)
);
