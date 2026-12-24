const axios = require('axios');

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

/**
 * GET with retry/backoff for 429 (Too Many Requests) and transient 5xx errors.
 * Honours the Retry-After header when present.
 */
async function getWithRetry(url, config = {}, opts = {}) {
  const retries = Number(opts.retries ?? 3);
  const baseDelay = Number(opts.baseDelay ?? 1500);
  const maxDelay = Number(opts.maxDelay ?? 15000);
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await axios.get(url, config);
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      const retryable = status === 429 || (status >= 500 && status < 600) || err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
      if (!retryable || attempt === retries) break;
      const retryAfter = Number(err.response?.headers?.['retry-after']);
      const wait = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(maxDelay, retryAfter * 1000)
        : Math.min(maxDelay, baseDelay * Math.pow(2, attempt));
      await sleep(wait);
    }
  }
  throw lastErr;
}

module.exports = { getWithRetry, sleep };
