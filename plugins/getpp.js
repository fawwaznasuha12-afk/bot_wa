const { box } = require('../src/lib/ui');

module.exports = {
  name: 'getpp',
  alias: ['pp', 'avatar'],
  category: 'tools',
  desc: 'Get profile picture (user or group)',
  usage: '.getpp [@tag|number|group]',
  async execute(ctx) {
    let target = ctx.m.quoted?.key?.participant || ctx.m.quoted?.key?.remoteJid;
    const mentioned = ctx.msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (!target && mentioned.length) target = mentioned[0];
    const arg = (ctx.args[0] || '').toLowerCase();

    if (arg === 'group' || arg === 'gc') target = ctx.from;
    else if (!target && arg) {
      const n = arg.replace(/[^0-9]/g, '');
      if (n) target = n + '@s.whatsapp.net';
    }
    if (!target) target = ctx.isGroup ? ctx.from : ctx.sender;

    await ctx.react('⏳');
    try {
      const url = await ctx.sock.profilePictureUrl(target, 'image');
      await ctx.send({ image: { url }, caption: box('Profile Picture', [`Target: ${target.replace(/@.*/, '')}`, `URL: ${url}`]) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('Profile Picture', ['No profile picture found or it is private.']));
    }
  }
};
