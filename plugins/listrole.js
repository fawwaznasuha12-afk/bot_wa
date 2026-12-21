const { listUsers } = require('../src/lib/db');

module.exports = {
  name: 'listrole',
  alias: ['roles'],
  category: 'owner',
  desc: 'List users by role',
  usage: '.listrole admin',
  role: 'admin',
  async execute(ctx) {
    const filter = (ctx.args[0] || '').toLowerCase();
    let users = listUsers();
    if (filter) users = users.filter((u) => (u.role || 'user') === filter);
    if (!users.length) return ctx.reply('No users found.');
    users.sort((a, b) => (a.role || '').localeCompare(b.role || ''));
    const lines = users.slice(0, 100).map((u, i) => `${i + 1}. ${u.name || '-'} (${(u.jid || '').replace(/@.*/, '')}) — ${u.role || 'user'}`);
    await ctx.reply(`*Roles*${filter ? ` (${filter})` : ''}\n\n${lines.join('\n')}`);
  }
};
