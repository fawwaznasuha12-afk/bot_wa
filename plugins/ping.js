const { box } = require('../src/lib/ui');

module.exports = {
  name: 'ping',
  alias: ['p'],
  category: 'main',
  desc: 'Check bot response time',
  async execute(ctx) {
    const start = Date.now();
    await ctx.reply(box('Pong', [`Response: ${Date.now() - start}ms`]));
  }
};
