const { chromium } = require('playwright');

async function webSearch(query, limit = 5) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    locale: 'en-US'
  });
  const page = await context.newPage();
  try {
    const url = `https://duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1000);
    const results = await page.evaluate((max) => {
      const out = [];
      const items = document.querySelectorAll('.result');
      for (const el of items) {
        const a = el.querySelector('.result__a');
        const snippet = el.querySelector('.result__snippet');
        if (!a) continue;
        const title = (a.textContent || '').trim();
        let href = a.getAttribute('href') || '';
        try {
          const u = new URL(href, 'https://duckduckgo.com');
          const uddg = u.searchParams.get('uddg');
          if (uddg) href = uddg;
        } catch {}
        const desc = (snippet?.textContent || '').trim();
        if (title && href) out.push({ title, href, desc });
        if (out.length >= max) break;
      }
      return out;
    }, limit);
    return results;
  } finally {
    await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
}

module.exports = {
  name: 'search',
  alias: ['web', 'g'],
  category: 'search',
  desc: 'Search the web (Playwright + DuckDuckGo)',
  usage: '.search <query>',
  async execute(ctx) {
    const q = ctx.text.trim();
    if (!q) return ctx.reply(`Usage: ${ctx.prefix}search <query>`);
    await ctx.react('🔎');
    try {
      const results = await webSearch(q, 5);
      if (!results.length) {
        await ctx.react('❌');
        return ctx.reply('No results found.');
      }
      let out = `*Web Search*\n${q}\n\n`;
      results.forEach((r, i) => {
        out += `${i + 1}. ${r.title}\n${r.href}\n`;
        if (r.desc) out += `${r.desc.slice(0, 180)}\n`;
        out += '\n';
      });
      await ctx.react('✅');
      await ctx.reply(out.trim());
    } catch (err) {
      console.error('search error:', err.message);
      await ctx.react('❌');
      await ctx.reply(`Search failed: ${err.message}\nMake sure Playwright Chromium is installed: npx playwright install chromium`);
    }
  },
  _webSearch: webSearch
};
