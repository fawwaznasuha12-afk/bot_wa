const { isOwner } = require('../src/lib/permissions');
const { setUser, getUser } = require('../src/lib/db');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'setrole',
  alias: ['role'],
  category: 'owner',
  desc: 'Set a user role (admin/user)',
  usage: '.setrole @tag admin',
  role: 'admin',
  async execute(ctx) {
    const mentioned = ctx.msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    let target = mentioned[0] || ctx.m.quoted?.key?.participant || ctx.m.quoted?.key?.remoteJid;
    const roleArg = (ctx.args.find((a) => ['admin', 'user'].includes(a.toLowerCase())) || '').toLowerCase();

    if (!target && ctx.args[0]) {
      const n = ctx.args[0].replace(/[^0-9]/g, '');
      if (n && n.length > 5) target = n + '@s.whatsapp.net';
    }
    if (!target || !roleArg) return ctx.reply(box('Set Role', [`Usage: ${ctx.prefix}setrole @tag admin`, `Or: ${ctx.prefix}setrole 628xxx user`]));

    if (isOwner(target) && roleArg !== 'admin') {
      return ctx.reply(box('Set Role', ["The owner's role cannot be changed."]));
    }

    const user = getUser(target, {});
    setUser(target, { role: roleArg, name: user.name || '' });
    await ctx.reply(box('Role Updated', [`User: ${target.replace(/@.*/, '')}`, `Role: ${roleArg}`]));
  }
};
