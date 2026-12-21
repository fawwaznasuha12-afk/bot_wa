const fs = require('fs');
const path = require('path');
const config = require('../../config');

const FILE = path.join(__dirname, '../../database/settings.json');

function ensure() {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(FILE)) {
    fs.writeFileSync(FILE, JSON.stringify({ prefix: config.prefix || '.', botName: config.botName || 'RxNzzz' }, null, 2));
  }
}

function read() {
  ensure();
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return { prefix: config.prefix || '.', botName: config.botName || 'RxNzzz' };
  }
}

function write(data) {
  ensure();
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
  return data;
}

function getPrefix() {
  return read().prefix || config.prefix || '.';
}

function setPrefix(prefix) {
  const data = read();
  data.prefix = prefix;
  write(data);
  return prefix;
}

module.exports = { read, write, getPrefix, setPrefix };
