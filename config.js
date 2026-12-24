function normalizeNum(v) {
  let n = String(v || '').replace(/[^0-9]/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  return n;
}
function parseOwnerNumbers(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(normalizeNum).filter(Boolean);
  return String(value)
    .split(/[,\s]+/)
    .map(normalizeNum)
    .filter(Boolean);
}

module.exports = {
  botName: process.env.BOT_NAME || 'RxNzzz',
  ownerName: process.env.OWNER_NAME || 'Owner',
  // Set OWNER_NUMBER in Railway/host env (international format, e.g. 62xxxxxxxxxx). Never hardcode in the public repo.
  ownerNumber: parseOwnerNumbers(process.env.OWNER_NUMBER),
  prefix: process.env.BOT_PREFIX || '.',
  sessionName: process.env.SESSION_NAME || 'session',
  store: {
    name: process.env.STORE_NAME || 'RxNzzz Store',
    note: process.env.STORE_NOTE || 'Orders are handled in private chat.'
  },
  // default role for new users: 'user' | 'admin'
  defaultRole: process.env.DEFAULT_ROLE || 'user'
};

