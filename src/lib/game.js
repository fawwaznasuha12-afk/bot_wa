const sessions = new Map(); // key: chat jid -> { type, answer, data, createdAt }

function setGame(jid, data) {
  sessions.set(jid, { ...data, createdAt: Date.now() });
}

function getGame(jid) {
  const g = sessions.get(jid);
  if (!g) return null;
  if (Date.now() - g.createdAt > 2 * 60 * 1000) {
    sessions.delete(jid);
    return null;
  }
  return g;
}

function clearGame(jid) {
  sessions.delete(jid);
}

module.exports = { setGame, getGame, clearGame };
