const config = require('../config');
const { section } = require('../src/lib/ui');

module.exports = {
  name: 'menu',
  alias: ['help', 'allmenu', 'h'],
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
    const order = ['main', 'downloader', 'tools', 'group', 'game', 'search', 'osint', 'store', 'owner', 'other'];
    const cats = Object.keys(byCat).sort((a, b) => {
      const ia = order.indexOf(a); const ib = order.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });

    const labels = {
      main: 'INFO',
      downloader: 'DOWNLOAD & MUSIC',
      tools: 'TOOLS',
      group: 'GROUP MANAGEMENT',
      game: 'GAMES',
      search: 'SEARCH',
      osint: 'OSINT & STALKER',
      store: 'STORE',
      owner: 'OWNER',
      other: 'OTHER'
    };

    const blocks = [];
    blocks.push(
      [
        `*╭──❒ ${config.botName} ❒───⊷*`,
        `│  Hi, ${pushName || 'there'}`,
        `│  Role: ${role}`,
        `│  Prefix: ${prefix}`,
        '╰──────────────⊷'
      ].join('\n')
    );

    for (const cat of cats) {
      const items = byCat[cat].map((p) => {
        const names = [p.name, ...(p.alias || [])].map((n) => `${prefix}${n}`).join('/');
        return names;
      });
      blocks.push(section(labels[cat] || cat.toUpperCase(), items));
    }

    blocks.push(section('PLUGINS', [
      `Send a .js file, then reply: @plugin <name>`,
      `Run: ${prefix}plugin_<name>`,
      `Manage: ${prefix}plugin list/del/info`
    ]));

    await ctx.reply(blocks.join('\n\n'));
  }
};
