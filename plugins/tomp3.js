const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { downloadMediaMessage } = require('../src/lib/media');
const { box } = require('../src/lib/ui');

const execFileAsync = promisify(execFile);

module.exports = {
  name: 'tomp3',
  alias: ['toaudio', 'mp3'],
  category: 'tools',
  desc: 'Convert a video to MP3 audio',
  usage: '.tomp3 (reply to a video)',
  async execute(ctx) {
    const quoted = ctx.m.quoted?.message || {};
    const direct = ctx.msg.message || {};
    const vid = quoted.videoMessage || direct.videoMessage;
    if (!vid) return ctx.reply(box('To MP3', [`Reply to a video with ${ctx.prefix}tomp3`]));

    await ctx.react('⏳');
    const tmp = path.join('/tmp/opencode', `aud_${Date.now()}`);
    const src = tmp + '.mp4';
    const out = tmp + '.mp3';
    try {
      const media = await downloadMediaMessage(vid, 'video');
      fs.writeFileSync(src, media);
      await execFileAsync('ffmpeg', ['-y', '-i', src, '-vn', '-ab', '128k', '-ar', '44100', out]);
      const audio = fs.readFileSync(out);
      await ctx.send({ audio, mimetype: 'audio/mpeg', fileName: 'audio.mp3' });
      await ctx.react('✅');
    } catch (err) {
      console.error('tomp3 error:', err);
      await ctx.react('❌');
      await ctx.reply(box('To MP3 Failed', [err.message, 'Tip: ffmpeg must be installed.']));
    } finally {
      try { fs.unlinkSync(src); } catch {}
      try { fs.unlinkSync(out); } catch {}
    }
  }
};
