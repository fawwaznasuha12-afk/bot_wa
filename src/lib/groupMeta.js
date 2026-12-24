const { TTLMap } = require('./cache');

const cache = new TTLMap(60000, 500, 60000);

async function getGroupMetadata(sock, jid, opts = {}) {
  if (!jid) throw new Error('group jid required');
  if (!opts.force) {
    const hit = cache.get(jid);
    if (hit) return hit;
  }
  const meta = await sock.groupMetadata(jid);
  if (meta) cache.set(jid, meta);
  return meta;
}

function invalidateGroupMetadata(jid) {
  if (jid) cache.delete(jid);
  else cache.clear();
}

module.exports = { getGroupMetadata, invalidateGroupMetadata };
