const { setAfk, getAfk, clearAfk } = require('../src/lib/afk');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'afk',
  alias: ['back'],
  category: 'main',
  desc: 'Set AFK status',
  usage: '.afk [reason]',
  async execute(ctx) {
    if (ctx.command === 'back') {
      clearAfk(ctx.senderNumberJid || ctx.sender);
      return ctx.reply(box('AFK', ['AFK status removed.']));
    }
    const reason = ctx.text.trim() || 'AFK';
    setAfk(ctx.senderNumberJid || ctx.sender, { reason, since: Date.now(), name: ctx.pushName || '' });
    await ctx.reply(box('AFK', [`${ctx.pushName || 'You'} are now AFK.`, `Reason: ${reason}`]));
  }
};
