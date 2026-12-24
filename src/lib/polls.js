const path = require('path');
const { DB_DIR, read, write } = require('./store');
const FILE = path.join(DB_DIR, 'polls.json');
const def = { polls: {} }; // by chat id
function getActivePoll(chatId) {
  const db = read(FILE, def);
  return db.polls[chatId] || null;
}
function savePoll(chatId, poll) {
  const db = read(FILE, def);
  db.polls[chatId] = poll;
  write(FILE, db, { debounceMs: 1000 });
  return poll;
}
function closePoll(chatId) {
  const db = read(FILE, def);
  const p = db.polls[chatId] || null;
  delete db.polls[chatId];
  write(FILE, db, { debounceMs: 0 });
  return p;
}
module.exports = { getActivePoll, savePoll, closePoll };
