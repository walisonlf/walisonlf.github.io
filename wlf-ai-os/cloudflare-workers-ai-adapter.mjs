import { ModelProviderError } from './model-provider-contract.mjs';

export const CLOUDFLARE_WORKERS_AI_PROVIDER_ID = 'cloudflare-workers-ai';
export const CLOUDFLARE_WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS = 8_000;
export const CLOUDFLARE_WORKERS_AI_MAX_OUTPUT_TOKENS = 256;

const INPUT_NEURONS_PER_MILLION = 9_091;
const OUTPUT_NEURONS_PER_MILLION = 27_273;

function safeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function estimateCloudflareAiNeuronsFromTokenCounts(inputTokens, outputTokens) {
  if (!safeInteger(inputTokens) || !safeInteger(outputTokens)) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.ceil(
    (inputTokens * INPUT_NEURONS_PER_MILLION
      + outputTokens * OUTPUT_NEURONS_PER_MILLION) / 1_000_000,
  ) + 1);
}

export function estimateCloudflareAiNeurons(request) {
  const inputCodeUnits = request.messages.reduce((total, message) => total + message.content.length, 0);
  // Four tokens per UTF-16 code unit is deliberately conservative for the fixed
  // synthetic diagnostic prompt. No prompt text is persisted.
  const estimatedInputTokens = inputCodeUnits * 4;
  const outputTokens = Math.min(request.parameters.maxOutputTokens, CLOUDFLARE_WORKERS_AI_MAX_OUTPUT_TOKENS);
  return estimateCloudflareAiNeuronsFromTokenCounts(estimatedInputTokens, outputTokens);
}

export function inspectCloudflareWorkersAiConfiguration({ ai, enabled, routerEnabled, providerAuthorized, killSwitch, freePlanConfirmed, budgetStoreAvailable } = {}) {
  const bindingPresent = Boolean(ai && typeof ai.run === 'function');
  const state = enabled !== true ? 'disabled'
    : routerEnabled !== true ? 'router_disabled'
      : providerAuthorized !== true ? 'provider_not_authorized'
        : killSwitch !== 'OFF' ? 'kill_switch_on'
          : freePlanConfirmed !== true ? 'free_plan_unconfirmed'
            : !bindingPresent ? 'binding_missing'
              : budgetStoreAvailable !== true ? 'budget_store_unavailable'
                : 'ready';
  return Object.freeze({
    providerId: CLOUDFLARE_WORKERS_AI_PROVIDER_ID,
    modelId: CLOUDFLARE_WORKERS_AI_MODEL,
    state,
    bindingPresent,
    enabled: enabled === true,
    routerEnabled: routerEnabled === true,
    providerAuthorized: providerAuthorized === true,
    killSwitch: killSwitch === 'OFF' ? 'OFF' : 'ON',
    freePlanConfirmed: freePlanConfirmed === true,
    dailyBudgetNeurons: CLOUDFLARE_WORKERS_AI_DAILY_BUDGET_NEURONS,
    maxOutputTokens: CLOUDFLARE_WORKERS_AI_MAX_OUTPUT_TOKENS,
    externalFallback: false,
    paidSpendUsd: 0,
  });
}

export function createCloudflareWorkersAiAdapter({
  ai,
  agentId,
  enabled = false,
  routerEnabled = false,
  providerAuthorized = false,
  killSwitch = 'ON',
  freePlanConfirmed = false,
  recordSuccess,
  now = () => Date.now(),
} = {}) {
  return Object.freeze({
    providerId: CLOUDFLARE_WORKERS_AI_PROVIDER_ID,
    modelId: CLOUDFLARE_WORKERS_AI_MODEL,
    async complete(request, { signal } = {}) {
      const configuration = inspectCloudflareWorkersAiConfiguration({
        ai, enabled, routerEnabled, providerAuthorized, killSwitch, freePlanConfirmed,
        budgetStoreAvailable: typeof recordSuccess === 'function',
      });
      if (configuration.state !== 'ready' || request.parameters.responseFormat !== 'text' || !['central', 'fiscal', 'radar', 'sales', 'service', 'marketing', 'product', 'finance', 'audit'].includes(agentId)) throw new ModelProviderError('unavailable');
      if (signal?.aborted === true) throw new ModelProviderError('aborted');

      const controller = new AbortController();
      const abort = () => controller.abort();
      signal?.addEventListener?.('abort', abort, { once: true });
      try {
        const result = await ai.run(CLOUDFLARE_WORKERS_AI_MODEL, {
          messages: request.messages,
          max_tokens: Math.min(request.parameters.maxOutputTokens, CLOUDFLARE_WORKERS_AI_MAX_OUTPUT_TOKENS),
          temperature: request.parameters.temperature,
        }, { signal: controller.signal });
        const content = typeof result?.response === 'string' ? result.response : '';
        if (!content.trim()) throw new ModelProviderError('unavailable');

        const completedAt = now();
        if (!safeInteger(completedAt)) throw new ModelProviderError('unavailable');
        const usage = result?.usage;
        const normalizedUsage = safeInteger(usage?.prompt_tokens)
          && safeInteger(usage?.completion_tokens)
          ? {
            inputTokens: usage.prompt_tokens,
            outputTokens: usage.completion_tokens,
            totalTokens: usage.prompt_tokens + usage.completion_tokens,
          } : null;
        let recorded = false;
        try {
          recorded = await recordSuccess({ at: completedAt, providerId: CLOUDFLARE_WORKERS_AI_PROVIDER_ID, modelId: CLOUDFLARE_WORKERS_AI_MODEL, agentId });
        } catch {
          recorded = false;
        }
        if (recorded !== true) throw new ModelProviderError('unavailable');
        return {
          content,
          finishReason: 'unknown',
          ...(normalizedUsage ? { usage: normalizedUsage } : {}),
        };
      } catch (error) {
        if (error instanceof ModelProviderError) throw error;
        if (signal?.aborted === true || error?.name === 'AbortError') throw new ModelProviderError('aborted');
        if (error?.status === 429 || error?.code === 429) throw new ModelProviderError('rate_limited');
        throw new ModelProviderError('unavailable');
      } finally {
        signal?.removeEventListener?.('abort', abort);
      }
    },
  });
}
