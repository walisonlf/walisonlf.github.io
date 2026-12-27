import {
  MODEL_PROVIDER_PROTOCOL,
  invokeModelProvider,
  inspectModelProviderAdapter,
  normalizeModelProviderRequest,
} from './model-provider-contract.mjs';

export const MODEL_ROUTER_PROTOCOL = 'WLF-ROUTER/1.0';
const FALLBACK_MESSAGE = 'Nenhum provedor de IA está autorizado e disponível. A consulta local e as fontes públicas continuam disponíveis; nenhuma inferência foi executada.';
const PROVIDERS_FAILED_MESSAGE = 'Os provedores autorizados não concluíram uma resposta. A consulta local e as fontes públicas continuam disponíveis; nenhuma resposta de IA foi concluída.';
const BUDGET_REJECTED_MESSAGE = 'O controle de consumo não autorizou a chamada. A consulta local e as fontes públicas continuam disponíveis; nenhuma resposta de IA foi concluída.';
const CAPABILITY = /^[a-z][a-z0-9._-]{0,63}$/;
const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const validScore = (value) => Number.isFinite(value) && value >= 0 && value <= 100;

function normalizePolicy(input = {}) {
  if (!isRecord(input)) throw new TypeError('invalid_model_router_policy');
  const allowlist = input.authorizedProviderIds ?? [];
  if (!Array.isArray(allowlist) || allowlist.some((id) => typeof id !== 'string' || !PROVIDER_ID.test(id))) {
    throw new TypeError('invalid_model_router_allowlist');
  }
  return Object.freeze({
    enabled: input.enabled === true,
    maxCostMicros: 0,
    minQualityScore: validScore(input.minQualityScore) ? input.minQualityScore : 70,
    minReliabilityScore: validScore(input.minReliabilityScore) ? input.minReliabilityScore : 90,
    maxInputTokens: Number.isSafeInteger(input.maxInputTokens) && input.maxInputTokens > 0 ? input.maxInputTokens : 8192,
    maxOutputTokens: Number.isSafeInteger(input.maxOutputTokens) && input.maxOutputTokens > 0 ? Math.min(input.maxOutputTokens, 4096) : 1024,
    maxDailyTokens: Number.isSafeInteger(input.maxDailyTokens) && input.maxDailyTokens > 0 ? input.maxDailyTokens : 0,
    dailyTokensUsed: Number.isSafeInteger(input.dailyTokensUsed) && input.dailyTokensUsed >= 0 ? input.dailyTokensUsed : 0,
    authorizedProviderIds: Object.freeze([...new Set(allowlist)]),
  });
}

function estimateInputTokens(request) {
  return Math.ceil(request.messages.reduce((sum, message) => sum + message.content.length, 0) / 4);
}

function eligible(entry, policy, request, capabilities, providerTokensUsed) {
  if (!isRecord(entry) || !isRecord(entry.adapter)) return null;
  const descriptor = inspectModelProviderAdapter(entry.adapter);
  if (!descriptor.valid || descriptor.providerId !== entry.providerId || descriptor.modelId !== entry.modelId
    || !policy.authorizedProviderIds.includes(entry.providerId)
    || entry.authorized !== true || entry.enabled !== true || entry.freeTierVerified !== true
    || entry.costMicrosPer1kTokens !== 0
    || !Number.isSafeInteger(entry.remainingDailyTokens)
    || entry.remainingDailyTokens - (providerTokensUsed.get(entry.providerId) ?? 0) < estimateInputTokens(request) + request.parameters.maxOutputTokens
    || !Number.isSafeInteger(entry.maxInputTokens) || entry.maxInputTokens < estimateInputTokens(request)
    || !Number.isSafeInteger(entry.maxOutputTokens) || entry.maxOutputTokens < request.parameters.maxOutputTokens
    || !validScore(entry.qualityScore) || entry.qualityScore < policy.minQualityScore
    || !validScore(entry.reliabilityScore) || entry.reliabilityScore < policy.minReliabilityScore
    || !Array.isArray(entry.capabilities)
    || entry.capabilities.some((capability) => typeof capability !== 'string' || !CAPABILITY.test(capability))
    || !capabilities.every((capability) => entry.capabilities.includes(capability))) return null;
  return {
    adapter: entry.adapter,
    providerId: entry.providerId,
    rank: entry.qualityScore * 0.6 + entry.reliabilityScore * 0.4,
  };
}

