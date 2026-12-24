const fs = require('fs');
const path = require('path');
const config = require('../../config');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'settings.json');
const DEFAULTS = () => ({ prefix: config.prefix || '.', botName: config.botName || 'RxNzzz' });

function ensure() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) {
    fs.writeFileSync(FILE, JSON.stringify(DEFAULTS(), null, 2));
  }
}

function readSettings() {
  return read(FILE, DEFAULTS());
}

function writeSettings(data) {
  return write(FILE, data, { debounceMs: 0 });
}

function getPrefix() {
  return readSettings().prefix || config.prefix || '.';
}

function setPrefix(prefix) {
  const data = readSettings();
  data.prefix = prefix;
  writeSettings(data);
  return prefix;
}

module.exports = { read: readSettings, write: writeSettings, getPrefix, setPrefix };
