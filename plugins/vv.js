const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'vv',
  alias: ['viewonce', 'reveal'],
  category: 'tools',
  desc: 'Reveal a view-once image/video',
  usage: '.vv (reply to a view-once message)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const viewOnce = quoted.viewOnceMessageV2?.message || quoted.viewOnceMessage?.message || quoted.viewOnceMessageV2Extension?.message;
    const inner = viewOnce || quoted;
    const img = inner.imageMessage;
    const vid = inner.videoMessage;
    const target = img || vid;
    const type = img ? 'image' : (vid ? 'video' : null);
    if (!target || !type) return ctx.reply(box('View Once', [`Reply to a view-once image/video with ${ctx.prefix}vv`]));

    await ctx.react('⏳');
    try {
      const media = await downloadMediaMessage(target, type);
      if (type === 'image') await ctx.send({ image: media, caption: box('View Once', ['Revealed media.']) });
      else await ctx.send({ video: media, caption: box('View Once', ['Revealed media.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('View Once Failed', [err.message]));
    }
  }
};
