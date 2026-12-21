const { getRole } = require('../src/lib/permissions');
const { getUser } = require('../src/lib/db');

module.exports = {
  name: 'me',
  alias: ['profile', 'myinfo'],
  category: 'main',
  desc: 'Show your profile',
  async execute(ctx) {
    const user = getUser(ctx.sender, { name: ctx.pushName });
    const role = getRole(ctx.sender, ctx.pushName);
    const lines = [
      '*Your Profile*',
      `Name: ${user.name || ctx.pushName || '-'}`,
      `Number: ${ctx.sender.replace(/@.*/, '')}`,
      `Role: ${role}`,
      `JID: ${ctx.sender}`,
      `Registered: ${user.createdAt || '-'}`,
      `Last seen: ${user.lastSeen || '-'}`
    ];
    await ctx.reply(lines.join('\n'));
  }
};
