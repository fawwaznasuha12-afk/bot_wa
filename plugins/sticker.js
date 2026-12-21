const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'sticker',
  alias: ['s', 'stiker'],
  category: 'tools',
  desc: 'Convert image/video to sticker (reply or send with caption)',
  usage: '.sticker (reply to image/video)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const direct = ctx.msg.message || {};
    const img = quoted.imageMessage || direct.imageMessage;
    const vid = quoted.videoMessage || direct.videoMessage;
    const target = img || vid;
    const type = img ? 'image' : (vid ? 'video' : null);

    if (!target || !type) {
      return ctx.reply(box('Sticker', [`Reply to an image/video with ${ctx.prefix}sticker`, `Or send an image/video with caption ${ctx.prefix}sticker`]));
    }

    if (type === 'video') {
      const seconds = target.seconds || 0;
      if (seconds > 15) return ctx.reply(box('Sticker', ['Video is too long.', 'Max duration: 15 seconds.']));
    }

    await ctx.react('⏳');
    try {
      const media = await downloadMediaMessage(target, type);
      const sticker = new Sticker(media, {
        pack: 'RxNzzz',
        author: ctx.pushName || 'RxNzzz',
        type: StickerTypes.FULL,
        quality: 60
      });
      const out = await sticker.toBuffer();
      await ctx.send({ sticker: out });
      await ctx.react('✅');
    } catch (err) {
      console.error('sticker error:', err);
      await ctx.react('❌');
      await ctx.reply(box('Sticker Failed', [err.message, 'Tip: ffmpeg must be installed for video stickers.']));
    }
  }
};
