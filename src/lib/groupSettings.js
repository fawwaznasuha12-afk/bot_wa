const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'groups.json');
const def = { groups: {} };

function getGroup(jid, create = false) {
  const db = read(FILE, def);
  if (!db.groups[jid]) {
    const fresh = { welcome: { on: false, text: '' }, antilink: { on: false }, warns: {} };
    if (create) {
      db.groups[jid] = fresh;
      write(FILE, db);
    }
    return fresh;
  }
  const g = db.groups[jid];
  g.welcome = g.welcome || { on: false, text: '' };
  g.antilink = g.antilink || { on: false };
  g.warns = g.warns || {};
  return g;
}

function setGroup(jid, patch) {
  const db = read(FILE, def);
  const g = db.groups[jid] || { welcome: { on: false, text: '' }, antilink: { on: false }, warns: {} };
  db.groups[jid] = { ...g, ...patch };
  write(FILE, db);
  return db.groups[jid];
}

function getDb() { return read(FILE, def); }
function saveDb(db) { return write(FILE, db); }

module.exports = { FILE, getGroup, setGroup, getDb, saveDb };
