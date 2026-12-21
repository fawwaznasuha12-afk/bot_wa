const fs = require('fs');
const path = require('path');
const { box } = require('../src/lib/ui');
const { listScrapers, runScraper, formatResult } = require('../src/lib/scraperRunner');

function usage(prefix) {
  return box('Scraper', [
    `Usage:`,
    `${prefix}sc list`,
    `${prefix}sc <name> <input>`,
    '',
    `Examples:`,
    `${prefix}sc tt https://vt.tiktok.com/...`,
    `${prefix}sc igdl https://instagram.com/reel/...`,
    `${prefix}sc ytdl https://youtu.be/...`,
    `${prefix}sc spotsearch dandelions`,
    `${prefix}sc spotdl https://open.spotify.com/track/...`,
    `${prefix}sc githubstalk username`,
    `${prefix}sc newspaper hello world`,
    '',
    'Tip: use .scrapers to see all available files.'
  ]);
}

module.exports = {
  name: 'sc',
  alias: ['scrape', 'scraper'],
  category: 'tools',
  desc: 'Run a scraper from the scrapers folder',
  usage: '.sc <name> <input>',
  async execute(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase();
    if (!sub || sub === 'help') return ctx.reply(usage(ctx.prefix));

    if (sub === 'list') {
      const files = listScrapers();
      if (!files.length) return ctx.reply(box('Scrapers', ['No scrapers found.']));
      const lines = files.map((f, i) => `${i + 1}. ${f.replace(/\.js$/, '')}`);
      lines.push('');
      lines.push(`Total: ${files.length}`);
      lines.push(`Run: ${ctx.prefix}sc <name> <input>`);
      return ctx.reply(box('Scrapers', lines));
    }

    const name = ctx.args[0];
    const input = ctx.args.slice(1);
    const inputText = input.join(' ').trim();
    if (!inputText) {
      return ctx.reply(box('Scraper', [
        `Missing input for: ${name}`,
        '',
        `Usage: ${ctx.prefix}sc ${name} <input>`,
        `List: ${ctx.prefix}sc list`
      ]));
    }

    await ctx.react('⏳');
    try {
      const res = await runScraper(name, inputText, { timeoutMs: 120000 });
      if (!res.ok) {
        await ctx.react('❌');
        return ctx.reply(box('Scraper Failed', [`Scraper: ${res.file || name}`, '', res.error || 'Unknown error']));
      }

      // if scraper produced a media file (e.g. newspaper video)
      if (res.type === 'file' && res.mediaPath && fs.existsSync(res.mediaPath)) {
        const buf = fs.readFileSync(res.mediaPath);
        if (res.mediaType === 'video') {
          await ctx.send({ video: buf, caption: box('Scraper', [`Scraper: ${res.file}`, 'Done.']) });
        } else if (res.mediaType === 'image') {
          await ctx.send({ image: buf, caption: box('Scraper', [`Scraper: ${res.file}`, 'Done.']) });
        } else {
          await ctx.send({ document: buf, fileName: path.basename(res.mediaPath) });
        }
        try { fs.unlinkSync(res.mediaPath); } catch {}
        await ctx.react('✅');
        return;
      }

      const formatted = formatResult(res.data);
      await ctx.react('✅');
      await ctx.reply(box(`Scraper: ${res.file}`, [formatted]));
    } catch (err) {
      console.error('sc error:', err);
      await ctx.react('❌');
      await ctx.reply(box('Scraper Failed', [err.message]));
    }
  }
};
