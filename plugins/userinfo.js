const { getRole } = require('../src/lib/permissions');
const { getUser } = require('../src/lib/db');
const { box } = require('../src/lib/ui');
const { sendCard } = require('../src/lib/rich');
const { profileSpec } = require('../src/lib/profile-card');

module.exports = {
  name: 'userinfo',
  alias: ['info', 'cekuser'],
  category: 'main',
  desc: 'Show info for a user (reply/tag/number)',
  usage: '.userinfo 628xxx',
  async execute(ctx) {
    let target = ctx.m.quoted?.key?.participant || ctx.m.quoted?.key?.remoteJid;
    if (!target && ctx.m.mentioned?.length) {
      target = ctx.m.mentioned[0];
    }
    if (!target && ctx.args[0]) {
      const n = ctx.args[0].replace(/[^0-9]/g, '');
      if (n) target = n + '@s.whatsapp.net';
    }
    if (!target) target = ctx.sender;

    const user = getUser(target, {});
    const role = getRole(target, user.name || '');
    const rows = [
      { label: 'Name', value: user.name || '-' },
      { label: 'Number', value: target.replace(/@.*/, ''), mono: true },
      { label: 'Role', value: role },
      { label: 'Registered', value: user.createdAt || '-' },
      { label: 'Last seen', value: user.lastSeen || '-' }
    ];
    const text = box('User Info', rows.map((r) => `${r.label}: ${r.value}`));
    const caption = `*User Info*\nName: ${user.name || '-'}\nRole: ${role}`;
    return sendCard(ctx, profileSpec({ title: user.name || target.replace(/@.*/, ''), badge: String(role).toUpperCase(), rows }), text, { caption });
  }
};
