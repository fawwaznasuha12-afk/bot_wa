const axios = require('axios');
const { box } = require('../src/lib/ui');
const { siputzx, extractData } = require('../src/lib/siputzx');

async function fetchBuffer(url) {
  const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000, headers: { 'User-Agent': 'RxNzzz-Bot/2.0 (+siputzx)' } });
  return Buffer.from(res.data);
}

async function tryDownloadApi(url) {
  const candidates = [
    '/api/d/tiktok/v2',
    '/api/d/tiktok',
    '/api/d/savefrom',
    '/api/d/snackvideo',
    '/api/d/facebook',
    '/api/d/igram',
    '/api/d/sssinstagram',
    '/api/d/spotifyv2',
    '/api/d/spotify',
    '/api/d/twitter',
    '/api/d/ssstwiter',
    '/api/d/douyin',
    '/api/d/capcut',
    '/api/d/gdrive'
  ];
  for (const path of candidates) {
    try {
      const res = await siputzx(path, { url }, { cache: false });
      const data = extractData(res);
      if (!data || data.status === false) continue;
      // cari url media di data
      const media = findMediaUrl(data);
      if (media) return { ok: true, media, info: summarize(data), path };
    } catch {}
  }
  return { ok: false, error: 'No downloader API succeeded.' };
}

function findMediaUrl(obj, seen = new Set()) {
  if (!obj || typeof obj !== 'object') return null;
  if (seen.has(obj)) return null;
  seen.add(obj);
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = findMediaUrl(item, seen);
      if (hit) return hit;
    }
    return null;
  }
  // field umum URL media
  for (const k of ['url', 'download', 'downloadUrl', 'play', 'media', 'video', 'audio', 'image', 'images', 'thumbnail']) {
    const v = obj[k];
    if (typeof v === 'string' && /^https?:\/\//i.test(v)) return v;
    if (Array.isArray(v)) {
      for (const item of v) {
        if (typeof item === 'string' && /^https?:\/\//i.test(item)) return item;
        if (item && typeof item === 'object') {
          const hit = findMediaUrl(item, seen);
          if (hit) return hit;
        }
      }
    }
    if (v && typeof v === 'object') {
      const hit = findMediaUrl(v, seen);
      if (hit) return hit;
    }
  }
  return null;
}

function summarize(data) {
  const out = {};
  if (typeof data === 'object') {
    for (const k of ['title', 'author', 'uploader', 'duration', 'viewCount', 'views', 'description', 'platform']) {
      if (data[k] !== undefined) out[k] = data[k];
    }
  }
  return out;
}

module.exports = {
  name: 'dlapi',
  alias: ['dl2', 'apidl'],
  category: 'downloader',
  desc: 'Download media (TikTok/IG/FB/Spotify/Twitter/…) via SiputzX API',
  usage: '.dlapi <url>',
  async execute(ctx) {
    const url = ctx.text.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      return ctx.reply(box('DL API', [`Usage: ${ctx.prefix}dlapi <url>`]));
    }
    await ctx.react('⏳');
    try {
      const res = await tryDownloadApi(url);
      if (!res.ok) throw new Error(res.error || 'Download failed.');
      const buf = await fetchBuffer(res.media);
      const ct = null;
      const lower = res.media.toLowerCase();
      if (/\.(mp4|webm|mov|mkv)(\?|$)/i.test(lower)) {
        await ctx.send({ video: buf, caption: box('DL API', [`${res.info.title || 'Video'}`, res.info.author ? `By: ${res.info.author}` : '']), fileName: 'download.mp4' });
      } else if (/\.(mp3|wav|m4a|aac|ogg)(\?|$)/i.test(lower)) {
        await ctx.send({ audio: buf, mimetype: 'audio/mpeg', fileName: 'download.mp3' });
      } else if (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(lower)) {
        await ctx.send({ image: buf, caption: box('DL API', [res.info.title || 'Image', res.info.author ? `By: ${res.info.author}` : '']) });
      } else {
        await ctx.send({ document: buf, fileName: 'download.bin', mimetype: 'application/octet-stream' });
      }
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('DL API Failed', [err.message]));
    }
  }
};