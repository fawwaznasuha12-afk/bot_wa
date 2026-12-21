const path = require('path');
const fs = require('fs');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'newspaper',
  alias: ['news', 'typography'],
  category: 'tools',
  desc: 'Render text into a newspaper typography video',
  usage: '.newspaper <text>',
  async execute(ctx) {
    const text = ctx.text.trim();
    if (!text) return ctx.reply(box('Newspaper Typography', [`Usage: ${ctx.prefix}newspaper <text>`, '', 'Example:', `${ctx.prefix}newspaper Focus on yourself.`]));
    if (text.length > 500) return ctx.reply(box('Newspaper Typography', ['Text is too long. Max 500 characters.']));

    await ctx.react('⏳');
    await ctx.reply(box('Newspaper Typography', ['Rendering video...', 'This may take a minute.']));

    const out = path.join('/tmp/opencode', `newspaper_${Date.now()}.mp4`);
    try {
      const mod = require('../scrapers/canvas-newspapperTypography.js');
      const fn = mod.generateVideo || mod.default || mod;
      if (typeof fn !== 'function') throw new Error('Scraper export not found (generateVideo).');

      const result = await fn(text, {
        output: out,
        onStatus: (msg) => console.log('[newspaper]', msg)
      });

      const file = (result && result.output) ? result.output : out;
      if (!fs.existsSync(file)) throw new Error('Output file was not created.');
      const buf = fs.readFileSync(file);
      await ctx.send({ video: buf, caption: box('Newspaper Typography', ['Done.']), mimetype: 'video/mp4' });
      await ctx.react('✅');
      try { fs.unlinkSync(file); } catch {}
    } catch (err) {
      console.error('newspaper error:', err);
      await ctx.react('❌');
      await ctx.reply(box('Newspaper Typography Failed', [err.message, '', 'Make sure ffmpeg and @napi-rs/canvas are installed.']));
      try { if (fs.existsSync(out)) fs.unlinkSync(out); } catch {}
    }
  }
};
