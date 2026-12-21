const { getStore, saveStore } = require('../src/lib/db');
const config = require('../config');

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
      return ctx.reply('The store is only available in private chat.');
    }

    const store = getStore();

    if (sub === 'list') {
      if (!store.items.length) return ctx.reply(`*${config.store.name}*\nNo items yet.\n\nAdmin: ${ctx.prefix}store add <name>|<price>|<description>`);
      let out = `*${config.store.name}*\n${config.store.note}\n\n`;
      store.items.forEach((it, i) => {
        out += `${i + 1}. ${it.name}\n   ID: ${it.id}\n   Price: ${money(it.price)}\n`;
      });
      out += `\nDetails: ${ctx.prefix}store detail <id>\nBuy: ${ctx.prefix}store buy <id>`;
      return ctx.reply(out.trim());
    }

    if (sub === 'detail') {
      const id = rest.trim();
      const it = store.items.find((x) => String(x.id) === id || x.name.toLowerCase() === id.toLowerCase());
      if (!it) return ctx.reply('Item not found. Use .store list to see available IDs.');
      return ctx.reply(`*${it.name}*\nID: ${it.id}\nPrice: ${money(it.price)}\nDescription: ${it.desc || '-'}\n\nTo order: ${ctx.prefix}store buy ${it.id}`);
    }

    if (sub === 'buy') {
      const id = rest.trim();
      const it = store.items.find((x) => String(x.id) === id);
      if (!it) return ctx.reply('Item not found. Use .store list to see available IDs.');
      const owner = (config.ownerNumber[0] || '').replace(/[^0-9]/g, '');
      const msg = `Hi, I'd like to order:\n- ${it.name} (ID: ${it.id})\n- Price: ${money(it.price)}`;
      const link = owner ? `https://wa.me/${owner}?text=${encodeURIComponent(msg)}` : '';
      return ctx.reply(`*Order: ${it.name}*\nPrice: ${money(it.price)}\n\nContact the owner to complete the purchase:${owner ? `\n${link}` : '\n(owner number is not set in config.js)'}`);
    }

    if (ctx.role !== 'admin') return ctx.reply('This action is for admins only.');

    if (sub === 'add') {
      const parts = rest.split('|').map((s) => s.trim());
      const [name, price, ...descParts] = parts;
      const desc = descParts.join('|').trim();
      if (!name || !price) return ctx.reply(`Usage: ${ctx.prefix}store add <name>|<price>|<description>`);
      const id = String(Date.now()).slice(-6);
      store.items.push({ id, name, price: Number(price) || price, desc, createdAt: new Date().toISOString() });
      saveStore(store);
      return ctx.reply(`Item added.\nID: ${id}\nName: ${name}`);
    }

    if (sub === 'del') {
      const id = rest.trim();
      const idx = store.items.findIndex((x) => String(x.id) === id);
      if (idx === -1) return ctx.reply('Item not found.');
      const [removed] = store.items.splice(idx, 1);
      saveStore(store);
      return ctx.reply(`Removed: ${removed.name} (${removed.id})`);
    }

    return ctx.reply(`*Store*\n${ctx.prefix}store list\n${ctx.prefix}store detail <id>\n${ctx.prefix}store buy <id>\n${ctx.prefix}store add <name>|<price>|<description> (admin)\n${ctx.prefix}store del <id> (admin)`);
  }
};
