const { box } = require('../src/lib/ui');
const { runScraper, formatResult } = require('../src/lib/scraperRunner');
const axios = require('axios');

module.exports = {
  name: 'ttdl',
  alias: ['tiktokdl'],
  category: 'downloader',
  desc: 'TikTok downloader (scraper)',
  usage: '.ttdl <url>',
  async execute(ctx) {
    const url = ctx.text.trim();
    if (!url) return ctx.reply(box('TikTok DL', [`Usage: ${ctx.prefix}ttdl <url>`]));
    await ctx.react('⏳');
    const res = await runScraper('tiktokdownloader', url, { timeoutMs: 180000 });
    if (!res.ok) { await ctx.react('❌'); return ctx.reply(box('TikTok DL Failed', [res.error || 'Failed'])); }
    const data = res.data || {};
    try {
      if (data.contentType === 'video' && data.video?.[0]?.url) {
        const v = data.video.find(x => !x.watermark) || data.video[0];
        const buf = (await axios.get(v.url, { responseType: 'arraybuffer', timeout: 60000 })).data;
        await ctx.send({ video: Buffer.from(buf), caption: box('TikTok DL', [`Title: ${data.title || '-'}`, `Author: ${data.author?.username ? '@'+data.author.username : '-'}`]) });
        await ctx.react('✅'); return;
      }
      if (data.contentType === 'photo' && Array.isArray(data.images)) {
        await ctx.reply(box('TikTok DL', [`Title: ${data.title || '-'}`, `Images: ${data.images.length}`]));
        for (const img of data.images.slice(0, 10)) {
          const media = img.url || img;
          const buf = (await axios.get(media, { responseType: 'arraybuffer', timeout: 60000 })).data;
          await ctx.send({ image: Buffer.from(buf) });
        }
        await ctx.react('✅'); return;
      }
    } catch (e) {
      // fallback to text
    }
    await ctx.react('✅');
    await ctx.reply(box('TikTok DL', [formatResult(data)]));
  }
};
