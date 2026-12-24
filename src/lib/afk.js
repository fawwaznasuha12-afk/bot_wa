const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'afk.json');
const def = { users: {} };

function getAfk(jid) {
  const db = read(FILE, def);
  return db.users[jid] || null;
}
function setAfk(jid, data) {
  const db = read(FILE, def);
  db.users[jid] = data;
  write(FILE, db, { debounceMs: 1500 });
}
function clearAfk(jid) {
  const db = read(FILE, def);
  delete db.users[jid];
  write(FILE, db, { debounceMs: 1500 });
}
function listAfk() {
  const db = read(FILE, def);
  return db.users;
}
module.exports = { getAfk, setAfk, clearAfk, listAfk };
