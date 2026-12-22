const config = require('../../config');
const { getUser, setUser } = require('./db');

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

async function isGroupAdmin(sock, groupJid, sender) {
  try {
    const meta = await sock.groupMetadata(groupJid);
    const p = meta.participants.find((x) => x.id === sender);
    return Boolean(p?.admin);
  } catch {
    return false;
  }
}

module.exports = { normalizeNumber, isOwner, getRole, hasRole, isGroupAdmin };
