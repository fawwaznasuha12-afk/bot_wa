const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { downloadMediaMessage: downloadMediaFallback, unwrap } = require('../lib/media');
const { box } = require('../lib/ui');
const pino = require('pino');

const logger = pino({ level: 'silent' });

function extractQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo
    || msg.message?.imageMessage?.contextInfo
    || msg.message?.videoMessage?.contextInfo
    || {};
  return { ctx, quoted: ctx.quotedMessage || null };
}

function pickViewOnce(message) {
  const m = unwrap(message);
  for (const [field, type] of [['imageMessage', 'image'], ['videoMessage', 'video']]) {
    if (m[field]) return { message: m[field], type };
  }
  return null;
}

module.exports = {
  name: 'vv',
  alias: ['viewonce', 'reveal'],
  category: 'tools',
  desc: 'Reveal a view-once image/video',
  usage: '.vv (reply to a view-once image/video)',
  async execute(ctx) {
    const msg = ctx.msg;
    const { ctx: qctx, quoted } = extractQuoted(msg);
    if (!quoted) return ctx.reply(box('View Once', [`Reply to a view-once image/video with ${ctx.prefix}vv`]));

    const quotedKey = qctx.stanzaId ? {
      remoteJid: msg.key?.remoteJid,
      id: qctx.stanzaId,
      participant: qctx.participant,
      fromMe: false
    } : null;

    const local = pickViewOnce(quoted);
    if (!local) {
      return ctx.reply(box('View Once', ['The replied message is not a view-once image/video.']));
    }

    await ctx.react('⏳');
    try {
      let media;
      if (local.message.mediaKey) {
        media = await downloadMediaFallback(local.message, local.type);
      } else if (quotedKey) {
        const quotedObj = { key: quotedKey, message: quoted };
        media = await downloadMediaMessage(quotedObj, 'buffer', {}, {
          logger,
          reuploadRequest: (m) => ctx.sock.updateMediaMessage(m)
        });
      } else {
        throw new Error('This view-once message does not contain a media key. Ask the sender to resend it.');
      }

      if (!media) throw new Error('Failed to download the media.');
      if (!Buffer.isBuffer(media)) media = Buffer.from(media);
      if (local.type === 'image') await ctx.send({ image: media, caption: 'View-once image revealed.' });
      else await ctx.send({ video: media, caption: 'View-once video revealed.' });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      const msgText = String(err.message || err);
      const hint = /empty media key|Cannot derive from empty media key/i.test(msgText)
        ? [
            'This view-once message does not contain a media key on this device.',
            'Ask the sender to resend it, or open/reply to the message from the same WhatsApp session that received it.',
          ]
        : [msgText];
      await ctx.reply(box('View Once Failed', hint));
    }
  }
};
