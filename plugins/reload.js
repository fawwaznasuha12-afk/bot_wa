const { box } = require('../src/lib/ui');

module.exports = {
  name: 'reload',
  alias: ['rl'],
  category: 'owner',
  desc: 'Reload plugins without restarting the bot',
  role: 'admin',
  async execute(ctx) {
    if (typeof ctx.sock.reloadPlugins !== 'function') return ctx.reply(box('Reload', ['Reload is not available.']));
    const count = ctx.sock.reloadPlugins();
    await ctx.reply(box('Reload', [`Plugins reloaded.`, `Loaded: ${count}`]));
  }
};
