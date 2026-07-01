/**
 * RECOVERY SERVICE
 *
 * Retry logic, exponential backoff, and graceful fallback for all external calls.
 *
 * Key exports:
 *  - withRetry(fn, maxRetries, baseDelayMs) — automatic retry with exponential backoff
 *  - withFallback(primaryFn, fallbackFn)    — try primary; on error use fallback
 *  - withTimeout(fn, timeoutMs)              — reject if fn doesn't resolve in time
 */

/**
 * Retry an async function with exponential backoff.
 *
 * @param {Function} fn          - Async function to retry; receives attempt number (1-based)
 * @param {number}   maxRetries  - Maximum number of attempts (default 3)
 * @param {number}   baseDelayMs - Initial delay in ms; doubles each retry (default 500)
 * @param {object}   opts
 *   @param {Function} opts.onRetry      - Optional callback(attempt, error, delayMs)
 *   @param {Function} opts.shouldRetry  - Optional predicate(error) → bool (default: always retry)
 * @returns {Promise<*>} Result of fn on success
 * @throws Last error if all retries exhausted
 */
async function withRetry(fn, maxRetries = 3, baseDelayMs = 500, opts = {}) {
  const { onRetry = null, shouldRetry = () => true } = opts;
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;

      if (attempt === maxRetries) break;
      if (!shouldRetry(err)) break;

      const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
      if (onRetry) onRetry(attempt, err, delayMs);
      console.warn(`⚠️ RETRY [attempt ${attempt}/${maxRetries}]: ${err.message} — retrying in ${delayMs}ms`);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

/**
 * Try primaryFn; if it throws, run fallbackFn instead.
 *
 * @param {Function} primaryFn  - Async primary function
 * @param {Function} fallbackFn - Async fallback function(error) → result
 * @param {string}   label      - Label for logging
 * @returns {Promise<*>}
 */
async function withFallback(primaryFn, fallbackFn, label = 'operation') {
  try {
    return await primaryFn();
  } catch (err) {
    console.warn(`⚠️ FALLBACK [${label}]: Primary failed (${err.message}), using fallback`);
    return await fallbackFn(err);
  }
}

/**
 * Run an async function with a timeout.
 *
 * @param {Function} fn         - Async function
 * @param {number}   timeoutMs  - Timeout in milliseconds
 * @param {string}   label      - Label for timeout error message
 * @returns {Promise<*>}
 */
function withTimeout(fn, timeoutMs = 10000, label = 'operation') {
  return Promise.race([
    fn(),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: ${label} exceeded ${timeoutMs}ms`)), timeoutMs)
    )
  ]);
}

/**
 * Wrapped Groq call with 3 retries and exponential backoff.
 * @param {Function} groqFn - Async function that calls Groq API
 * @returns {Promise<*>}
 */
async function withGroqRetry(groqFn) {
  return withRetry(groqFn, 3, 800, {
    onRetry: (attempt, err) => {
      console.warn(`🔄 GROQ RETRY [${attempt}/3]: ${err.message}`);
    },
    shouldRetry: (err) => {
      // Retry on rate limits and server errors; not on auth errors
      const msg = err.message || '';
      if (msg.includes('401') || msg.includes('403')) return false;
      return true;
    }
  });
}

/**
 * Weaviate vector retrieval with BM25 fallback.
 *
 * @param {Function} vectorFn - Primary vector retrieval function
 * @param {Function} bm25Fn   - BM25 fallback retrieval function
 * @returns {Promise<Array>}
 */
async function withVectorFallback(vectorFn, bm25Fn) {
  return withFallback(
    vectorFn,
    async (err) => {
      console.warn(`🔄 VECTOR→BM25 FALLBACK: ${err.message}`);
      return bm25Fn();
    },
    'vector-retrieval'
  );
}

/**
 * Reranker with original-ranking fallback.
 *
 * @param {Function} rerankerFn    - Primary reranking function → { results, metrics }
 * @param {Array}    originalResults - Original ranked results to use as fallback
 * @returns {Promise<{ results: Array, metrics: object }>}
 */
async function withRerankerFallback(rerankerFn, originalResults = []) {
  return withFallback(
    rerankerFn,
    async (err) => {
      console.warn(`🔄 RERANKER FALLBACK: Using original ranking (${err.message})`);
      return {
        results: originalResults,
        metrics: { fallback: true, error: err.message }
      };
    },
    'reranker'
  );
}

/**
 * Memory retrieval — continue with empty results on failure.
 *
 * @param {Function} memoryFn - Async memory retrieval function
 * @returns {Promise<Array>} Retrieved memories or []
 */
async function withMemoryFallback(memoryFn) {
  return withFallback(
    memoryFn,
    async (err) => {
      console.warn(`🔄 MEMORY FALLBACK: Continuing without memories (${err.message})`);
      return [];
    },
    'memory-retrieval'
  );
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = {
  withRetry,
  withFallback,
  withTimeout,
  withGroqRetry,
  withVectorFallback,
  withRerankerFallback,
  withMemoryFallback
};
