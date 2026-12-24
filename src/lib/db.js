const fs = require('fs');
const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILES = {
  users: path.join(DB_DIR, 'users.json'),
  store: path.join(DB_DIR, 'store.json')
};

const DEFAULT_USERS = { users: {} };
const DEFAULT_STORE = { items: [] };

function ensureDataFiles() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(FILES.users)) fs.writeFileSync(FILES.users, JSON.stringify(DEFAULT_USERS, null, 2));
  if (!fs.existsSync(FILES.store)) fs.writeFileSync(FILES.store, JSON.stringify(DEFAULT_STORE, null, 2));
}

// Kept for backwards compatibility with plugins. Reads go through the in-memory
// cache; direct writes are atomic (tmp + rename).
function readJson(file) {
  const def = file === FILES.users ? DEFAULT_USERS : file === FILES.store ? DEFAULT_STORE : {};
  return read(file, def);
}

function writeJson(file, data, opts = { debounceMs: 1500 }) {
  return write(file, data, opts);
}

function getUsersDb() {
  const db = read(FILES.users, DEFAULT_USERS);
  if (!db.users || typeof db.users !== 'object') db.users = {};
  return db;
}

function getUser(jid, defaults = {}) {
  const db = getUsersDb();
  const now = new Date().toISOString();
  if (!db.users[jid]) {
    db.users[jid] = {
      jid,
      role: defaults.role || 'user',
      name: defaults.name || '',
      createdAt: now,
      lastSeen: now,
      ...defaults
    };
    write(FILES.users, db, { debounceMs: 1500 });
  } else {
    db.users[jid].lastSeen = now;
    write(FILES.users, db, { debounceMs: 1500 });
  }
  return db.users[jid];
}

function setUser(jid, patch) {
  const db = getUsersDb();
  const current = db.users[jid] || { jid, role: 'user', createdAt: new Date().toISOString() };
  db.users[jid] = { ...current, ...patch, lastSeen: new Date().toISOString() };
  write(FILES.users, db, { debounceMs: 1500 });
  return db.users[jid];
}

function listUsers() {
  return Object.values(getUsersDb().users);
}

function getStore() {
  const db = read(FILES.store, DEFAULT_STORE);
  if (!Array.isArray(db.items)) db.items = [];
  return db;
}

function saveStore(data) {
  write(FILES.store, data, { debounceMs: 0 });
  return data;
}

module.exports = { FILES, ensureDataFiles, readJson, writeJson, getUser, setUser, listUsers, getStore, saveStore };
