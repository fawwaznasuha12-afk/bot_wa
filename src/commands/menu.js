const { buildMenu } = require('../lib/menu');

module.exports = {
  name: 'menu',
  alias: ['help', 'allmenu', 'h'],
  category: 'main',
  desc: 'Show available commands',
  usage: '.menu',
  async execute(ctx) {
    const plugins = (ctx.plugins || []).filter((p) => p.category !== 'hidden');
    const text = buildMenu({
      config: ctx.config,
      plugins,
      prefix: ctx.prefix,
      role: ctx.role,
      pushName: ctx.pushName
    });
    return ctx.reply(text);
  }
};
