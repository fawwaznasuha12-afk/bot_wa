const { box } = require('../src/lib/ui');

function parseDuration(s) {
  const m = String(s || '').trim().match(/^(\d+)\s*(s|m|h|d)$/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
  return n * mult;
}

function fmtMs(ms) {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

module.exports = {
  name: 'remind',
  alias: ['reminder', 'timer'],
  category: 'tools',
  desc: 'Set a reminder',
  usage: '.remind 10m Take a break',
  async execute(ctx) {
    const timeStr = (ctx.args[0] || '').toLowerCase();
    const message = ctx.args.slice(1).join(' ').trim();
    const ms = parseDuration(timeStr);

    if (!ms || !message) {
      return ctx.reply(box('Reminder', [
        `Usage: ${ctx.prefix}remind <time> <message>`,
        'Examples:',
        `${ctx.prefix}remind 10m Take a break`,
        `${ctx.prefix}remind 2h Check the server`,
        `${ctx.prefix}remind 1d Pay the bill`,
        '',
        'Units: s, m, h, d'
      ]));
    }
    if (ms < 5000) return ctx.reply(box('Reminder', ['Minimum time is 5 seconds.']));
    if (ms > 7 * 24 * 3600000) return ctx.reply(box('Reminder', ['Maximum time is 7 days.']));

    await ctx.reply(box('Reminder Set', [`In: ${fmtMs(ms)}`, `Message: ${message}`]));

    setTimeout(async () => {
      try {
        await ctx.sock.sendMessage(ctx.from, {
          text: box('Reminder', [`Time's up.`, '', message]),
          mentions: [ctx.sender]
        }, { quoted: ctx.msg });
      } catch (err) {
        console.error('reminder error:', err.message);
      }
    }, ms);
  }
};
