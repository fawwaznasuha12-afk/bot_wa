const { DB_DIR, read } = require('./store');
const { box } = require('./ui');
const path = require('path');

const STORE_FILE = path.join(DB_DIR, 'store-v2.json');
const DEFAULT_STORE = { scripts: [], data: [] };

function readStore() {
  const db = read(STORE_FILE, DEFAULT_STORE);
  if (!Array.isArray(db.scripts)) db.scripts = [];
  if (!Array.isArray(db.data)) db.data = [];
  return db;
}

function buildMenu({ config, plugins, prefix, role, pushName }) {
  const list = (plugins || [])
    .filter((p) => p.category !== 'hidden')
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const lines = [
    `Hi, ${pushName || 'there'}`,
    `Role: ${role}`,
    `Prefix: ${prefix}`,
    `Commands: ${list.length}`,
    '',
    'Commands:',
  ];

  list.forEach((p, i) => {
    const names = [p.name, ...(p.alias || [])].map((n) => `${prefix}${n}`).join(' / ');
    lines.push(`${i + 1}. ${names}`);
  });

  const store = readStore();
  lines.push('');
  lines.push('Store:');
  lines.push(`Scripts: ${store.scripts.length} | Data: ${store.data.length}`);
  lines.push(`Use ${prefix}store list`);

  lines.push('');
  lines.push('Plugin (your own):');
  lines.push(`Reply to a .js file with @plugin <name>`);
  lines.push(`Run: ${prefix}plugin_<name>`);
  lines.push(`Manage: ${prefix}plugin list`);

  return box(config.botName, lines);
}

module.exports = { buildMenu, readStore };
