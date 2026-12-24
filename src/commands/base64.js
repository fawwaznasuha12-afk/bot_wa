const { box } = require('../lib/ui');

module.exports = {
  name: 'base64',
  alias: ['b64'],
  category: 'tools',
  desc: 'Encode/decode Base64',
  usage: '.base64 enc <text> | .base64 dec <text>',
  async execute(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase();
    const text = ctx.args.slice(1).join(' ');
    if (!['enc', 'encode', 'dec', 'decode'].includes(sub) || !text) {
      return ctx.reply(box('Base64', [`Usage: ${ctx.prefix}base64 enc <text>`, `Usage: ${ctx.prefix}base64 dec <base64>`]));
    }
    try {
      if (sub === 'enc' || sub === 'encode') {
        const out = Buffer.from(text, 'utf8').toString('base64');
        return ctx.reply(box('Base64 Encode', ['```', out, '```']));
      } else {
        const out = Buffer.from(text, 'base64').toString('utf8');
        return ctx.reply(box('Base64 Decode', ['```', out, '```']));
      }
    } catch (err) {
      return ctx.reply(box('Base64 Failed', [err.message]));
    }
  }
};
