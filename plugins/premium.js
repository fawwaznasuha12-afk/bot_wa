const { box } = require('../src/lib/ui');
const { addList, delList, listList, getCooldown, setCooldown } = require('../src/lib/access');
const { normalizeNumber } = require('../src/lib/permissions');

function targetNumber(ctx) {
  const mentioned = ctx.m.mentioned || [];
  const raw = mentioned[0] || ctx.m.quoted?.key?.participant || ctx.args[0] || '';
  return normalizeNumber(raw);
}

module.exports = {
  name: 'premium',
  alias: ['prem'],
  category: 'owner',
  desc: 'Manage premium users (skip cooldown) and cooldown settings',
  usage: '.premium add <number|@tag> | .premium del <number> | .premium list | .premium cooldown <on|off> <seconds>',
  role: 'admin',
  async execute(ctx) {
    const sub = (ctx.args[0] || 'list').toLowerCase();
    if (sub === 'list') {
      const list = listList('premium');
      if (!list.length) return ctx.reply(box('Premium', ['No premium users.']));
      return ctx.reply(box('Premium', list.slice(0, 100).map((n, i) => `${i + 1}. ${n}`)));
    }
    if (sub === 'cooldown') {
      const mode = (ctx.args[1] || '').toLowerCase();
      const current = getCooldown();
      if (!['on', 'off'].includes(mode)) {
        return ctx.reply(box('Cooldown', [
          `Status: ${current.on ? 'on' : 'off'}`,
          `Seconds: ${current.seconds}`,
          '',
          `${ctx.prefix}premium cooldown on|off [seconds]`
        ]));
      }
      const seconds = Number(ctx.args[2]);
      const patch = { on: mode === 'on' };
      if (Number.isFinite(seconds) && seconds >= 0) patch.seconds = Math.min(3600, Math.floor(seconds));
      const next = setCooldown(patch);
      return ctx.reply(box('Cooldown', [`Cooldown: ${next.on ? 'on' : 'off'}`, `Seconds: ${next.seconds}`]));
    }
    if (sub === 'add' || sub === 'del' || sub === 'remove') {
      const n = targetNumber(ctx);
      if (!n) return ctx.reply(box('Premium', [`Usage: ${ctx.prefix}premium ${sub} <number|@tag>`]));
      if (sub === 'add') {
        addList('premium', n);
        return ctx.reply(box('Premium', [`Added premium: ${n}`]));
      }
      const removed = delList('premium', n);
      return ctx.reply(box('Premium', [removed ? `Removed premium: ${n}` : `Not premium: ${n}`]));
    }
    return ctx.reply(box('Premium', [
      `${ctx.prefix}premium add <number|@tag>`,
      `${ctx.prefix}premium del <number>`,
      `${ctx.prefix}premium list`,
      `${ctx.prefix}premium cooldown on|off [seconds]`
    ]));
  }
};