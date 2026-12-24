const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, '../../database');
const DEFAULT_DEBOUNCE_MS = 1500;

const cache = new Map(); // file -> data (single source of truth for this process)
const timers = new Map(); // file -> timeout handle (pending debounced flush)
const dirty = new Set(); // files with unflushed data

function ensureDir() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
}

function ensureFile(file, def) {
  ensureDir();
  if (!fs.existsSync(file)) {
    try {
      fs.writeFileSync(file, JSON.stringify(def, null, 2));
    } catch {}
  }
}

function readFromDisk(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

function read(file, def) {
  ensureFile(file, def);
  if (cache.has(file)) return cache.get(file);
  let data = readFromDisk(file);
  if (data === undefined) data = def;
  cache.set(file, data);
  return data;
}

function writeNow(file, data) {
  ensureDir();
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
  return data;
}

function flush(file) {
  const timer = timers.get(file);
  if (timer) {
    clearTimeout(timer);
    timers.delete(file);
  }
  if (!dirty.has(file)) return;
  if (!cache.has(file)) { dirty.delete(file); return; }
  try {
    writeNow(file, cache.get(file));
  } catch (err) {
    console.error(`[store] failed to flush ${path.basename(file)}:`, err.message);
  }
  dirty.delete(file);
}

function flushAll() {
  for (const file of [...dirty]) flush(file);
}

/**
 * write(file, data, { debounceMs })
 * - debounceMs === 0 or omitted: immediate atomic write
 * - debounceMs > 0: keep in memory and flush after debounceMs
 */
function write(file, data, opts = {}) {
  const debounceMs = Number(opts.debounceMs || 0);
  cache.set(file, data);
  dirty.add(file);
  if (debounceMs <= 0) {
    flush(file);
    return data;
  }
  // Keep the first pending timer so a busy loop flushes at most once per debounceMs.
  if (!timers.has(file)) {
    const t = setTimeout(() => flush(file), debounceMs);
    if (typeof t.unref === 'function') t.unref();
    timers.set(file, t);
  }
  return data;
}

function writeDebounced(file, data, debounceMs = DEFAULT_DEBOUNCE_MS) {
  return write(file, data, { debounceMs });
}

function invalidate(file) {
  flush(file);
  cache.delete(file);
}

module.exports = {
  DB_DIR,
  DEFAULT_DEBOUNCE_MS,
  ensureFile,
  read,
  write,
  writeNow,
  writeDebounced,
  flush,
  flushAll,
  invalidate
};
