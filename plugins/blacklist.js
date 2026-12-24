const { box } = require('../src/lib/ui');
const { addList, delList, listList } = require('../src/lib/access');
const { normalizeNumber } = require('../src/lib/permissions');

function targetNumber(ctx) {
  const mentioned = ctx.m.mentioned || [];
  const raw = mentioned[0] || ctx.m.quoted?.key?.participant || ctx.args[0] || '';
  return normalizeNumber(raw);
}

module.exports = {
  name: 'blacklist',
  alias: ['bl'],
  category: 'owner',
  desc: 'Block/unblock users from using the bot',
  usage: '.blacklist add <number|@tag> | .blacklist del <number> | .blacklist list',
  role: 'admin',
  async execute(ctx) {
    const sub = (ctx.args[0] || 'list').toLowerCase();
    if (sub === 'list') {
      const list = listList('blacklist');
      if (!list.length) return ctx.reply(box('Blacklist', ['No blacklisted users.']));
      return ctx.reply(box('Blacklist', list.slice(0, 100).map((n, i) => `${i + 1}. ${n}`)));
    }
    if (sub === 'add' || sub === 'del' || sub === 'remove') {
      const n = targetNumber(ctx);
      if (!n) return ctx.reply(box('Blacklist', [`Usage: ${ctx.prefix}blacklist ${sub} <number|@tag>`]));
      if (sub === 'add') {
        addList('blacklist', n);
        return ctx.reply(box('Blacklist', [`Blocked: ${n}`]));
      }
      const removed = delList('blacklist', n);
      return ctx.reply(box('Blacklist', [removed ? `Unblocked: ${n}` : `Not in blacklist: ${n}`]));
    }
    return ctx.reply(box('Blacklist', [
      `${ctx.prefix}blacklist add <number|@tag>`,
      `${ctx.prefix}blacklist del <number>`,
      `${ctx.prefix}blacklist list`
    ]));
  }
};