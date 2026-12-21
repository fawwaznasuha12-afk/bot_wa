const { getGroup, setGroup } = require('../src/lib/groupSettings');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'antilink',
  alias: ['antilinkgc'],
  category: 'group',
  desc: 'Enable/disable anti-link in group',
  usage: '.antilink on|off',
  groupOnly: true,
  groupAdminOnly: true,
  async execute(ctx) {
    const sub = (ctx.args[0] || 'status').toLowerCase();
    const g = getGroup(ctx.from, true);
    if (sub === 'status') {
      return ctx.reply(box('Anti-Link', [`Status: ${g.antilink?.on ? 'on' : 'off'}`, '', `Usage: ${ctx.prefix}antilink on|off`]));
    }
    if (!['on', 'off'].includes(sub)) return ctx.reply(box('Anti-Link', [`Usage: ${ctx.prefix}antilink on|off`]));
    g.antilink = g.antilink || { on: false };
    g.antilink.on = sub === 'on';
    setGroup(ctx.from, { antilink: g.antilink });
    await ctx.reply(box('Anti-Link', [`Anti-link: ${sub}`, sub === 'on' ? 'I will delete link messages from non-admins (bot must be admin).' : 'Anti-link disabled.']));
  }
};
