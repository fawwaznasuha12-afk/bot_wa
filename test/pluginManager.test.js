const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeName, validatePluginCode, MAX_PLUGIN_BYTES } = require('../src/lib/pluginManager');

test('sanitizeName accepts safe names and rejects traversal', () => {
  assert.equal(sanitizeName('my_plugin'), 'my_plugin');
  assert.equal(sanitizeName('Hello.js'), 'hello');
  assert.equal(sanitizeName('../evil'), null);
  assert.equal(sanitizeName('a/b'), null);
  assert.equal(sanitizeName(''), null);
  assert.equal(sanitizeName('x'), null);
});

test('validatePluginCode requires export and execute', () => {
  assert.equal(validatePluginCode('').ok, false);
  assert.equal(validatePluginCode('module.exports = { name: "x" }').ok, false);
  assert.equal(validatePluginCode('module.exports = { name: "x", async execute() {} }').ok, true);
  const big = 'module.exports = { async execute() {} };' + ' '.repeat(MAX_PLUGIN_BYTES + 1);
  assert.equal(validatePluginCode(big).ok, false);
});