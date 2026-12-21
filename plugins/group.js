module.exports = {
  name: 'group',
  alias: ['grup'],
  category: 'group',
  desc: 'Manage group: open/close/tagall/hidetag/kick/add/promote/demote/link/revoke/setname/setdesc',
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
    if (needBotAdmin.includes(sub) && !botIsAdmin) return ctx.reply('I need to be a group admin to do that.');

    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const quotedParticipant = ctx.m.quoted?.key?.participant;
    const targetsFromMention = mentioned.length ? mentioned : (quotedParticipant ? [quotedParticipant] : []);
    const numberTarget = argText.replace(/[^0-9]/g, '');
    const targetJid = targetsFromMention[0] || (numberTarget ? numberTarget + '@s.whatsapp.net' : null);

    switch (sub) {
      case 'open':
        await sock.groupSettingUpdate(from, 'not_announcement');
        return ctx.reply('Group opened. Everyone can send messages.');
      case 'close':
        await sock.groupSettingUpdate(from, 'announcement');
        return ctx.reply('Group closed. Only admins can send messages.');
      case 'tagall': {
        const text = argText || 'Everyone';
        const mentions = participants.map((p) => p.id);
        let out = `*${text}*\n\n`;
        for (const p of participants) out += `@${p.id.split('@')[0]}\n`;
        return sock.sendMessage(from, { text: out.trim(), mentions }, { quoted: msg });
      }
      case 'hidetag': {
        const text = argText;
        if (!text) return ctx.reply(`Usage: ${ctx.prefix}group hidetag <message>`);
        const mentions = participants.map((p) => p.id);
        return sock.sendMessage(from, { text, mentions }, { quoted: msg });
      }
      case 'kick':
        if (!targetJid) return ctx.reply('Tag, reply to, or provide the number of the target.');
        await sock.groupParticipantsUpdate(from, [targetJid], 'remove');
        return sock.sendMessage(from, { text: `Removed @${targetJid.split('@')[0]}.`, mentions: [targetJid] }, { quoted: msg });
      case 'add':
        if (!numberTarget) return ctx.reply(`Usage: ${ctx.prefix}group add 628xxxxxxxxxx`);
        await sock.groupParticipantsUpdate(from, [numberTarget + '@s.whatsapp.net'], 'add');
        return ctx.reply(`Add request sent to ${numberTarget}.`);
      case 'promote':
        if (!targetJid) return ctx.reply('Tag or reply to the target.');
        await sock.groupParticipantsUpdate(from, [targetJid], 'promote');
        return sock.sendMessage(from, { text: `Promoted @${targetJid.split('@')[0]} to admin.`, mentions: [targetJid] }, { quoted: msg });
      case 'demote':
        if (!targetJid) return ctx.reply('Tag or reply to the target.');
        await sock.groupParticipantsUpdate(from, [targetJid], 'demote');
        return sock.sendMessage(from, { text: `Removed admin from @${targetJid.split('@')[0]}.`, mentions: [targetJid] }, { quoted: msg });
      case 'link': {
        const code = await sock.groupInviteCode(from);
        return ctx.reply(`Group link:\nhttps://chat.whatsapp.com/${code}`);
      }
      case 'revoke':
        await sock.groupRevokeInvite(from);
        return ctx.reply('Group invite link reset.');
      case 'setname':
        if (!argText) return ctx.reply('Provide a new group name.');
        await sock.groupUpdateSubject(from, argText);
        return ctx.reply('Group name updated.');
      case 'setdesc':
        if (!argText) return ctx.reply('Provide a new group description.');
        await sock.groupUpdateDescription(from, argText);
        return ctx.reply('Group description updated.');
      default:
        return ctx.reply(
          `*Group Tools*\n` +
          `${ctx.prefix}group open / close\n` +
          `${ctx.prefix}group tagall [text]\n` +
          `${ctx.prefix}group hidetag <text>\n` +
          `${ctx.prefix}group kick @tag\n` +
          `${ctx.prefix}group add <number>\n` +
          `${ctx.prefix}group promote @tag\n` +
          `${ctx.prefix}group demote @tag\n` +
          `${ctx.prefix}group link\n` +
          `${ctx.prefix}group revoke\n` +
          `${ctx.prefix}group setname <name>\n` +
          `${ctx.prefix}group setdesc <text>`
        );
    }
  }
};
