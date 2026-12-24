const { getRole } = require('../src/lib/permissions');
const { getUser } = require('../src/lib/db');
const { box } = require('../src/lib/ui');
const { sendCard } = require('../src/lib/rich');
const { profileSpec } = require('../src/lib/profile-card');

module.exports = {
  name: 'me',
  alias: ['profile', 'myinfo'],
  category: 'main',
  desc: 'Show your profile',
  async execute(ctx) {
    const user = getUser(ctx.sender, { name: ctx.pushName });
    const role = getRole(ctx.sender, ctx.pushName);
    const rows = [
      { label: 'Name', value: user.name || ctx.pushName || '-' },
      { label: 'Number', value: ctx.sender.replace(/@.*/, ''), mono: true },
      { label: 'Role', value: role },
      { label: 'Registered', value: user.createdAt || '-' },
      { label: 'Last seen', value: user.lastSeen || '-' }
    ];
    const text = box('Your Profile', rows.map((r) => `${r.label}: ${r.value}`));
    const caption = `*Your Profile*\nName: ${user.name || ctx.pushName || '-'}\nRole: ${role}`;
    return sendCard(ctx, profileSpec({ title: user.name || ctx.pushName || 'User', badge: String(role).toUpperCase(), rows }), text, { caption });
  }
};
