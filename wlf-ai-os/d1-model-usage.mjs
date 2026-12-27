import { CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS, estimateCloudflareAiNeuronsFromTokenCounts } from './cloudflare-workers-ai-adapter.mjs';

function isDatabase(db) {
  return db !== null && typeof db === 'object' && typeof db.prepare === 'function';
}

function utcDay(timestamp) {
  if (!Number.isSafeInteger(timestamp) || timestamp < 0) return null;
  return new Date(timestamp).toISOString().slice(0, 10);
}

export async function reserveCloudflareAiNeurons(db, neurons, now = Date.now()) {
  const day = utcDay(now);
  if (!isDatabase(db) || !Number.isSafeInteger(neurons) || neurons < 1
    || neurons > CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS || !day) return false;
  try {
    const row = await db.prepare(
      'INSERT INTO wlf_ai_model_usage_daily (utc_day, reserved_neurons, successful_calls, updated_at_ms) VALUES (?, ?, 0, ?) '
      + 'ON CONFLICT(utc_day) DO UPDATE SET reserved_neurons = reserved_neurons + excluded.reserved_neurons, updated_at_ms = excluded.updated_at_ms '
      + 'WHERE wlf_ai_model_usage_daily.reserved_neurons + excluded.reserved_neurons <= ? '
      + 'RETURNING reserved_neurons',
    ).bind(day, neurons, now, CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS).first();
    return Number.isSafeInteger(row?.reserved_neurons)
      && row.reserved_neurons >= neurons
      && row.reserved_neurons <= CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS;
  } catch {
    return false;
  }
}

export async function recordCloudflareAiSuccess(db, { at, providerId, modelId, agentId } = {}) {
  const day = utcDay(at);
  if (!isDatabase(db) || !day || providerId !== 'cloudflare-workers-ai'
    || modelId !== '@cf/google/gemma-4-26b-a4b-it'
    || !['central', 'fiscal', 'radar', 'sales', 'service', 'marketing', 'product', 'finance', 'audit'].includes(agentId)) {
    return false;
  }
  try {
    const result = await db.prepare(
      'UPDATE wlf_ai_model_usage_daily SET successful_calls = successful_calls + 1, last_agent_id = ?, '
      + 'last_provider_id = ?, last_model_id = ?, last_success_at_ms = ?, updated_at_ms = ? WHERE utc_day = ?',
    ).bind(agentId, providerId, modelId, at, at, day).run();
    return result?.success === true && Number(result?.meta?.changes ?? 0) === 1;
  } catch {
    return false;
  }
}

export async function inspectCloudflareAiUsage(db, now = Date.now()) {
  const day = utcDay(now);
  if (!isDatabase(db) || !day) {
    return Object.freeze({ state: 'unavailable', successfulCalls: null, reservedNeurons: null, lastAgentId: null, lastSuccessAt: null });
  }
  try {
    const row = await db.prepare(
      'SELECT reserved_neurons, successful_calls, last_agent_id, last_provider_id, last_model_id, last_success_at_ms '
      + 'FROM wlf_ai_model_usage_daily WHERE utc_day = ?',
    ).bind(day).first();
    if (!row) return Object.freeze({
      state: 'available_no_inference', successfulCalls: 0, reservedNeurons: 0,
      lastAgentId: null, lastProviderId: null, lastModelId: null, lastSuccessAt: null,
    });
    if (!Number.isSafeInteger(row.reserved_neurons) || row.reserved_neurons < 0
      || row.reserved_neurons > CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS
      || !Number.isSafeInteger(row.successful_calls) || row.successful_calls < 0) {
      return Object.freeze({ state: 'invalid', successfulCalls: null, reservedNeurons: null, lastAgentId: null, lastSuccessAt: null });
    }
    return Object.freeze({
      state: 'valid',
      successfulCalls: row.successful_calls,
      reservedNeurons: row.reserved_neurons,
      lastAgentId: typeof row.last_agent_id === 'string' ? row.last_agent_id : null,
      lastProviderId: typeof row.last_provider_id === 'string' ? row.last_provider_id : null,
      lastModelId: typeof row.last_model_id === 'string' ? row.last_model_id : null,
      lastSuccessAt: Number.isSafeInteger(row.last_success_at_ms) ? row.last_success_at_ms : null,
    });
  } catch {
    return Object.freeze({ state: 'unavailable', successfulCalls: null, reservedNeurons: null, lastAgentId: null, lastSuccessAt: null });
  }
}


export function createCloudflareAiBudgetStore(db, now = () => Date.now()) {
  return Object.freeze({
    async reserve({ providerId, estimatedInputTokens, requestedOutputTokens, maxCostMicros } = {}) {
      if (providerId !== 'cloudflare-workers-ai' || maxCostMicros !== 0
        || !Number.isSafeInteger(estimatedInputTokens) || estimatedInputTokens < 0
        || !Number.isSafeInteger(requestedOutputTokens) || requestedOutputTokens < 1
        || requestedOutputTokens > 256) return Object.freeze({ allowed: false });
      // The router estimates input at ~1 token / 4 chars. Multiplying by 16
      // restores the conservative 4 tokens / UTF-16 code unit envelope.
      const inputTokenReservation = estimatedInputTokens * 16;
      const neurons = estimateCloudflareAiNeuronsFromTokenCounts(inputTokenReservation, requestedOutputTokens);
      if (!Number.isSafeInteger(neurons)) return Object.freeze({ allowed: false });
      const allowed = await reserveCloudflareAiNeurons(db, neurons, now());
      return Object.freeze({ allowed, reservedNeurons: allowed ? neurons : null, costMicros: 0 });
    },
  });
}
