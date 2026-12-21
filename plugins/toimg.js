const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);

module.exports = {
  name: 'toimg',
  alias: ['toimage', 'img'],
  category: 'tools',
  desc: 'Convert a sticker to an image',
  usage: '.toimg (reply to a sticker)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const st = quoted.stickerMessage;
    if (!st) return ctx.reply(box('To Image', [`Reply to a sticker with ${ctx.prefix}toimg`]));

    await ctx.react('⏳');
    try {
      const media = await downloadMediaMessage(st, 'sticker');
      const tmp = path.join('/tmp/opencode', `st_${Date.now()}`);
      const webp = tmp + '.webp';
      const png = tmp + '.png';
      fs.writeFileSync(webp, media);

      if (st.isAnimated) {
        // try ffmpeg for animated sticker -> gif is not supported as image; extract first frame
        try {
          await execFileAsync('ffmpeg', ['-y', '-i', webp, '-vframes', '1', png]);
        } catch (e) {
          // fallback: send as document
          await ctx.send({ document: media, mimetype: 'image/webp', fileName: 'sticker.webp' });
          await ctx.react('✅');
          try { fs.unlinkSync(webp); } catch {}
          return;
        }
      } else {
        await execFileAsync('ffmpeg', ['-y', '-i', webp, png]).catch(async () => {
          // fallback: try without ffmpeg via jimp? Jimp may not support webp; so just send webp as doc
          throw new Error('ffmpeg is required to convert sticker to image.');
        });
      }

      const out = fs.readFileSync(png);
      await ctx.send({ image: out, caption: box('To Image', ['Sticker converted to image.']) });
      await ctx.react('✅');
      try { fs.unlinkSync(webp); fs.unlinkSync(png); } catch {}
    } catch (err) {
      console.error('toimg error:', err);
      await ctx.react('❌');
      await ctx.reply(box('To Image Failed', [err.message, 'Tip: install ffmpeg.']));
    }
  }
};
