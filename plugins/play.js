const { box } = require('../src/lib/ui');

module.exports = {
  name: 'play',
  alias: ['song'],
  category: 'downloader',
  desc: 'Search and get a YouTube audio link (use .ytmp3 to download)',
  usage: '.play <query>',
  async execute(ctx) {
    const q = ctx.text.trim();
    if (!q) return ctx.reply(box('Play', [`Usage: ${ctx.prefix}play <query>`]));
    await ctx.react('🔎');
    try {
      // Use web search plugin's approach via playwright is heavy; use a lightweight API fallback
      const axios = require('axios');
      const { data } = await axios.get(`https://api.vreden.my.id/api/ytplay?query=${encodeURIComponent(q)}`, { timeout: 30000 });
      const res = data?.result || data?.data;
      const title = res?.title || res?.metadata?.title || q;
      const url = res?.url || res?.metadata?.url || res?.source;
      const audio = res?.download?.url || res?.download;
      if (!url && !audio) return ctx.reply(box('Play', ['No results found.']));
      const lines = [`Title: ${title}`];
      if (url) lines.push(`URL: ${url}`);
      lines.push('');
      if (audio) {
        lines.push('Sending audio...');
        await ctx.reply(box('Play', lines));
        // download audio
        const bufRes = await axios.get(audio, { responseType: 'arraybuffer', timeout: 60000 });
        await ctx.send({ audio: Buffer.from(bufRes.data), mimetype: 'audio/mpeg', fileName: `${title}.mp3` });
      } else {
        lines.push(`Download: ${ctx.prefix}ytmp3 ${url}`);
        await ctx.reply(box('Play', lines));
      }
      await ctx.react('✅');
    } catch (err) {
      console.error('play error:', err.message);
      await ctx.react('❌');
      await ctx.reply(box('Play Failed', [err.message, `You can also try: ${ctx.prefix}search ${q}`]));
    }
  }
};
