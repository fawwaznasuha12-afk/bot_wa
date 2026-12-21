const config = require('../config');

module.exports = {
  name: 'menu',
  alias: ['help', 'allmenu'],
  category: 'main',
  desc: 'Show available commands',
  usage: '.menu',
  async execute(ctx) {
    const { plugins, prefix, role, pushName } = ctx;
    const byCat = {};
    for (const p of plugins) {
      if (p.category === 'hidden') continue;
      const cat = p.category || 'other';
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(p);
    }
    const order = ['main', 'downloader', 'group', 'game', 'search', 'osint', 'store', 'owner', 'other'];
    const cats = Object.keys(byCat).sort((a, b) => {
      const ia = order.indexOf(a); const ib = order.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });

    const lines = [];
    lines.push(`*${config.botName}*`);
    lines.push(`Hi, ${pushName || 'there'}.`);
    lines.push(`Role: ${role}`);
    lines.push(`Prefix: ${prefix}`);
    lines.push('');

    for (const cat of cats) {
      lines.push(`*${cat.toUpperCase()}*`);
      for (const p of byCat[cat]) {
        const alias = p.alias?.length ? ` (${p.alias.map((a) => prefix + a).join(', ')})` : '';
        lines.push(`• ${prefix}${p.name}${alias}`);
        if (p.desc) lines.push(`  ${p.desc}`);
      }
      lines.push('');
    }

    lines.push('*PLUGINS*');
    lines.push(`• Send a .js file, then reply with: @plugin <name>`);
    lines.push(`• Run it with: ${prefix}plugin_<name>`);
    lines.push(`• Change prefix: ${prefix}setprefix <prefix>`);
    lines.push('');
    lines.push(`Commands: ${plugins.filter((p) => p.category !== 'hidden').length}`);

    await ctx.reply(lines.join('\n').trim());
  }
};
