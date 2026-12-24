const { box } = require('../src/lib/ui');
const { siputzx, extractData } = require('../src/lib/siputzx');

module.exports = {
  name: 'websearch',
  alias: ['ws', 'braveseach'],
  category: 'search',
  desc: 'Search the web via Brave Search API (SiputzX)',
  usage: '.websearch <query>',
  async execute(ctx) {
    const q = ctx.text.trim();
    if (!q) return ctx.reply(box('Web Search', [`Usage: ${ctx.prefix}websearch <query>`]));
    await ctx.react('🔎');
    try {
      const res = await siputzx('/api/s/brave', { query: q });
      const data = extractData(res);
      const results = data?.results || [];
      if (!results.length) return ctx.reply(box('Web Search', ['No results found.']));
      const lines = [`Query: ${q}`, `Results: ${data?.metadata?.totalResults || results.length}`, ''];
      results.slice(0, 5).forEach((r, i) => {
        lines.push(`${i + 1}. ${r.title || '(no title)'}`);
        if (r.url) lines.push(`   ${r.url}`);
        if (r.description) lines.push(`   ${String(r.description).slice(0, 150)}`);
      });
      await ctx.react('✅');
      await ctx.reply(box('Web Search', lines));
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Web Search Failed', [err.message, 'Try .search (DuckDuckGo via Playwright).']));
    }
  }
};