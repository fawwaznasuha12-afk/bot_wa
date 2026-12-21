const { box } = require('../src/lib/ui');

module.exports = {
  name: 'del',
  alias: ['delete'],
  category: 'tools',
  desc: 'Delete a replied message',
  usage: '.del (reply to a message)',
  async execute(ctx) {
    const quoted = ctx.m.quoted;
    if (!quoted) return ctx.reply(box('Delete', [`Reply to the message you want to delete with ${ctx.prefix}del`]));

    const key = {
      remoteJid: ctx.from,
      id: quoted.key.id,
      participant: quoted.key.participant || (ctx.isGroup ? quoted.key.participant : undefined),
      fromMe: quoted.key.fromMe
    };

    try {
      // If deleting someone else's message in group, bot needs admin
      if (ctx.isGroup && !quoted.key.fromMe) {
        const meta = await ctx.sock.groupMetadata(ctx.from);
        const botJid = ctx.sock.user?.id ? ctx.sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
        const bot = meta.participants.find((p) => p.id === botJid);
        if (!bot?.admin) return ctx.reply(box('Delete', ['I need to be a group admin to delete others\' messages.']));
      }
      await ctx.sock.sendMessage(ctx.from, { delete: key });
      await ctx.react('✅');
    } catch (err) {
      await ctx.reply(box('Delete Failed', [err.message]));
    }
  }
};
