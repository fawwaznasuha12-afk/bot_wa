const crypto = require('crypto');
const { box } = require('../lib/ui');

module.exports = {
  name: 'password',
  alias: ['passgen', 'pw'],
  category: 'tools',
  desc: 'Generate a random password',
  usage: '.password [length]',
  async execute(ctx) {
    let len = parseInt(ctx.args[0], 10);
    if (Number.isNaN(len) || len < 6) len = 16;
    if (len > 64) len = 64;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-+=';
    const bytes = crypto.randomBytes(len);
    let pass = '';
    for (let i = 0; i < len; i++) pass += chars[bytes[i] % chars.length];
    await ctx.reply(box('Password Generator', [`Length: ${len}`, '', '```', pass, '```']));
  }
};
