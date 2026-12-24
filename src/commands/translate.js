const axios = require('axios');
const { box } = require('../lib/ui');

module.exports = {
  name: 'tr',
  alias: ['translate'],
  category: 'tools',
  desc: 'Translate text',
  usage: '.tr <lang> <text> (reply supported)',
  async execute(ctx) {
    let lang = (ctx.args[0] || '').toLowerCase();
    let text = ctx.args.slice(1).join(' ').trim();

    // if replying and only lang given
    if ((!text || !lang) && ctx.m.quoted) {
      const q = ctx.m.quoted.message || {};
      const qt = q.conversation || q.extendedTextMessage?.text || q.imageMessage?.caption || q.videoMessage?.caption || '';
      if (!text && qt) { text = qt; }
      if (!lang) lang = 'en';
    }

    // if only text provided, default to en
    if (lang && !text && lang.length > 3) {
      text = lang;
      lang = 'en';
    }

    if (!lang || !text) return ctx.reply(box('Translate', [`Usage: ${ctx.prefix}tr <lang> <text>`, `Example: ${ctx.prefix}tr en halo dunia`, `Reply to a message: ${ctx.prefix}tr en`]));

    await ctx.react('🔎');
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(lang)}&dt=t&q=${encodeURIComponent(text)}`;
      const { data } = await axios.get(url, { timeout: 20000, headers: { 'User-Agent': 'Mozilla/5.0' } });
      const translated = (data?.[0] || []).map((x) => x[0]).join('');
      const detected = data?.[2] || 'auto';
      if (!translated) throw new Error('No translation returned.');
      await ctx.react('✅');
      await ctx.reply(box('Translate', [`From: ${detected}`, `To: ${lang}`, '', '```', translated, '```']));
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Translate Failed', [err.message]));
    }
  }
};
