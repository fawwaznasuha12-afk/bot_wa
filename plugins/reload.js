module.exports = {
  name: 'reload',
  alias: ['rl'],
  category: 'owner',
  desc: 'Reload plugins without restarting the bot',
  role: 'admin',
  async execute(ctx) {
    if (typeof ctx.sock.reloadPlugins !== 'function') return ctx.reply('Reload is not available.');
    const count = ctx.sock.reloadPlugins();
    await ctx.reply(`Plugins reloaded. ${count} loaded.`);
  }
};
