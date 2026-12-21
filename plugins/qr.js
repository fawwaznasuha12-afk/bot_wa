const QRCode = require('qrcode');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'qr',
  alias: ['qrcode'],
  category: 'tools',
  desc: 'Generate a QR code from text',
  usage: '.qr <text>',
  async execute(ctx) {
    const text = ctx.text.trim();
    if (!text) return ctx.reply(box('QR Code', [`Usage: ${ctx.prefix}qr <text or URL>`]));
    await ctx.react('⏳');
    try {
      const buf = await QRCode.toBuffer(text, { type: 'png', width: 512, margin: 2 });
      await ctx.send({ image: buf, caption: box('QR Code', ['QR generated.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('QR Code Failed', [err.message]));
    }
  }
};
