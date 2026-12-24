const axios = require('axios');
const { box } = require('../src/lib/ui');

const BASE = process.env.SIPUTZX_BASE_URL || 'https://api.siputzx.my.id';

module.exports = {
  name: 'bratvid',
  alias: ['bratanim'],
  category: 'tools',
  desc: 'Create an animated Brat GIF (SiputzX API)',
  usage: '.bratvid <text>',
  async execute(ctx) {
    const text = ctx.text.trim();
    if (!text) return ctx.reply(box('Brat Video', [`Usage: ${ctx.prefix}bratvid <text>`]));
    if (text.length > 800) return ctx.reply(box('Brat Video', ['Text is too long (max 800 characters).']));
    await ctx.react('⏳');
    try {
      const res = await axios.get(`${BASE}/api/m/brat`, {
        params: { text, isAnimated: true, delay: 500 },
        responseType: 'arraybuffer',
        timeout: Number(process.env.SIPUTZX_TIMEOUT_MS || 45000),
        headers: { 'User-Agent': 'RxNzzz-Bot/2.0 (+siputzx)' }
      });
      const ct = String(res.headers['content-type'] || '');
      const buf = Buffer.from(res.data);
      if (!ct.startsWith('image/')) throw new Error(`API did not return a GIF (${ct}, ${buf.length} bytes)`);
      await ctx.send({ video: buf, gifPlayback: true, caption: box('Brat Video', ['Done.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Brat Video Failed', [err.message]));
    }
  }
};
