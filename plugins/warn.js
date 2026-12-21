const { getGroup, setGroup } = require('../src/lib/groupSettings');
const { box } = require('../src/lib/ui');

const LIMIT = 3;

module.exports = {
  name: 'warn',
  alias: ['warnings', 'delwarn', 'unwarn'],
  category: 'group',
  desc: 'Warn users in group (auto-kick at 3)',
  usage: '.warn @tag [reason] | .warnings @tag | .delwarn @tag',
  groupOnly: true,
  groupAdminOnly: true,
  async execute(ctx) {
    const mentioned = ctx.msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    let target = mentioned[0] || ctx.m.quoted?.key?.participant;
    if (!target && ctx.args[0]) {
      const n = ctx.args[0].replace(/[^0-9]/g, '');
      if (n && n.length > 5) target = n + '@s.whatsapp.net';
    }

    const cmd = ctx.command.toLowerCase();
    const g = getGroup(ctx.from, true);
    g.warns = g.warns || {};

    if (cmd === 'warnings') {
      if (!target) return ctx.reply(box('Warnings', [`Usage: ${ctx.prefix}warnings @tag`]));
      const count = (g.warns[target] || []).length;
      return ctx.sock.sendMessage(ctx.from, { text: box('Warnings', [`User: @${target.replace(/@.*/, '')}`, `Warnings: ${count}/${LIMIT}`]), mentions: [target] }, { quoted: ctx.msg });
    }

    if (cmd === 'delwarn' || cmd === 'unwarn') {
      if (!target) return ctx.reply(box('Delete Warning', [`Usage: ${ctx.prefix}delwarn @tag`]));
      const arr = g.warns[target] || [];
      if (!arr.length) return ctx.reply(box('Delete Warning', [`@${target.replace(/@.*/, '')} has no warnings.`]));
      arr.pop();
      g.warns[target] = arr;
      setGroup(ctx.from, { warns: g.warns });
      return ctx.reply(box('Delete Warning', [`User: @${target.replace(/@.*/, '')}`, `Warnings: ${arr.length}/${LIMIT}`]));
    }

    // warn
    if (!target) return ctx.reply(box('Warn', [`Usage: ${ctx.prefix}warn @tag [reason]`]));
    const reason = ctx.args.filter((a) => !a.includes('@') && !/^\d{6,}$/.test(a.replace(/[^0-9]/g, ''))).join(' ').trim() || 'No reason';
    const arr = g.warns[target] || [];
    arr.push({ reason, by: ctx.sender, at: new Date().toISOString() });
    g.warns[target] = arr;
    setGroup(ctx.from, { warns: g.warns });

    if (arr.length >= LIMIT) {
      // kick
      try {
        const meta = await ctx.sock.groupMetadata(ctx.from);
        const botJid = ctx.sock.user?.id ? ctx.sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
        const bot = meta.participants.find((p) => p.id === botJid);
        if (bot?.admin) {
          await ctx.sock.groupParticipantsUpdate(ctx.from, [target], 'remove');
          g.warns[target] = [];
          setGroup(ctx.from, { warns: g.warns });
          return ctx.sock.sendMessage(ctx.from, { text: box('Warn', [`User: @${target.replace(/@.*/, '')}`, `Warnings: ${LIMIT}/${LIMIT}`, 'Action: removed from group.']), mentions: [target] }, { quoted: ctx.msg });
        }
      } catch {}
      return ctx.sock.sendMessage(ctx.from, { text: box('Warn', [`User: @${target.replace(/@.*/, '')}`, `Warnings: ${arr.length}/${LIMIT}`, 'Limit reached, but I could not remove the user (bot admin required).']), mentions: [target] }, { quoted: ctx.msg });
    }

    return ctx.sock.sendMessage(ctx.from, { text: box('Warn', [`User: @${target.replace(/@.*/, '')}`, `Reason: ${reason}`, `Warnings: ${arr.length}/${LIMIT}`]), mentions: [target] }, { quoted: ctx.msg });
  }
};
