const { getPrefix, setPrefix } = require('../src/lib/settings');
const { box } = require('../src/lib/ui');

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
      return ctx.reply(box('Prefix', [
        `Current prefix: ${p}`,
        '',
        `Change it: ${p}setprefix <prefix>`,
        `Example: ${p}setprefix !`
      ]));
    }

    if (ctx.role !== 'admin') return ctx.reply(box('Access Denied', ['Only the owner can change the prefix.']));
    if (!val) return ctx.reply(box('Prefix', [`Usage: ${getPrefix()}setprefix <prefix>`]));
    if (val.length > 3) return ctx.reply(box('Prefix', ['Prefix must be 1-3 characters.']));
    setPrefix(val);
    return ctx.reply(box('Prefix Updated', [`New prefix: ${val}`, `Example: ${val}menu`]));
  }
};
