const axios = require('axios');
const { TTLMap } = require('./cache');

const BASE_URL = process.env.SIPUTZX_BASE_URL || 'https://api.siputzx.my.id';
const REQUEST_TIMEOUT = Number(process.env.SIPUTZX_TIMEOUT_MS || 30000);
const MAX_RETRIES = Number(process.env.SIPUTZX_MAX_RETRIES || 3);
const RETRY_BASE_MS = Number(process.env.SIPUTZX_RETRY_BASE_MS || 2000);

// Cache GET responses untuk menghemat call API (TTL 5 menit, max 1000 entri).
const getCache = new TTLMap(5 * 60 * 1000, 1000, 60000);

async function siputzx(path, params = {}, opts = {}) {
  const useCache = opts.cache !== false && (opts.method || 'GET') === 'GET';
  const cacheKey = opts.method ? `${opts.method}:${path}:${JSON.stringify(params)}` : `GET:${path}:${JSON.stringify(params)}`;
  if (useCache) {
    const hit = getCache.get(cacheKey);
    if (hit) return hit;
  }

  let lastErr;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const res = await axios.get(`${BASE_URL}${path}`, {
        params,
        timeout: REQUEST_TIMEOUT,
        headers: { 'User-Agent': 'RxNzzz-Bot/2.0 (+siputzx)' },
        maxRedirects: 5
      });
      const data = res.data;
      if (useCache) getCache.set(cacheKey, data);
      return data;
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      // 429 = terlalu banyak permintaan (platform membatasi akses publik).
      if (status === 429 && attempt < MAX_RETRIES - 1) {
        const wait = RETRY_BASE_MS * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function extractData(res) {
  if (!res || typeof res !== 'object') return res;
  if (res.status === false && res.error) throw new Error(res.error || 'API error');
  return res.data ?? res;
}

function invalidateCache() {
  getCache.clear();
}

module.exports = { siputzx, extractData, invalidateCache, BASE_URL };