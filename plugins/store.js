const { getStore, saveStore } = require('../src/lib/db');
const config = require('../config');
const { box } = require('../src/lib/ui');

function money(n) {
  const num = Number(n);
  if (Number.isNaN(num)) return n;
  return num.toLocaleString('en-US');
}

module.exports = {
  name: 'store',
  alias: ['shop', 'liststore'],
  category: 'store',
  desc: 'Script store (private chat only)',
  usage: '.store list | .store add <name>|<price>|<description> | .store del <id> | .store detail <id>',
  async execute(ctx) {
    const sub = (ctx.command === 'liststore' ? 'list' : (ctx.args[0] || 'list')).toLowerCase();
    const rest = ctx.command === 'liststore' ? ctx.text : ctx.args.slice(1).join(' ').trim();

    if (ctx.isGroup && ['add', 'del', 'buy', 'detail', 'list'].includes(sub)) {
      return ctx.reply(box('Store', ['The store is only available in private chat.']));
    }

    const store = getStore();

    if (sub === 'list') {
      if (!store.items.length) return ctx.reply(box(config.store.name, ['No items yet.', '', `Admin: ${ctx.prefix}store add <name>|<price>|<description>`]));
      const lines = [config.store.note, ''];
      store.items.forEach((it, i) => {
        lines.push(`${i + 1}. ${it.name}`);
        lines.push(`   ID: ${it.id} | Price: ${money(it.price)}`);
      });
      lines.push('');
      lines.push(`Detail: ${ctx.prefix}store detail <id>`);
      lines.push(`Buy: ${ctx.prefix}store buy <id>`);
      return ctx.reply(box(config.store.name, lines));
    }

    if (sub === 'detail') {
      const id = rest.trim();
      const it = store.items.find((x) => String(x.id) === id || x.name.toLowerCase() === id.toLowerCase());
      if (!it) return ctx.reply(box('Store', ['Item not found.', `Use ${ctx.prefix}store list to see available IDs.`]));
      return ctx.reply(box(it.name, [`ID: ${it.id}`, `Price: ${money(it.price)}`, `Description: ${it.desc || '-'}`, '', `Order: ${ctx.prefix}store buy ${it.id}`]));
    }

    if (sub === 'buy') {
      const id = rest.trim();
      const it = store.items.find((x) => String(x.id) === id);
      if (!it) return ctx.reply(box('Store', ['Item not found.', `Use ${ctx.prefix}store list to see available IDs.`]));
      const owner = (config.ownerNumber[0] || '').replace(/[^0-9]/g, '');
      const msg = `Hi, I'd like to order:\n- ${it.name} (ID: ${it.id})\n- Price: ${money(it.price)}`;
      const link = owner ? `https://wa.me/${owner}?text=${encodeURIComponent(msg)}` : '';
      return ctx.reply(box('Order', [
        `Item: ${it.name}`,
        `Price: ${money(it.price)}`,
        '',
        'Contact the owner to complete the purchase:',
        owner ? link : '(owner number is not set in config.js)'
      ]));
    }

    if (ctx.role !== 'admin') return ctx.reply(box('Access Denied', ['This action is for the owner only.']));

    if (sub === 'add') {
      const parts = rest.split('|').map((s) => s.trim());
      const [name, price, ...descParts] = parts;
      const desc = descParts.join('|').trim();
      if (!name || !price) return ctx.reply(box('Store', [`Usage: ${ctx.prefix}store add <name>|<price>|<description>`]));
      const id = String(Date.now()).slice(-6);
      store.items.push({ id, name, price: Number(price) || price, desc, createdAt: new Date().toISOString() });
      saveStore(store);
      return ctx.reply(box('Store', ['Item added.', `ID: ${id}`, `Name: ${name}`]));
    }

    if (sub === 'del') {
      const id = rest.trim();
      const idx = store.items.findIndex((x) => String(x.id) === id);
      if (idx === -1) return ctx.reply(box('Store', ['Item not found.']));
      const [removed] = store.items.splice(idx, 1);
      saveStore(store);
      return ctx.reply(box('Store', [`Removed: ${removed.name}`, `ID: ${removed.id}`]));
    }

    return ctx.reply(box('Store', [
      `${ctx.prefix}store list`,
      `${ctx.prefix}store detail <id>`,
      `${ctx.prefix}store buy <id>`,
      `${ctx.prefix}store add <name>|<price>|<description> (admin)`,
      `${ctx.prefix}store del <id> (admin)`
    ]));
  }
};
