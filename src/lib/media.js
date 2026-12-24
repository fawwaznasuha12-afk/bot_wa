const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

async function streamToBuffer(stream) {
  let buf = Buffer.from([]);
  for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
  return buf;
}

function unwrap(message) {
  let m = message || {};
  for (let i = 0; i < 4; i++) {
    if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
    else if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
    else if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
    else if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
    else if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
    else if (m.editedMessage?.message) m = m.editedMessage.message;
    else break;
  }
  return m;
}

function findMedia(message) {
  const m = unwrap(message);
  for (const [field, type] of [
    ['imageMessage', 'image'],
    ['videoMessage', 'video'],
    ['stickerMessage', 'sticker'],
    ['audioMessage', 'audio'],
    ['documentMessage', 'document']
  ]) {
    if (m[field]) return { message: m[field], type };
  }
  return null;
}

async function downloadMediaMessage(message, type) {
  const media = findMedia(message) ? findMedia(message).message : message;
  if (!media) throw new Error('No media message present.');
  if (!media.mediaKey) throw new Error('Cannot derive from empty media key');
  const stream = await downloadContentFromMessage(media, type);
  return streamToBuffer(stream);
}

/**
 * Download media with recovery for view-once messages sent from phones, where
 * the quoted copy may lack the mediaKey. Tries, in order:
 * 1. the message itself
 * 2. the original message from sock's recent-message cache (by quoted key id)
 * 3. Baileys updateMediaMessage/reupload request
 */
async function downloadMediaSmart(sock, message, type, quotedKey) {
  const media = findMedia(message);
  const target = media ? media.message : message;
  const mediaType = media ? media.type : type;
  if (!target) throw new Error('No media message present.');

  const errors = [];
  const attempt = async (mediaObj, label) => {
    if (!mediaObj) return null;
    try {
      if (!mediaObj.mediaKey) throw new Error('Cannot derive from empty media key');
      return await downloadMediaMessage(mediaObj, mediaType);
    } catch (err) {
      errors.push(`${label}: ${err.message || err}`);
      return null;
    }
  };

  // 1. direct
  let buf = await attempt(target, 'direct');
  if (buf) return buf;

  // 2. original message from cache
  if (sock && typeof sock.getRecentMessage === 'function' && quotedKey?.id) {
    try {
      const original = await sock.getRecentMessage({ remoteJid: quotedKey.remoteJid, id: quotedKey.id });
      const content = original?.message || original;
      const found = findMedia(content);
      buf = await attempt(found ? found.message : content, 'cache');
      if (buf) return buf;
    } catch (err) {
      errors.push(`cache: ${err.message || err}`);
    }
  }

  // 3. ask WhatsApp to re-upload the message
  if (sock && typeof sock.updateMediaMessage === 'function') {
    try {
      const key = quotedKey || message?.key;
      const fakeMsg = { key, message: { [type === 'image' ? 'imageMessage' : type === 'video' ? 'videoMessage' : 'documentMessage']: target } };
      const updated = await sock.updateMediaMessage(fakeMsg);
      const fresh = updated?.message ? (findMedia(updated.message)?.message || updated.message) : null;
      buf = await attempt(fresh, 'reupload');
      if (buf) return buf;
    } catch (err) {
      errors.push(`reupload: ${err.message || err}`);
    }
  }

  throw new Error(errors.join(' | ') || 'Cannot derive from empty media key');
}

function getMediaFromMsg(msg, quotedMsg) {
  // returns { message, type, kind }
  const sources = [
    { m: quotedMsg, prefix: 'quoted' },
    { m: msg, prefix: 'direct' }
  ];
  for (const { m } of sources) {
    if (!m) continue;
    const found = findMedia(m);
    if (found) return { message: found.message, type: found.type, kind: found.type };
  }
  return null;
}

module.exports = { downloadMediaMessage, downloadMediaSmart, getMediaFromMsg, findMedia, unwrap };
