const fs = require('fs');
const { box } = require('../src/lib/ui');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');

const FONT_CANDIDATES = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
];
let fontFamily = 'sans-serif';
for (const f of FONT_CANDIDATES) {
  if (fs.existsSync(f)) {
    try {
      const key = GlobalFonts.registerFromPath(f, 'IQCFont');
      if (key) { fontFamily = 'IQCFont'; break; }
    } catch {}
  }
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text).split(/\n/);
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        if (ctx.measureText(word).width > maxWidth) {
          // pecah kata yang sangat panjang
          let chunk = '';
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function renderIqc({ text, name }) {
  const width = 1080;
  const fontSize = 46;
  const lineHeight = 62;
  const pad = 70;
  const tmp = createCanvas(10, 10);
  const measure = tmp.getContext('2d');
  measure.font = `${fontSize}px "${fontFamily}"`;
  const maxTextWidth = width - pad * 2;
  const lines = wrapText(measure, text, maxTextWidth).slice(0, 20);
  const headerHeight = 150;
  const footerHeight = 110;
  const height = Math.max(420, pad + headerHeight + lines.length * lineHeight + footerHeight + pad);

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // card
  const cardPad = 34;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, cardPad, cardPad, width - cardPad * 2, height - cardPad * 2, 28);
  ctx.fill();

  // accent bar
  ctx.fillStyle = '#22c55e';
  roundRect(ctx, pad, pad, 12, height - pad * 2, 6);
  ctx.fill();

  // quote text
  ctx.fillStyle = '#0f172a';
  ctx.font = `${fontSize}px "${fontFamily}"`;
  ctx.textBaseline = 'top';
  let y = pad + 30;
  for (const line of lines) {
    ctx.fillText(line, pad + 40, y);
    y += lineHeight;
  }

  // footer
  const footerY = height - pad - 30;
  ctx.fillStyle = '#64748b';
  ctx.font = `28px "${fontFamily}"`;
  ctx.fillText(`- ${name}`, pad + 40, footerY - 34);
  ctx.font = `22px "${fontFamily}"`;
  ctx.fillText(new Date().toLocaleString('id-ID'), pad + 40, footerY);

  return canvas.toBuffer('image/png');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

module.exports = {
  name: 'iqc',
  alias: ['qcard', 'quote'],
  category: 'tools',
  desc: 'Create a quote card (IQC-style text image)',
  usage: '.iqc <text> | reply to a message with .iqc',
  async execute(ctx) {
    let text = ctx.text.trim();
    if (!text && ctx.m.quoted) {
      const q = ctx.m.quoted.message || {};
      text = q.conversation || q.extendedTextMessage?.text || q.imageMessage?.caption || q.videoMessage?.caption || '';
    }
    if (!text) return ctx.reply(box('IQC', [`Usage: ${ctx.prefix}iqc <text>`]));
    if (text.length > 1200) text = text.slice(0, 1200);
    await ctx.react('⏳');
    try {
      const img = renderIqc({ text, name: ctx.pushName || 'User' });
      await ctx.send({ image: img, caption: box('IQC', ['Done.']) });
      await ctx.react('✅');
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('IQC Failed', [err.message]));
    }
  }
};
