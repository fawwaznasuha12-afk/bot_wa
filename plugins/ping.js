module.exports = {
  name: 'ping',
  alias: ['p'],
  category: 'main',
  desc: 'Check bot response time',
  async execute(ctx) {
    const start = Date.now();
    await ctx.reply(`Pong. ${Date.now() - start}ms`);
  }
};
