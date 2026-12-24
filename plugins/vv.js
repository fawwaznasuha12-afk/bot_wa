const { downloadMediaSmart, findMedia } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

function extractQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo || msg.message?.imageMessage?.contextInfo || msg.message?.videoMessage?.contextInfo || {};
  return { ctx, quoted: ctx.quotedMessage || {} };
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
    const quotedKey = qctx.stanzaId ? { remoteJid: msg.key?.remoteJid, id: qctx.stanzaId, participant: qctx.participant } : msg.key;

    const candidates = [quoted, msg.message];
    let target = null;
    let type = null;
    for (const candidate of candidates) {
      const found = findMedia(candidate);
      if (found) { target = found.message; type = found.type; break; }
    }
    if (!target || !['image', 'video'].includes(type)) {
      return ctx.reply(box('View Once', [`Reply to a view-once image/video with ${ctx.prefix}vv`]));
    }

    await ctx.react('⏳');
    try {
      const media = await downloadMediaSmart(ctx.sock, { [type === 'image' ? 'imageMessage' : 'videoMessage']: target }, type, quotedKey);
      if (type === 'image') await ctx.send({ image: media, caption: box('View Once', ['Revealed media.']) });
      else await ctx.send({ video: media, caption: box('View Once', ['Revealed media.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      const hint = String(err.message || err).includes('empty media key')
        ? ['Empty media key: this view-once message does not carry a media key.', 'Try resending from another device or ask the sender to resend it.']
        : [err.message];
      await ctx.reply(box('View Once Failed', hint));
    }
  }
};
