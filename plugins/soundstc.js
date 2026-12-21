const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'soundstc',
  alias: ['vs', 'videosticker'],
  category: 'tools',
  desc: 'Convert a video to an animated sticker (video sticker)',
  usage: '.soundstc (reply to a video)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const direct = ctx.msg.message || {};
    const vid = quoted.videoMessage || direct.videoMessage;
    if (!vid) {
      return ctx.reply(box('Sound Sticker', [
        `Reply to a video with ${ctx.prefix}soundstc`,
        'Max duration: 15 seconds.'
      ]));
    }
    const seconds = vid.seconds || 0;
    if (seconds > 15) {
      return ctx.reply(box('Sound Sticker', ['Video is too long.', 'Max duration: 15 seconds.']));
    }

    await ctx.react('⏳');
    try {
      const media = await downloadMediaMessage(vid, 'video');
      const sticker = new Sticker(media, {
        pack: 'RxNzzz',
        author: ctx.pushName || 'RxNzzz',
        type: StickerTypes.FULL,
        quality: 50
      });
      const out = await sticker.toBuffer();
      await ctx.send({ sticker: out });
      await ctx.react('✅');
    } catch (err) {
      console.error('soundstc error:', err);
      await ctx.react('❌');
      await ctx.reply(box('Sound Sticker Failed', [
        err.message,
        '',
        'Note: ffmpeg must be installed on the server.',
        'WhatsApp stickers are animated WebP (no audio track).'
      ]));
    }
  }
};
