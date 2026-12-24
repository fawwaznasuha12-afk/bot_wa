const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'groups.json');
const def = { groups: {} };

function defaults() {
  return {
    welcome: { on: false, text: '' },
    goodbye: { on: false, text: '' },
    antilink: { on: false, whitelist: [] },
    antibadword: { on: false, words: [] },
    antispam: { on: false },
    autosticker: { on: false },
    mute: false,
    warnLimit: 3,
    warns: {},
    stats: {},
    pins: []
  };
}

function merge(base, extra) {
  const out = { ...base, ...(extra || {}) };
  out.welcome = { ...base.welcome, ...(extra?.welcome || {}) };
  out.goodbye = { ...base.goodbye, ...(extra?.goodbye || {}) };
  out.antilink = { ...base.antilink, ...(extra?.antilink || {}) };
  out.antilink.whitelist = Array.isArray(out.antilink.whitelist) ? out.antilink.whitelist : [];
  out.antibadword = { ...base.antibadword, ...(extra?.antibadword || {}) };
  out.antibadword.words = Array.isArray(out.antibadword.words) ? out.antibadword.words : [];
  out.antispam = { ...base.antispam, ...(extra?.antispam || {}) };
  out.warns = out.warns || {};
  out.stats = out.stats || {};
  out.pins = Array.isArray(out.pins) ? out.pins : [];
  return out;
}

function getGroup(jid, create = false) {
  const db = read(FILE, def);
  if (!db.groups[jid]) {
    const fresh = defaults();
    if (create) {
      db.groups[jid] = fresh;
      write(FILE, db);
    }
    return fresh;
  }
  const g = merge(defaults(), db.groups[jid]);
  if (create) {
    db.groups[jid] = g;
    write(FILE, db);
  }
  return g;
}

function setGroup(jid, patch) {
  const db = read(FILE, def);
  const g = merge(defaults(), db.groups[jid] || {});
  db.groups[jid] = merge(g, patch);
  write(FILE, db, { debounceMs: 1500 });
  return db.groups[jid];
}

function getDb() { return read(FILE, def); }
function saveDb(db) { return write(FILE, db, { debounceMs: 1500 }); }

module.exports = { FILE, getGroup, setGroup, getDb, saveDb, defaults };
