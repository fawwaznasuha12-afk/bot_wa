const MESSAGE_FIELDS = [
  'conversation',
  'extendedTextMessage',
  'imageMessage',
  'videoMessage',
  'documentMessage',
  'audioMessage',
  'stickerMessage',
  'contactMessage',
  'contactsArrayMessage',
  'locationMessage',
  'liveLocationMessage',
  'reactionMessage',
  'buttonsResponseMessage',
  'listResponseMessage',
  'templateButtonReplyMessage',
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'editedMessage',
  'protocolMessage'
];

function unwrap(message) {
  let m = message || {};
  for (let i = 0; i < 4; i++) {
    if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
    else if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
    else if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
    else if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
    else if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
    else break;
  }
  return m;
}

function getContextInfo(message) {
  const m = unwrap(message);
  for (const field of MESSAGE_FIELDS) {
    if (field === 'conversation') continue;
    const ctx = m[field]?.contextInfo;
    if (ctx) return ctx;
  }
  // fallback: scan every object on the message
  for (const value of Object.values(m)) {
    if (value && typeof value === 'object' && value.contextInfo) return value.contextInfo;
  }
  return null;
}

function getText(msg) {
  const m = unwrap(msg?.message);
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    m.documentWithCaptionMessage?.message?.documentMessage?.caption ||
    m.buttonsResponseMessage?.selectedButtonId ||
    m.listResponseMessage?.singleSelectReply?.selectedRowId ||
    m.templateButtonReplyMessage?.selectedId ||
    ''
  );
}

function getQuoted(msg) {
  const ctx = getContextInfo(msg?.message);
  if (!ctx?.quotedMessage) return null;
  return {
    key: {
      remoteJid: msg.key?.remoteJid,
      id: ctx.stanzaId,
      participant: ctx.participant
    },
    message: ctx.quotedMessage,
    sender: ctx.participant || null
  };
}

function jidToNumber(jid = '') {
  let num = String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
  if (num.startsWith('0')) num = '62' + num.slice(1);
  return num;
}

function pickPhoneJid(...values) {
  for (const v of values) {
    const s = String(v || '');
    if (s.endsWith('@s.whatsapp.net')) return s;
  }
  return '';
}

function serialize(sock, msg) {
  const remote = msg.key.remoteJid || '';
  const remoteAlt = msg.key.remoteJidAlt || '';
  // Always reply to the actual chat JID (better delivery). Use alt fields only for number resolution.
  const from = remote;
  const isGroup = from.endsWith('@g.us') || remoteAlt.endsWith('@g.us');

  const participant = msg.key.participant || msg.participant || '';
  const participantAlt = msg.key.participantAlt || '';
  const senderPn = msg.key.senderPn || msg.key.participantPn || '';
  let sender = isGroup ? (participant || participantAlt || remote) : (remoteAlt.endsWith('@s.whatsapp.net') ? remoteAlt : remote);

  // Resolve a phone-number JID for permissions/owner checks when available.
  let senderNumberJid = pickPhoneJid(senderPn, participantAlt, remoteAlt, sender);
  if (!senderNumberJid && !String(sender).endsWith('@lid')) senderNumberJid = sender;
  if (!senderNumberJid) senderNumberJid = sender;

  const pushName = msg.pushName || '';
  const body = getText(msg).trim();
  const quoted = getQuoted(msg);
  const contextInfo = getContextInfo(msg.message) || {};
  const mentioned = contextInfo.mentionedJid || [];
  const isReply = Boolean(quoted);
  return {
    from,
    isGroup,
    sender,
    senderNumberJid,
    senderNumber: jidToNumber(senderNumberJid),
    pushName,
    body,
    quoted,
    contextInfo,
    mentioned,
    isReply,
    msg
  };
}

module.exports = { getText, getQuoted, getContextInfo, unwrap, serialize, jidToNumber };
