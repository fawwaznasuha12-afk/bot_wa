const { box } = require('../src/lib/ui');

module.exports = {
  name: 'gcinfo',
  alias: ['groupinfo'],
  category: 'group',
  desc: 'Show group information',
  usage: '.gcinfo',
  groupOnly: true,
  async execute(ctx) {
    try {
      const meta = await ctx.sock.groupMetadata(ctx.from);
      const admins = meta.participants.filter((p) => p.admin);
      const owner = meta.owner || meta.subjectOwner || '-';
      const lines = [
        `Name: ${meta.subject}`,
        `ID: ${meta.id}`,
        `Members: ${meta.participants.length}`,
        `Admins: ${admins.length}`,
        `Owner: ${String(owner).replace(/@.*/, '')}`,
        `Created: ${meta.creation ? new Date(meta.creation * 1000).toISOString().slice(0, 10) : '-'}`,
        `Restrict: ${meta.restrict ? 'yes' : 'no'}`,
        `Announce: ${meta.announce ? 'yes' : 'no'}`,
        '',
        'Description:',
        (meta.desc || '-').slice(0, 500)
      ];
      await ctx.reply(box('Group Info', lines));
    } catch (err) {
      await ctx.reply(box('Group Info Failed', [err.message]));
    }
  }
};
