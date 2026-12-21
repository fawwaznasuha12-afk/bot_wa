const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

async function downloadMediaMessage(message, type) {
  const stream = await downloadContentFromMessage(message, type);
  let buf = Buffer.from([]);
  for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
  return buf;
}

function getMediaFromMsg(msg, quotedMsg) {
  // returns { message, type, kind }
  const sources = [
    { m: quotedMsg, prefix: 'quoted' },
    { m: msg, prefix: 'direct' }
  ];
  for (const { m } of sources) {
    if (!m) continue;
    if (m.imageMessage) return { message: m.imageMessage, type: 'image', kind: 'image' };
    if (m.videoMessage) return { message: m.videoMessage, type: 'video', kind: 'video' };
    if (m.stickerMessage) return { message: m.stickerMessage, type: 'sticker', kind: 'sticker' };
    if (m.audioMessage) return { message: m.audioMessage, type: 'audio', kind: 'audio' };
    if (m.documentMessage) return { message: m.documentMessage, type: 'document', kind: 'document' };
  }
  return null;
}

module.exports = { downloadMediaMessage, getMediaFromMsg };
