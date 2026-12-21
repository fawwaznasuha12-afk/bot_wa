const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, '../../database');
const FILES = {
  users: path.join(DB_DIR, 'users.json'),
  store: path.join(DB_DIR, 'store.json')
};

function ensureDataFiles() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(FILES.users)) fs.writeFileSync(FILES.users, JSON.stringify({ users: {} }, null, 2));
  if (!fs.existsSync(FILES.store)) fs.writeFileSync(FILES.store, JSON.stringify({ items: [] }, null, 2));
}

function readJson(file) {
  ensureDataFiles();
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function getUser(jid, defaults = {}) {
  const db = readJson(FILES.users) || { users: {} };
  if (!db.users[jid]) {
    db.users[jid] = {
      jid,
      role: defaults.role || 'user',
      name: defaults.name || '',
      createdAt: new Date().toISOString(),
      lastSeen: new Date().toISOString(),
      ...defaults
    };
    writeJson(FILES.users, db);
  } else {
    db.users[jid].lastSeen = new Date().toISOString();
    writeJson(FILES.users, db);
  }
  return db.users[jid];
}

function setUser(jid, patch) {
  const db = readJson(FILES.users) || { users: {} };
  const current = db.users[jid] || { jid, role: 'user', createdAt: new Date().toISOString() };
  db.users[jid] = { ...current, ...patch, lastSeen: new Date().toISOString() };
  writeJson(FILES.users, db);
  return db.users[jid];
}

function listUsers() {
  const db = readJson(FILES.users) || { users: {} };
  return Object.values(db.users);
}

function getStore() {
  return readJson(FILES.store) || { items: [] };
}

function saveStore(data) {
  writeJson(FILES.store, data);
  return data;
}

module.exports = { FILES, ensureDataFiles, readJson, writeJson, getUser, setUser, listUsers, getStore, saveStore };
