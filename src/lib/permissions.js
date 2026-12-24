const config = require('../../config');
const { getUser, setUser } = require('./db');
const { getGroupMetadata } = require('./groupMeta');

function normalizeNumber(jidOrNumber = '') {
  let num = String(jidOrNumber || '').replace(/@.*/, '').replace(/[^0-9]/g, '');
  // common local format: 08xxxx -> 628xxxx
  if (num.startsWith('0')) num = '62' + num.slice(1);
  return num;
}

function isOwner(sender) {
  const num = normalizeNumber(sender);
  return (config.ownerNumber || []).map(normalizeNumber).includes(num);
}

function getRole(sender, pushName = '') {
  if (isOwner(sender)) {
    const u = getUser(sender, { role: 'admin', name: pushName });
    if (u.role !== 'admin') setUser(sender, { role: 'admin' });
    return 'admin';
  }
  const u = getUser(sender, { role: config.defaultRole || 'user', name: pushName });
  return u.role || 'user';
}

function hasRole(sender, required, pushName = '') {
  const role = getRole(sender, pushName);
  if (required === 'user') return true;
  if (required === 'admin') return role === 'admin';
  return false;
}

function jidVariants(sender) {
  const s = String(sender || '');
  const out = new Set([s, s.split(':')[0]]);
  if (s.endsWith('@lid')) {
    // LID digits are not a phone number: do not derive a whatsapp.net JID from them.
    return [...out].filter(Boolean);
  }
  const num = normalizeNumber(s);
  if (num) {
    out.add(`${num}@s.whatsapp.net`);
    out.add(`${num}@lid`);
  }
  return [...out].filter(Boolean);
}

function findParticipant(meta, sender) {
  const variants = jidVariants(sender);
  return (meta.participants || []).find((p) => {
    const ids = [p.id, p.phoneNumber, p.jid].filter(Boolean);
    return ids.some((id) => variants.includes(String(id).split(':')[0]) || variants.includes(String(id)));
  });
}

async function isGroupAdmin(sock, groupJid, sender) {
  try {
    const meta = await getGroupMetadata(sock, groupJid);
    const p = findParticipant(meta, sender);
    return Boolean(p?.admin);
  } catch {
    return false;
  }
}

module.exports = { normalizeNumber, isOwner, getRole, hasRole, isGroupAdmin, findParticipant, jidVariants };
