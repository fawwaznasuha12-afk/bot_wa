const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, '../../database');
function ensureFile(file, def) {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(def, null, 2));
}
function read(file, def) {
  ensureFile(file, def);
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; }
}
function write(file, data) {
  ensureFile(file, data);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
  return data;
}
module.exports = { DB_DIR, ensureFile, read, write };
