const test = require('node:test');
const assert = require('node:assert/strict');
const { TTLMap } = require('../src/lib/cache');

test('TTLMap expires entries', async () => {
  const map = new TTLMap(20, 10);
  map.set('a', 1);
  assert.equal(map.get('a'), 1);
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(map.get('a'), undefined);
});

test('TTLMap evicts oldest beyond max', () => {
  const map = new TTLMap(60000, 2);
  map.set('a', 1);
  map.set('b', 2);
  map.set('c', 3);
  assert.equal(map.size, 2);
  assert.equal(map.get('a'), undefined);
  assert.equal(map.get('b'), 2);
  assert.equal(map.get('c'), 3);
});