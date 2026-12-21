const fs = require('fs');
const path = require('path');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'scrapers',
  alias: ['scraperlist'],
  category: 'owner',
  desc: 'List included scrapers from KumpulanScraper',
  usage: '.scrapers',
  async execute(ctx) {
    const dir = path.join(__dirname, '../scrapers');
    if (!fs.existsSync(dir)) return ctx.reply(box('Scrapers', ['No scrapers folder found.']));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
    if (!files.length) return ctx.reply(box('Scrapers', ['No scraper files found.']));
    const lines = files.map((f, i) => `${i + 1}. ${f}`);
    lines.push('');
    lines.push(`Total: ${files.length}`);
    lines.push('Source: github.com/XZEERH/KumpulanScraper');
    await ctx.reply(box('Scrapers', lines));
  }
};
