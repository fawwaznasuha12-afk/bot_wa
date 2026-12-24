const path = require('path');
const fs = require('fs');
const { DB_DIR, read } = require('./store');

const STORE_FILE = path.join(DB_DIR, 'store-v2.json');
const DEFAULT_STORE = { scripts: [], data: [] };

function readStore() {
  const db = read(STORE_FILE, DEFAULT_STORE);
  if (!Array.isArray(db.scripts)) db.scripts = [];
  if (!Array.isArray(db.data)) db.data = [];
  return db;
}

function categoryLabel(cat) {
  const labels = {
    main: 'INFO',
    downloader: 'DOWNLOAD & MUSIC',
    tools: 'TOOLS',
    group: 'GROUP MANAGEMENT',
    game: 'GAMES',
    search: 'SEARCH',
    osint: 'OSINT & STALKER',
    store: 'STORE',
    owner: 'OWNER',
    other: 'OTHER'
  };
  return labels[cat] || cat.toUpperCase();
}

function buildMenu({ config, plugins, prefix, role, pushName }) {
  const byCat = {};
  for (const p of plugins) {
    if (p.category === 'hidden') continue;
    const cat = p.category || 'other';
    if (!byCat[cat]) byCat[cat] = [];
    byCat[cat].push(p);
  }
  const order = ['main', 'downloader', 'tools', 'group', 'game', 'search', 'osint', 'store', 'owner', 'other'];
  const cats = Object.keys(byCat).sort((a, b) => {
    const ia = order.indexOf(a); const ib = order.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
  });

  const blocks = [
    [`*╭──❒ ${config.botName} ❒───⊷*`],
    [`│  Hi, ${pushName || 'there'}`],
    [`│  Role: ${role}`],
    [`│  Prefix: ${prefix}`],
    ['╰──────────────⊷']
  ].join('\n');

  for (const cat of cats) {
    const items = byCat[cat].map((p) => {
      const names = [p.name, ...(p.alias || [])].map((n) => `${prefix}${n}`).join('/');
      return names;
    });
    blocks.push('\n' + section(categoryLabel(cat), items));
  }

  const store = readStore();
  blocks.push('\n' + section('STORE', [
    `Total: ${store.scripts.length} script${store.scripts.length !== 1 ? 's' : ''} | ${store.data.length} data item${store.data.length !== 1 ? 's' : ''}`,
    `${prefix}store list | ${prefix}store buy <id> | ${prefix}store add <type>|<name>|<price>|<desc>`
  ]));

  return [blocks, section('PLUGINS', [
    `Send a .js file, then reply: @plugin <name>`,
    `Run: ${prefix}plugin_<name>`,
    `Manage: ${prefix}plugin list/del/info`
  ])].join('\n\n');
}

function section(title, items = []) {
  const out = [`*╭──❒ ${title} ❒───⊷*`];
  out.push('│╭──────────✠──❀');
  items.forEach((item, i) => {
    out.push(`││ *${i + 1}.* ${item}`);
  });
  out.push('│╰──────────✠──❀');
  out.push('╰──────────────⊷');
  return out.join('\n');
}

module.exports = { buildMenu, readStore, section };