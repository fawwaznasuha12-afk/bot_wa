const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { downloadMediaMessage: downloadMediaFallback, unwrap } = require('../lib/media');
const { box } = require('../lib/ui');
const pino = require('pino');

const logger = pino({ level: 'silent' });

function pickViewOnce(message) {
  const m = unwrap(message);
  for (const [field, type] of [['imageMessage', 'image'], ['videoMessage', 'video']]) {
    if (m[field]) return { message: m[field], type, field };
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
    const quoted = ctx.m.quoted;
    const quotedMsg = quoted?.message || null;

    // Also allow direct caption on the view-once message itself (rare)
    const candidate = quotedMsg || ctx.msg.message;
    const local = pickViewOnce(candidate);
    if (!local) {
      return ctx.reply(box('View Once', [`Reply to a view-once image/video with ${ctx.prefix}vv`]));
    }

    const quotedKey = quoted?.key?.id ? {
      remoteJid: quoted.key.remoteJid || ctx.from,
      id: quoted.key.id,
      participant: quoted.key.participant || quoted.sender || undefined,
      fromMe: false
    } : null;

    await ctx.react('⏳');
    try {
      let media;

      // 1) Direct download when media key is present
      if (local.message?.mediaKey) {
        try {
          media = await downloadMediaFallback(local.message, local.type);
        } catch (_) {
          media = null;
        }
      }

      // 2) Reupload request via Baileys (works when quoted stub has no media key)
      if (!media && quotedKey) {
        const quotedObj = { key: quotedKey, message: quotedMsg || candidate };
        try {
          media = await downloadMediaMessage(quotedObj, 'buffer', {}, {
            logger,
            reuploadRequest: (m) => ctx.sock.updateMediaMessage(m)
          });
        } catch (_) {
          media = null;
        }
      }

      // 3) Try updateMediaMessage then plain download
      if (!media && quotedKey && typeof ctx.sock.updateMediaMessage === 'function') {
        try {
          const quotedObj = { key: quotedKey, message: quotedMsg || candidate };
          const updated = await ctx.sock.updateMediaMessage(quotedObj);
          const updatedMsg = updated?.message || updated;
          const found = pickViewOnce(updatedMsg);
          if (found?.message?.mediaKey) {
            media = await downloadMediaFallback(found.message, found.type);
          }
        } catch (_) {
          media = null;
        }
      }

      if (!media) {
        throw new Error('This view-once message does not contain a media key on this session. Ask the sender to resend it, or make sure the bot received the message while it was online.');
      }

      if (!Buffer.isBuffer(media)) media = Buffer.from(media);
      const caption = local.type === 'image' ? 'View-once image revealed.' : 'View-once video revealed.';
      if (local.type === 'image') await ctx.send({ image: media, caption });
      else await ctx.send({ video: media, caption, mimetype: local.message?.mimetype || 'video/mp4' });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('View Once Failed', [String(err.message || err)]));
    }
  }
};
