const test = require('node:test');
const assert = require('node:assert/strict');

process.env.OWNER_NUMBER = '628123456789';
const { normalizeNumber, isOwner, jidVariants } = require('../src/lib/permissions');

test('normalizeNumber strips JID and converts local format', () => {
  assert.equal(normalizeNumber('08123@s.whatsapp.net'), '628123');
  assert.equal(normalizeNumber('+62 812-3456'), '628123456');
});

test('isOwner matches configured owner number', () => {
  assert.equal(isOwner('628123456789@s.whatsapp.net'), true);
  assert.equal(isOwner('628000000000@s.whatsapp.net'), false);
});

test('jidVariants does not derive phone JID from LID digits', () => {
  const variants = jidVariants('123456789@lid');
  assert.ok(variants.includes('123456789@lid'));
  assert.ok(!variants.some((v) => v.startsWith('123456789@s.whatsapp.net')));
});