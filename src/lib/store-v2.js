const path = require('path');
const { DB_DIR, read, write } = require('./store');

const FILE = path.join(DB_DIR, 'store-v2.json');
const DEFAULT = { scripts: [], data: [] };

function getStoreV2() {
  const db = read(FILE, DEFAULT);
  if (!Array.isArray(db.scripts)) db.scripts = [];
  if (!Array.isArray(db.data)) db.data = [];
  return db;
}

function saveStoreV2(db) {
  return write(FILE, db, { debounceMs: 0 });
}

function normalizeType(type) {
  const value = String(type || '').toLowerCase();
  return ['script', 'scripts', 'sc'].includes(value) ? 'scripts' : ['data', 'dataset', 'database'].includes(value) ? 'data' : null;
}

function makeId(type) {
  return `${type === 'scripts' ? 'SC' : 'DT'}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function addItem(input = {}) {
  const type = normalizeType(input.type);
  if (!type) throw new Error('Type must be script or data.');
  const name = String(input.name || '').trim();
  if (!name) throw new Error('Product name is required.');
  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0) throw new Error('Price must be a valid number.');
  const db = getStoreV2();
  const item = {
    id: input.id || makeId(type),
    type,
    name: name.slice(0, 120),
    price: Math.floor(price),
    desc: String(input.desc || '').trim().slice(0, 1000),
    delivery: String(input.delivery || 'Hubungi owner setelah pembayaran.').trim().slice(0, 500),
    stock: input.stock === undefined || input.stock === '' ? 999999 : Math.max(0, Number(input.stock)),
    active: input.active !== false,
    sold: Number(input.sold || 0),
    createdAt: input.createdAt || new Date().toISOString()
  };
  db[type].push(item);
  saveStoreV2(db);
  return item;
}

function listItems(type) {
  const db = getStoreV2();
  const key = normalizeType(type);
  const items = key ? db[key] : [...db.scripts, ...db.data];
  return items.filter((x) => x.active !== false);
}

function findItem(id) {
  const raw = String(id || '').toLowerCase();
  return [...getStoreV2().scripts, ...getStoreV2().data].find((x) => String(x.id).toLowerCase() === raw || String(x.name).toLowerCase() === raw);
}

function removeItem(id) {
  const db = getStoreV2();
  for (const key of ['scripts', 'data']) {
    const index = db[key].findIndex((x) => String(x.id).toLowerCase() === String(id).toLowerCase());
    if (index !== -1) {
      const [item] = db[key].splice(index, 1);
      saveStoreV2(db);
      return item;
    }
  }
  return null;
}

function markSold(id) {
  const db = getStoreV2();
  const item = [...db.scripts, ...db.data].find((x) => x.id === id);
  if (!item) return null;
  item.sold = Number(item.sold || 0) + 1;
  if (Number.isFinite(item.stock) && item.stock < 999999) item.stock = Math.max(0, item.stock - 1);
  saveStoreV2(db);
  return item;
}

module.exports = { FILE, getStoreV2, saveStoreV2, normalizeType, addItem, listItems, findItem, removeItem, markSold };