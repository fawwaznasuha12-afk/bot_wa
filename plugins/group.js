const { box } = require('../src/lib/ui');

module.exports = {
  name: 'group',
  alias: ['grup'],
  category: 'group',
  desc: 'Group tools (admin)',
  usage: '.group <action> [args]',
  groupOnly: true,
  groupAdminOnly: true,
  async execute(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase();
    const argText = ctx.args.slice(1).join(' ').trim();
    const { sock, from, msg } = ctx;
    const meta = await sock.groupMetadata(from);
    const participants = meta.participants || [];
    const botJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
    const botIsAdmin = participants.some((p) => p.id === botJid && p.admin);

    const needBotAdmin = ['kick', 'add', 'promote', 'demote', 'open', 'close', 'revoke', 'setname', 'setdesc'];
    if (needBotAdmin.includes(sub) && !botIsAdmin) {
      return ctx.reply(box('Bot Permission', ['I need to be a group admin to do that.']));
    }

    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const quotedParticipant = ctx.m.quoted?.key?.participant;
    const targetsFromMention = mentioned.length ? mentioned : (quotedParticipant ? [quotedParticipant] : []);
    const numberTarget = argText.replace(/[^0-9]/g, '');
    const targetJid = targetsFromMention[0] || (numberTarget ? numberTarget + '@s.whatsapp.net' : null);

    switch (sub) {
      case 'open':
        await sock.groupSettingUpdate(from, 'not_announcement');
        return ctx.reply(box('Group', ['Group opened.', 'Everyone can send messages.']));
      case 'close':
        await sock.groupSettingUpdate(from, 'announcement');
        return ctx.reply(box('Group', ['Group closed.', 'Only admins can send messages.']));
      case 'tagall': {
        const text = argText || 'Everyone';
        const mentions = participants.map((p) => p.id);
        let out = `╭─❀─〔 Tag All 〕─────────\n│  ${text}\n│\n`;
        for (const p of participants) out += `│  @${p.id.split('@')[0]}\n`;
        out += '╰────────────────────────────❀';
        return sock.sendMessage(from, { text: out, mentions }, { quoted: msg });
      }
      case 'hidetag': {
        const text = argText;
        if (!text) return ctx.reply(box('Group', [`Usage: ${ctx.prefix}group hidetag <message>`]));
        const mentions = participants.map((p) => p.id);
        return sock.sendMessage(from, { text, mentions }, { quoted: msg });
      }
      case 'kick':
        if (!targetJid) return ctx.reply(box('Group', ['Tag, reply to, or provide the number of the target.']));
        await sock.groupParticipantsUpdate(from, [targetJid], 'remove');
        return sock.sendMessage(from, { text: box('Group', [`Removed: @${targetJid.split('@')[0]}`]), mentions: [targetJid] }, { quoted: msg });
      case 'add':
        if (!numberTarget) return ctx.reply(box('Group', [`Usage: ${ctx.prefix}group add 628xxxxxxxxxx`]));
        await sock.groupParticipantsUpdate(from, [numberTarget + '@s.whatsapp.net'], 'add');
        return ctx.reply(box('Group', [`Add request sent to ${numberTarget}.`]));
      case 'promote':
        if (!targetJid) return ctx.reply(box('Group', ['Tag or reply to the target.']));
        await sock.groupParticipantsUpdate(from, [targetJid], 'promote');
        return sock.sendMessage(from, { text: box('Group', [`Promoted: @${targetJid.split('@')[0]}`]), mentions: [targetJid] }, { quoted: msg });
      case 'demote':
        if (!targetJid) return ctx.reply(box('Group', ['Tag or reply to the target.']));
        await sock.groupParticipantsUpdate(from, [targetJid], 'demote');
        return sock.sendMessage(from, { text: box('Group', [`Demoted: @${targetJid.split('@')[0]}`]), mentions: [targetJid] }, { quoted: msg });
      case 'link': {
        const code = await sock.groupInviteCode(from);
        return ctx.reply(box('Group Link', [`https://chat.whatsapp.com/${code}`]));
      }
      case 'revoke':
        await sock.groupRevokeInvite(from);
        return ctx.reply(box('Group', ['Invite link reset.']));
      case 'setname':
        if (!argText) return ctx.reply(box('Group', ['Provide a new group name.']));
        await sock.groupUpdateSubject(from, argText);
        return ctx.reply(box('Group', ['Group name updated.']));
      case 'setdesc':
        if (!argText) return ctx.reply(box('Group', ['Provide a new group description.']));
        await sock.groupUpdateDescription(from, argText);
        return ctx.reply(box('Group', ['Group description updated.']));
      default:
        return ctx.reply(box('Group Tools', [
          `${ctx.prefix}group open / close`,
          `${ctx.prefix}group tagall [text]`,
          `${ctx.prefix}group hidetag <text>`,
          `${ctx.prefix}group kick @tag`,
          `${ctx.prefix}group add <number>`,
          `${ctx.prefix}group promote @tag`,
          `${ctx.prefix}group demote @tag`,
          `${ctx.prefix}group link`,
          `${ctx.prefix}group revoke`,
          `${ctx.prefix}group setname <name>`,
          `${ctx.prefix}group setdesc <text>`
        ]));
    }
  }
};
