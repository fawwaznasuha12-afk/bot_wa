const test = require('node:test');
const assert = require('node:assert/strict');
const { getText, getQuoted, getContextInfo, unwrap, serialize, jidToNumber } = require('../src/lib/serialize');

test('getText reads common message types', () => {
  assert.equal(getText({ message: { conversation: 'hello' } }), 'hello');
  assert.equal(getText({ message: { extendedTextMessage: { text: 'hi' } } }), 'hi');
  assert.equal(getText({ message: { imageMessage: { caption: 'cap' } } }), 'cap');
  assert.equal(getText({ message: { videoMessage: { caption: 'vid' } } }), 'vid');
  assert.equal(getText({ message: { documentMessage: { caption: 'doc' } } }), 'doc');
});

test('unwrap handles ephemeral and viewOnce containers', () => {
  const inner = { conversation: 'inside' };
  assert.deepEqual(unwrap({ ephemeralMessage: { message: inner } }), inner);
  assert.deepEqual(unwrap({ viewOnceMessageV2: { message: inner } }), inner);
});

test('getContextInfo works for non-text messages', () => {
  const ctx = { stanzaId: 'ABC', participant: '628111@s.whatsapp.net', quotedMessage: { conversation: 'q' } };
  const msg = { message: { imageMessage: { caption: 'pic', contextInfo: ctx } } };
  assert.equal(getContextInfo(msg.message), ctx);
  const quoted = getQuoted(msg);
  assert.equal(quoted.key.id, 'ABC');
  assert.equal(quoted.sender, '628111@s.whatsapp.net');
  assert.deepEqual(quoted.message, { conversation: 'q' });
});

test('getQuoted returns null without context', () => {
  assert.equal(getQuoted({ message: { conversation: 'x' } }), null);
});

test('jidToNumber normalizes local numbers', () => {
  assert.equal(jidToNumber('08123456789@s.whatsapp.net'), '628123456789');
  assert.equal(jidToNumber('628123456789:12@s.whatsapp.net'), '628123456789');
});

test('serialize exposes mentioned and isReply for group image replies', () => {
  const ctx = { stanzaId: 'S1', participant: '628222@s.whatsapp.net', mentionedJid: ['628333@s.whatsapp.net'], quotedMessage: { conversation: 'old' } };
  const msg = {
    key: { remoteJid: '123@g.us', participant: '628111@s.whatsapp.net', id: 'M1' },
    pushName: 'Tester',
    message: { imageMessage: { caption: '', contextInfo: ctx } }
  };
  const m = serialize({}, msg);
  assert.equal(m.isGroup, true);
  assert.equal(m.sender, '628111@s.whatsapp.net');
  assert.equal(m.body, '');
  assert.equal(m.isReply, true);
  assert.deepEqual(m.mentioned, ['628333@s.whatsapp.net']);
});