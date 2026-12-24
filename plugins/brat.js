const axios = require('axios');
const { box } = require('../src/lib/ui');

const BASE = process.env.SIPUTZX_BASE_URL || 'https://api.siputzx.my.id';

async function fetchBrat(text, isAnimated, delay = 500) {
  const res = await axios.get(`${BASE}/api/m/brat`, {
    params: { text, isAnimated, delay },
    responseType: 'arraybuffer',
    timeout: Number(process.env.SIPUTZX_TIMEOUT_MS || 30000),
    headers: { 'User-Agent': 'RxNzzz-Bot/2.0 (+siputzx)' }
  });
  const ct = String(res.headers['content-type'] || '');
  const buf = Buffer.from(res.data);
  if (!ct.startsWith('image/')) {
    throw new Error(`API did not return an image (${ct}, ${buf.length} bytes)`);
  }
  return { buf, ct };
}

module.exports = {
  name: 'brat',
  alias: [],
  category: 'tools',
  desc: 'Create a Brat text image (SiputzX API)',
  usage: '.brat <text>',
  async execute(ctx) {
    const text = ctx.text.trim();
    if (!text) return ctx.reply(box('Brat', [`Usage: ${ctx.prefix}brat <text>`]));
    if (text.length > 800) return ctx.reply(box('Brat', ['Text is too long (max 800 characters).']));
    await ctx.react('⏳');
    try {
      const { buf } = await fetchBrat(text, false);
      await ctx.send({ image: buf, caption: box('Brat', ['Done.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Brat Failed', [err.message]));
    }
  }
};
