const { buildMenu } = require('../src/lib/menu');
const { sendCard } = require('../src/lib/rich');

function categoryLabel(cat) {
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
  return labels[cat] || String(cat || 'other').toUpperCase();
}

module.exports = {
  name: 'menu',
  alias: ['help', 'allmenu', 'h'],
  category: 'main',
  desc: 'Show available commands',
  usage: '.menu | .menu text',
  async execute(ctx) {
    const plugins = ctx.plugins || [];
    const text = buildMenu({
      config: ctx.config,
      plugins,
      prefix: ctx.prefix,
      role: ctx.role,
      pushName: ctx.pushName
    });

    if ((ctx.args[0] || '').toLowerCase() === 'text') return ctx.reply(text);

    const byCat = {};
    for (const p of plugins) {
      if (p.category === 'hidden') continue;
      const cat = p.category || 'other';
      if (!byCat[cat]) byCat[cat] = [];
      byCat[cat].push(p);
    }
    const sections = Object.keys(byCat).map((cat) => {
      const list = byCat[cat];
      const MAX_PER_CAT = 14;
      const items = list.slice(0, MAX_PER_CAT).map((p) => {
        const names = [p.name, ...(p.alias || [])].map((n) => `${ctx.prefix}${n}`).join('/');
        return p.desc ? `${names} - ${p.desc}` : names;
      });
      if (list.length > MAX_PER_CAT) items.push(`+${list.length - MAX_PER_CAT} more - send ${ctx.prefix}menu text`);
      return { title: categoryLabel(cat), items };
    });

    const spec = {
      title: ctx.config.botName,
      subtitle: `Hello, ${ctx.pushName || 'there'} · Role: ${ctx.role} · Prefix: ${ctx.prefix}`,
      badge: `${plugins.length} PLUGINS`,
      accent: '#38bdf8',
      chips: [
        { label: 'Categories', value: Object.keys(byCat).length },
        { label: 'Commands', value: plugins.length },
        { label: 'Prefix', value: ctx.prefix }
      ],
      sections,
      footer: [`${ctx.prefix}store list`, `${ctx.prefix}plugin list`]
    };

    const caption = `*${ctx.config.botName}* · Menu\nHello, ${ctx.pushName || 'there'}\nRole: ${ctx.role}\nPrefix: ${ctx.prefix}`;
    return sendCard(ctx, spec, text, { caption });
  }
};
