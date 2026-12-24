const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveScraper, listScrapers } = require('../src/lib/scraperRunner');

test('resolveScraper rejects path traversal and empty names', () => {
  assert.equal(resolveScraper(''), null);
  assert.equal(resolveScraper('../../index'), null);
  assert.equal(resolveScraper('/etc/passwd'), null);
  assert.equal(resolveScraper('a/b'), null);
});

test('resolveScraper resolves aliases to files inside scrapers dir', () => {
  const files = listScrapers();
  if (!files.includes('scrape-igdl.js')) return;
  const file = resolveScraper('igdl');
  assert.ok(file && file.endsWith('scrape-igdl.js'));
});