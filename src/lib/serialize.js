function getText(msg) {
  const m = msg.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    m.buttonsResponseMessage?.selectedButtonId ||
    m.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  );
}

function getQuoted(msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  return ctx?.quotedMessage
    ? { key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage }
    : null;
}

function jidToNumber(jid = '') {
  let num = String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
  if (num.startsWith('0')) num = '62' + num.slice(1);
  return num;
}

function serialize(sock, msg) {
  const remote = msg.key.remoteJid || '';
  const remoteAlt = msg.key.remoteJidAlt || '';
  // Always reply to the actual chat JID (better delivery). Use alt only for number resolution.
  const from = remote;
  const isGroup = from.endsWith('@g.us') || remoteAlt.endsWith('@g.us');

  const participant = msg.key.participant || msg.participant || '';
  const participantAlt = msg.key.participantAlt || '';
  let sender = isGroup ? (participant || participantAlt || remote) : (remoteAlt.endsWith('@s.whatsapp.net') ? remoteAlt : remote);

  // Resolve a phone-number JID for permissions/owner checks when available.
  let senderNumberJid = sender;
  if (String(sender).endsWith('@lid')) {
    if (participantAlt && participantAlt.endsWith('@s.whatsapp.net')) senderNumberJid = participantAlt;
    else if (remoteAlt && remoteAlt.endsWith('@s.whatsapp.net')) senderNumberJid = remoteAlt;
  } else if (remoteAlt && remoteAlt.endsWith('@s.whatsapp.net') && !isGroup) {
    senderNumberJid = remoteAlt;
  }

  const pushName = msg.pushName || '';
  const body = getText(msg).trim();
  const quoted = getQuoted(msg);
  return {
    from,
    isGroup,
    sender,
    senderNumberJid,
    senderNumber: jidToNumber(senderNumberJid),
    pushName,
    body,
    quoted,
    msg
  };
}

module.exports = { getText, serialize, jidToNumber };
