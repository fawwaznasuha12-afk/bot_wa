const { getRole } = require('../src/lib/permissions');
const { getUser } = require('../src/lib/db');

module.exports = {
  name: 'userinfo',
  alias: ['info', 'cekuser'],
  category: 'main',
  desc: 'Show info for a user (reply/tag/number)',
  usage: '.userinfo 628xxx',
  async execute(ctx) {
    let target = ctx.m.quoted?.key?.participant || ctx.m.quoted?.key?.remoteJid;
    if (!target && ctx.msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      target = ctx.msg.message.extendedTextMessage.contextInfo.mentionedJid[0];
    }
    if (!target && ctx.args[0]) {
      const n = ctx.args[0].replace(/[^0-9]/g, '');
      if (n) target = n + '@s.whatsapp.net';
    }
    if (!target) target = ctx.sender;

    const user = getUser(target, {});
    const role = getRole(target, user.name || '');
    const lines = [
      '*User Info*',
      `Name: ${user.name || '-'}`,
      `Number: ${target.replace(/@.*/, '')}`,
      `Role: ${role}`,
      `JID: ${target}`,
      `Registered: ${user.createdAt || '-'}`,
      `Last seen: ${user.lastSeen || '-'}`
    ];
    await ctx.reply(lines.join('\n'));
  }
};
