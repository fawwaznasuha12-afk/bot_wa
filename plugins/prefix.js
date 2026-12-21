const { getPrefix, setPrefix } = require('../src/lib/settings');

module.exports = {
  name: 'prefix',
  alias: ['setprefix', 'cekprefix'],
  category: 'owner',
  desc: 'Show or change the bot prefix',
  usage: '.prefix | .setprefix !',
  async execute(ctx) {
    const sub = ctx.command.toLowerCase();
    const val = ctx.text.trim();

    if (sub === 'cekprefix' || (!val && sub === 'prefix')) {
      const p = getPrefix();
      return ctx.reply(`Current prefix: *${p}*\n\nChange it (admin): ${p}setprefix <prefix>\nExample: ${p}setprefix !`);
    }

    if (ctx.role !== 'admin') return ctx.reply('Only the owner or an admin can change the prefix.');
    if (!val) return ctx.reply(`Usage: ${getPrefix()}setprefix <prefix>`);
    if (val.length > 3) return ctx.reply('Prefix must be 1–3 characters.');
    setPrefix(val);
    return ctx.reply(`Prefix changed to *${val}*\nExample: ${val}menu`);
  }
};
