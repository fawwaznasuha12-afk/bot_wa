const path = require('path');
const { DB_DIR, read, write } = require('./store');

function makeDb(fileName, def) {
  const FILE = path.join(DB_DIR, fileName);
  return {
    FILE,
    read: () => read(FILE, def),
    write: (data) => write(FILE, data),
  };
}

module.exports = { makeDb };
