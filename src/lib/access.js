const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'access.json');
const def = { blacklist: [], premium: [], cooldown: { on: true, seconds: 3 } };

function getAccess() {
  const db = read(FILE, def);
  db.blacklist = db.blacklist || [];
  db.premium = db.premium || [];
  db.cooldown = db.cooldown || { on: true, seconds: 3 };
  return db;
}
function saveAccess(db) { return write(FILE, db, { debounceMs: 1500 }); }

function isBlacklisted(jidOrNum) {
  const n = String(jidOrNum || '').replace(/@.*/, '').replace(/[^0-9]/g, '');
  const db = getAccess();
  return db.blacklist.includes(n);
}
function isPremium(jidOrNum) {
  const n = String(jidOrNum || '').replace(/@.*/, '').replace(/[^0-9]/g, '');
  const db = getAccess();
  return db.premium.includes(n);
}
function addList(key, jidOrNum) {
  const n = String(jidOrNum || '').replace(/@.*/, '').replace(/[^0-9]/g, '');
  if (!n) return false;
  const db = getAccess();
  if (!db[key].includes(n)) db[key].push(n);
  saveAccess(db);
  return true;
}
function delList(key, jidOrNum) {
  const n = String(jidOrNum || '').replace(/@.*/, '').replace(/[^0-9]/g, '');
  const db = getAccess();
  const before = db[key].length;
  db[key] = db[key].filter((x) => x !== n);
  saveAccess(db);
  return db[key].length !== before;
}
function listList(key) { return getAccess()[key] || []; }
function getCooldown() { return getAccess().cooldown || { on: true, seconds: 3 }; }
function setCooldown(patch) {
  const db = getAccess();
  db.cooldown = { ...db.cooldown, ...patch };
  saveAccess(db);
  return db.cooldown;
}

module.exports = { getAccess, saveAccess, isBlacklisted, isPremium, addList, delList, listList, getCooldown, setCooldown };
