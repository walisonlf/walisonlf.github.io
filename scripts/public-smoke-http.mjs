const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Run asynchronous work with bounded concurrency and preserve input order.
 *
 * @template T, R
 * @param {readonly T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R> | R} mapper
 * @returns {Promise<R[]>}
 */
export async function mapWithConcurrency(items, limit, mapper) {
  if (!Array.isArray(items)) throw new TypeError('invalid_items');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20) {
    throw new TypeError('invalid_concurrency_limit');
  }
  if (typeof mapper !== 'function') throw new TypeError('invalid_mapper');

  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Fetch a URL with bounded retries for transient HTTP or transport failures.
 * When requestOptions is a function, it is called for every attempt (useful
 * for creating a fresh AbortSignal.timeout for each network request).
 *
 * @param {string | URL} url
 * @param {RequestInit | ((attempt: number) => RequestInit)} [requestOptions]
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   attempts?: number,
 *   baseDelayMs?: number,
 *   maxDelayMs?: number,
 *   retryStatuses?: number[],
 *   sleep?: (ms: number) => Promise<void>
 * }} [configuration]
 * @returns {Promise<Response>}
 */
export async function fetchWithRetry(url, requestOptions = {}, configuration = {}) {
  const fetchImpl = configuration.fetchImpl ?? globalThis.fetch;
  const attempts = configuration.attempts ?? 3;
  const baseDelayMs = configuration.baseDelayMs ?? 400;
  const maxDelayMs = configuration.maxDelayMs ?? 5000;
  const retryStatuses = configuration.retryStatuses ?? [...RETRYABLE_HTTP_STATUSES];
  const wait = configuration.sleep ?? sleep;

  if (typeof fetchImpl !== 'function'
    || !Number.isSafeInteger(attempts) || attempts < 1 || attempts > 10
    || !Number.isSafeInteger(baseDelayMs) || baseDelayMs < 0 || baseDelayMs > 5000
    || !Number.isSafeInteger(maxDelayMs) || maxDelayMs < baseDelayMs || maxDelayMs > 30000
    || !Array.isArray(retryStatuses) || retryStatuses.some((status) => !Number.isInteger(status) || status < 100 || status > 599)
    || typeof wait !== 'function') {
    throw new TypeError('invalid_retry_configuration');
  }

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const options = typeof requestOptions === 'function'
        ? requestOptions(attempt)
        : requestOptions;
      const response = await fetchImpl(url, options);
      if (!retryStatuses.includes(response.status) || attempt === attempts) {
        return response;
      }
      try {
        await response.body?.cancel();
      } catch {
        // Releasing a transient response is best-effort.
      }
    } catch (error) {
      if (attempt === attempts) throw error;
    }

    await wait(Math.min(baseDelayMs * (2 ** (attempt - 1)), maxDelayMs));
  }

  throw new Error('public_smoke_request_failed');
}
