const { box } = require('../src/lib/ui');
const { runScraper, formatResult } = require('../src/lib/scraperRunner');

module.exports = {
  name: 'igdl',
  alias: ['ig', 'instagram'],
  category: 'downloader',
  desc: 'Instagram downloader (scraper)',
  usage: '.igdl <url>',
  async execute(ctx) {
    const url = ctx.text.trim();
    if (!url) return ctx.reply(box('IGDL', [`Usage: ${ctx.prefix}igdl <url>`]));
    await ctx.react('⏳');
    const res = await runScraper('igdl', url, { timeoutMs: 180000 });
    if (!res.ok) { await ctx.react('❌'); return ctx.reply(box('IGDL Failed', [res.error || 'Failed'])); }
    await ctx.react('✅');
    await ctx.reply(box('IGDL', [formatResult(res.data)]));
  }
};
