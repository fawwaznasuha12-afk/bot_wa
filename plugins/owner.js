const config = require('../config');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'owner',
  alias: ['creator'],
  category: 'main',
  desc: 'Show owner contact',
  async execute(ctx) {
    const nums = (config.ownerNumber || []).filter(Boolean);
    if (!nums.length) return ctx.reply(box('Owner', ['Owner number is not set in config.js.']));
    const contacts = nums.map((n) => {
      const clean = String(n).replace(/[^0-9]/g, '');
      return {
        vcard:
          'BEGIN:VCARD\n' +
          'VERSION:3.0\n' +
          `FN:${config.ownerName}\n` +
          `ORG:${config.botName};\n` +
          `TEL;type=CELL;type=VOICE;waid=${clean}:+${clean}\n` +
          'END:VCARD'
      };
    });
    await ctx.sock.sendMessage(ctx.from, { contacts: { displayName: config.ownerName, contacts } }, { quoted: ctx.msg });
  }
};