export function createModelRouter({ policy: policyInput = {}, providers = [], budgetStore = null } = {}) {
  if (!Array.isArray(providers)) throw new TypeError('invalid_model_router_providers');
  const policy = normalizePolicy(policyInput);
  const metrics = { requests: 0, completed: 0, fallbacks: 0, providerFailures: 0, budgetRejected: 0, estimatedInputTokens: 0, requestedOutputTokens: 0 };
  let dailyTokensUsed = policy.dailyTokensUsed;
  const providerTokensUsed = new Map();

  function select(request, requiredCapabilities = []) {
    if (!Array.isArray(requiredCapabilities) || requiredCapabilities.some((item) => typeof item !== 'string' || !CAPABILITY.test(item))) {
      throw new TypeError('invalid_model_router_capabilities');
    }
    if (!policy.enabled || !budgetStore || typeof budgetStore.reserve !== 'function' || policy.maxCostMicros !== 0 || policy.maxDailyTokens === 0
      || dailyTokensUsed + estimateInputTokens(request) + request.parameters.maxOutputTokens > policy.maxDailyTokens
      || estimateInputTokens(request) > policy.maxInputTokens
      || request.parameters.maxOutputTokens > policy.maxOutputTokens) return [];
    return providers.map((entry) => eligible(entry, policy, request, requiredCapabilities, providerTokensUsed))
      .filter(Boolean).sort((a, b) => b.rank - a.rank || a.providerId.localeCompare(b.providerId));
  }

  function getStatus() {
    const authorized = providers.filter((entry) => isRecord(entry)
      && policy.authorizedProviderIds.includes(entry.providerId)
      && entry.authorized === true && entry.enabled === true && entry.freeTierVerified === true
      && entry.costMicrosPer1kTokens === 0).length;
    return Object.freeze({
      protocol: MODEL_ROUTER_PROTOCOL,
      enabled: policy.enabled,
      state: !policy.enabled ? 'disabled_by_policy' : authorized === 0 ? 'no_authorized_provider' : 'awaiting_capability_match',
      costCeilingMicros: 0,
      dailyTokenLimit: policy.maxDailyTokens,
      dailyTokensUsed,
      budgetStoreConfigured: Boolean(budgetStore && typeof budgetStore.reserve === 'function'),
      authorizedProviderCount: authorized,
      configuredProviderCount: providers.length,
      fallback: 'local_public_sources',
      metrics: Object.freeze({ ...metrics }),
    });
  }

  async function route(input, { signal, requiredCapabilities = [] } = {}) {
    metrics.requests += 1;
    let request;
    try {
      request = normalizeModelProviderRequest(input);
    } catch {
      metrics.fallbacks += 1;
      return Object.freeze({ status: 'fallback', reason: 'invalid_request', fallback: Object.freeze({ kind: 'local_public_sources', message: FALLBACK_MESSAGE }) });
    }
    metrics.estimatedInputTokens += estimateInputTokens(request);
    metrics.requestedOutputTokens += request.parameters.maxOutputTokens;
    const candidates = select(request, requiredCapabilities);
    if (candidates.length === 0) {
      metrics.fallbacks += 1;
      const reason = !policy.enabled ? 'router_disabled'
        : providers.length === 0 ? 'no_authorized_provider'
          : !budgetStore || typeof budgetStore.reserve !== 'function' ? 'budget_store_unavailable'
          : policy.maxDailyTokens === 0 || dailyTokensUsed + estimateInputTokens(request) + request.parameters.maxOutputTokens > policy.maxDailyTokens
            ? 'daily_budget_exhausted' : 'no_authorized_provider';
      return Object.freeze({ status: 'fallback', reason, fallback: Object.freeze({ kind: 'local_public_sources', message: FALLBACK_MESSAGE }) });
    }
    let attemptedProviders = 0;
    let reservationRejected = 0;
    for (const candidate of candidates) {
      const reservedTokens = estimateInputTokens(request) + request.parameters.maxOutputTokens;
      const providerUsed = providerTokensUsed.get(candidate.providerId) ?? 0;
      const providerLimit = providers.find((entry) => entry.providerId === candidate.providerId)?.remainingDailyTokens ?? 0;
      if (dailyTokensUsed + reservedTokens > policy.maxDailyTokens || providerUsed + reservedTokens > providerLimit) continue;
      let reservation;
      try {
        reservation = await budgetStore.reserve({ providerId: candidate.providerId, estimatedInputTokens: estimateInputTokens(request), requestedOutputTokens: request.parameters.maxOutputTokens, maxCostMicros: 0 });
      } catch {
        reservation = null;
      }
      if (!reservation || reservation.allowed !== true) {
        metrics.budgetRejected += 1;
        reservationRejected += 1;
        continue;
      }
      dailyTokensUsed += reservedTokens;
      providerTokensUsed.set(candidate.providerId, providerUsed + reservedTokens);
      attemptedProviders += 1;
      try {
        const response = await invokeModelProvider(candidate.adapter, request, { signal });
        metrics.completed += 1;
        return Object.freeze({ status: 'completed', providerId: response.providerId, modelId: response.modelId, response, fallback: null });
      } catch {
        metrics.providerFailures += 1;
      }
    }
    metrics.fallbacks += 1;
    return attemptedProviders === 0
      ? Object.freeze({ status: 'fallback', reason: reservationRejected > 0 ? 'budget_reservation_rejected' : 'daily_budget_exhausted', fallback: Object.freeze({ kind: 'local_public_sources', message: reservationRejected > 0 ? BUDGET_REJECTED_MESSAGE : FALLBACK_MESSAGE }) })
      : Object.freeze({ status: 'fallback', reason: 'authorized_providers_unavailable', fallback: Object.freeze({ kind: 'local_public_sources', message: PROVIDERS_FAILED_MESSAGE }) });
  }

  return Object.freeze({ route, select, getStatus });
}

export { MODEL_PROVIDER_PROTOCOL };
