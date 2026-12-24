const { getRole } = require('../lib/permissions');
const { getUser } = require('../lib/db');
const { box } = require('../lib/ui');

module.exports = {
  name: 'userinfo',
  alias: ['info', 'cekuser'],
  category: 'main',
  desc: 'Show info for a user (reply/tag/number)',
  usage: '.userinfo 628xxx',
  async execute(ctx) {
    let target = ctx.m.quoted?.key?.participant || ctx.m.quoted?.key?.remoteJid;
    const mentioned = ctx.m.mentioned || (ctx.m.msg?.contextInfo?.mentionedJid) || [];
    if (!target && mentioned.length) target = mentioned[0];
    if (!target && ctx.args[0]) {
      let n = ctx.args[0].replace(/[^0-9]/g, '');
      if (n.startsWith('0')) n = '62' + n.slice(1);
      if (n) target = n + '@s.whatsapp.net';
    }
    if (!target) target = ctx.sender;

    const user = getUser(target, {});
    const role = getRole(target, user.name || '');
    return ctx.reply(box('User Info', [
      `Name: ${user.name || '-'}`,
      `Number: ${target.replace(/@.*/, '')}`,
      `Role: ${role}`,
      `Registered: ${user.createdAt || '-'}`,
      `Last seen: ${user.lastSeen || '-'}`
    ]));
  }
};
