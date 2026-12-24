const axios = require('axios');
const { box } = require('../src/lib/ui');

const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024; // 100 MB safety cap

function assertHttpUrl(url) {
  let parsed;
  try {
    parsed = new URL(String(url));
  } catch {
    throw new Error('Invalid URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http/https URLs are allowed.');
  return parsed;
}

async function fetchBuffer(url, headers = {}, maxBytes = MAX_DOWNLOAD_BYTES) {
  assertHttpUrl(url);
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    headers,
    timeout: 60000,
    maxRedirects: 5,
    maxContentLength: maxBytes,
    maxBodyLength: maxBytes
  });
  const buf = Buffer.from(res.data);
  if (buf.length > maxBytes) throw new Error('File is too large to download.');
  return buf;
}

async function tiktokDownload(url) {
  const api = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
  const { data } = await axios.get(api, { timeout: 30000, headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!data || data.code !== 0 || !data.data) throw new Error('Could not fetch TikTok data.');
  const d = data.data;
  const result = { title: d.title || 'TikTok', author: d.author?.nickname || d.author?.unique_id || '-' };
  if (d.images && d.images.length) {
    result.type = 'images';
    result.images = d.images;
    result.audio = d.music ? `https://www.tikwm.com${d.music}` : null;
  } else {
    const videoUrl = d.play ? (d.play.startsWith('http') ? d.play : `https://www.tikwm.com${d.play}`) : null;
    if (!videoUrl) throw new Error('TikTok video URL not found.');
    result.type = 'video';
    result.url = videoUrl;
  }
  return result;
}

async function ytmp3(url) {
  const api = `https://api.vreden.my.id/api/ytmp3?url=${encodeURIComponent(url)}`;
  const { data } = await axios.get(api, { timeout: 60000 });
  const res = data?.result || data?.data;
  const dl = res?.download?.url || res?.download || res?.url;
  if (!dl) throw new Error('Could not fetch YouTube audio.');
  return { url: dl, title: res?.title || res?.metadata?.title || 'YouTube Audio' };
}

async function ytmp4(url) {
  const api = `https://api.vreden.my.id/api/ytmp4?url=${encodeURIComponent(url)}`;
  const { data } = await axios.get(api, { timeout: 60000 });
  const res = data?.result || data?.data;
  const dl = res?.download?.url || res?.download || res?.url;
  if (!dl) throw new Error('Could not fetch YouTube video.');
  return { url: dl, title: res?.title || res?.metadata?.title || 'YouTube Video' };
}

async function genericDownload(url) {
  const head = await axios.head(url, { timeout: 20000, maxRedirects: 5 }).catch(() => null);
  const ct = (head?.headers?.['content-type'] || '').toLowerCase();
  return { url, contentType: ct };
}

module.exports = {
  name: 'dl',
  alias: ['download', 'tiktok', 'tt', 'ytmp3', 'ytmp4', 'yta', 'ytv'],
  category: 'downloader',
  desc: 'Download media (TikTok, YouTube, direct URL)',
  usage: '.dl <url> | .tiktok <url> | .ytmp3 <url> | .ytmp4 <url>',
  async execute(ctx) {
    const url = ctx.text.trim() || (ctx.m.quoted ? (ctx.m.quoted.message?.conversation || ctx.m.quoted.message?.extendedTextMessage?.text || '') : '');
    if (!url || !/^https?:\/\//i.test(url)) {
      return ctx.reply(box('Downloader', [
        `Usage:`,
        `${ctx.prefix}tiktok <url>`,
        `${ctx.prefix}ytmp3 <url>`,
        `${ctx.prefix}ytmp4 <url>`,
        `${ctx.prefix}dl <direct url>`
      ]));
    }

    const cmd = ctx.command;
    await ctx.react('⏳');
    try {
      if (cmd === 'tiktok' || cmd === 'tt' || /tiktok\.com|vt\.tiktok\.com/i.test(url)) {
        const res = await tiktokDownload(url);
        if (res.type === 'images') {
          await ctx.reply(box('TikTok', [`Title: ${res.title}`, `Author: ${res.author}`, `Images: ${res.images.length}`]));
          for (let i = 0; i < Math.min(res.images.length, 10); i++) {
            const buf = await fetchBuffer(res.images[i]);
            await ctx.send({ image: buf, caption: i === 0 ? res.title : undefined });
          }
          if (res.audio) {
            try {
              const abuf = await fetchBuffer(res.audio);
              await ctx.send({ audio: abuf, mimetype: 'audio/mpeg' });
            } catch {}
          }
        } else {
          const buf = await fetchBuffer(res.url, { 'User-Agent': 'Mozilla/5.0' });
          await ctx.send({ video: buf, caption: box('TikTok', [`Title: ${res.title}`, `Author: ${res.author}`]) });
        }
        await ctx.react('✅');
        return;
      }

      if (cmd === 'ytmp3' || cmd === 'yta') {
        const res = await ytmp3(url);
        const buf = await fetchBuffer(res.url);
        await ctx.send({ audio: buf, mimetype: 'audio/mpeg', fileName: (res.title || 'audio') + '.mp3' });
        await ctx.react('✅');
        return;
      }

      if (cmd === 'ytmp4' || cmd === 'ytv' || (/youtube\.com|youtu\.be/i.test(url) && (cmd === 'dl' || cmd === 'download'))) {
        const res = await ytmp4(url);
        const buf = await fetchBuffer(res.url);
        await ctx.send({ video: buf, caption: box('YouTube', [`Title: ${res.title || 'YouTube Video'}`]) });
        await ctx.react('✅');
        return;
      }

      const info = await genericDownload(url);
      const buf = await fetchBuffer(url);
      const ct = info.contentType;
      if (ct.includes('image')) {
        await ctx.send({ image: buf });
      } else if (ct.includes('video')) {
        await ctx.send({ video: buf });
      } else if (ct.includes('audio')) {
        await ctx.send({ audio: buf, mimetype: ct.split(';')[0] || 'audio/mpeg' });
      } else {
        const name = url.split('/').pop()?.split('?')[0] || 'file';
        await ctx.send({ document: buf, fileName: name, mimetype: ct.split(';')[0] || 'application/octet-stream' });
      }
      await ctx.react('✅');
    } catch (err) {
      console.error('downloader error:', err.message);
      await ctx.react('❌');
      await ctx.reply(box('Download Failed', [err.message]));
    }
  }
};
