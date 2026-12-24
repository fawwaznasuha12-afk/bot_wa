const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { DB_DIR, read, write, flush } = require('../src/lib/store');

test('store write/read roundtrip persists JSON atomically', () => {
  const file = path.join(DB_DIR, 'test-store.json');
  try { fs.unlinkSync(file); } catch {}
  write(file, { hello: 'world' }, { debounceMs: 0 });
  assert.deepEqual(read(file, {}), { hello: 'world' });
  const disk = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(disk.hello, 'world');
  fs.unlinkSync(file);
});

test('store debounced write flushes on demand', () => {
  const file = path.join(DB_DIR, 'test-store-debounced.json');
  try { fs.unlinkSync(file); } catch {}
  write(file, { count: 1 }, { debounceMs: 5000 });
  assert.deepEqual(read(file, {}), { count: 1 });
  flush(file);
  const disk = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(disk.count, 1);
  fs.unlinkSync(file);
});