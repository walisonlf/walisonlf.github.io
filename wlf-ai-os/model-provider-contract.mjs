const REQUEST_KEYS = new Set(['protocol', 'requestId', 'messages', 'parameters']);
const MESSAGE_KEYS = new Set(['role', 'content']);
const PARAMETER_KEYS = new Set(['maxOutputTokens', 'temperature', 'responseFormat']);
const RESPONSE_KEYS = new Set(['content', 'finishReason', 'usage']);
const USAGE_KEYS = new Set(['inputTokens', 'outputTokens', 'totalTokens']);
const MESSAGE_ROLES = new Set(['system', 'user', 'assistant']);
const FINISH_REASONS = new Set(['stop', 'length', 'content_filter', 'unknown']);
const RESPONSE_FORMATS = new Set(['text', 'json']);
const SAFE_PROVIDER_ERROR_CODES = new Set([
  'aborted', 'timeout', 'rate_limited', 'authentication_failed', 'unavailable',
]);

const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,79}$/;
const MODEL_ID = /^@?[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;

export const MODEL_PROVIDER_PROTOCOL = 'WLF-MODEL/1.0';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOnlyKeys(value, allowed) {
  return isRecord(value) && Object.keys(value).every((key) => allowed.has(key));
}

function hasExactKeys(value, allowed) {
  return hasOnlyKeys(value, allowed)
    && Object.keys(value).length === allowed.size;
}

function invalidRequest() {
  throw new TypeError('invalid_model_provider_request');
}

function invalidResponse() {
  throw new TypeError('invalid_model_provider_response');
}

/**
 * Normalizes the provider-neutral request. Unknown fields are rejected so
 * provider adapters cannot silently receive credentials, customer metadata,
 * raw files, or transport-specific options through this boundary.
 */
export function normalizeModelProviderRequest(input) {
  if (!hasOnlyKeys(input, REQUEST_KEYS)
    || input.protocol !== MODEL_PROVIDER_PROTOCOL
    || typeof input.requestId !== 'string'
    || !REQUEST_ID.test(input.requestId)
    || !Array.isArray(input.messages)
    || input.messages.length < 1
    || input.messages.length > 32) {
    invalidRequest();
  }

  let totalCharacters = 0;
  const messages = Array.from(input.messages, (message) => {
    if (!hasExactKeys(message, MESSAGE_KEYS)
      || !MESSAGE_ROLES.has(message.role)
      || typeof message.content !== 'string'
      || message.content.length < 1
      || message.content.length > 16_000
      || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message.content)) {
      invalidRequest();
    }
    totalCharacters += message.content.length;
    return Object.freeze({ role: message.role, content: message.content });
  });
  if (totalCharacters > 32_000) invalidRequest();

  const supplied = input.parameters ?? {};
  if (!hasOnlyKeys(supplied, PARAMETER_KEYS)) invalidRequest();
  const parameters = {
    maxOutputTokens: supplied.maxOutputTokens ?? 1024,
    temperature: supplied.temperature ?? 0.2,
    responseFormat: supplied.responseFormat ?? 'text',
  };
  if (!Number.isSafeInteger(parameters.maxOutputTokens)
    || parameters.maxOutputTokens < 1
    || parameters.maxOutputTokens > 4096
    || typeof parameters.temperature !== 'number'
    || !Number.isFinite(parameters.temperature)
    || parameters.temperature < 0
    || parameters.temperature > 2
    || !RESPONSE_FORMATS.has(parameters.responseFormat)) {
    invalidRequest();
  }

  return Object.freeze({
    protocol: MODEL_PROVIDER_PROTOCOL,
    requestId: input.requestId,
    messages: Object.freeze(messages),
    parameters: Object.freeze(parameters),
  });
}

/**
 * Validates the deliberately small adapter surface. Provider configuration
 * and credentials remain private to an adapter closure and are never copied
 * into the request or normalized response.
 */
export function inspectModelProviderAdapter(adapter) {
  if (!isRecord(adapter)
    || typeof adapter.providerId !== 'string'
    || !PROVIDER_ID.test(adapter.providerId)
    || typeof adapter.modelId !== 'string'
    || !MODEL_ID.test(adapter.modelId)
    || typeof adapter.complete !== 'function') {
    return Object.freeze({ valid: false, reason: 'invalid_model_provider_adapter' });
  }
  return Object.freeze({
    valid: true,
    providerId: adapter.providerId,
    modelId: adapter.modelId,
  });
}

/**
 * Normalizes only portable response fields. Raw provider payloads, headers,
 * diagnostics, and credential-bearing metadata are intentionally excluded.
 */
export function normalizeModelProviderResponse(input, { providerId, modelId } = {}) {
  if (!hasOnlyKeys(input, RESPONSE_KEYS)
    || typeof input.content !== 'string'
    || input.content.trim().length < 1
    || input.content.length > 24_000
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(input.content)
    || !FINISH_REASONS.has(input.finishReason ?? 'unknown')
    || typeof providerId !== 'string' || !PROVIDER_ID.test(providerId)
    || typeof modelId !== 'string' || !MODEL_ID.test(modelId)) {
    invalidResponse();
  }

  let usage = null;
  if (input.usage !== undefined && input.usage !== null) {
    if (!hasExactKeys(input.usage, USAGE_KEYS)
      || !Object.values(input.usage).every((value) => Number.isSafeInteger(value) && value >= 0)
      || input.usage.totalTokens !== input.usage.inputTokens + input.usage.outputTokens) {
      invalidResponse();
    }
    usage = Object.freeze({
      inputTokens: input.usage.inputTokens,
      outputTokens: input.usage.outputTokens,
      totalTokens: input.usage.totalTokens,
    });
  }

  return Object.freeze({
    protocol: MODEL_PROVIDER_PROTOCOL,
    providerId,
    modelId,
    content: input.content.trim(),
    finishReason: input.finishReason ?? 'unknown',
    usage,
  });
}

export class ModelProviderError extends Error {
  constructor(code) {
    super('model_provider_' + code);
    this.name = 'ModelProviderError';
    this.code = code;
  }
}

function safeProviderError(error) {
  const code = isRecord(error) && SAFE_PROVIDER_ERROR_CODES.has(error.code)
    ? error.code
    : 'failed';
  return new ModelProviderError(code);
}

/**
 * Executes one explicitly supplied adapter. This module has no default
 * provider, network client, environment access, persistence, or retry loop.
 * The host owns timeout, cancellation, authorization, and spend controls.
 */
export async function invokeModelProvider(adapter, input, { signal } = {}) {
  const descriptor = inspectModelProviderAdapter(adapter);
  if (!descriptor.valid) throw new TypeError('invalid_model_provider_adapter');
  const request = normalizeModelProviderRequest(input);
  if (signal?.aborted === true) throw new ModelProviderError('aborted');

  let rawResponse;
  try {
    rawResponse = await adapter.complete(request, Object.freeze({ signal }));
  } catch (error) {
    throw safeProviderError(error);
  }

  return normalizeModelProviderResponse(rawResponse, descriptor);
}
