const config = require('../../config');
const { box } = require('../lib/ui');
const { listItems, findItem, addItem, removeItem, markSold } = require('../lib/store-v2');

function money(n) {
  const num = Number(n);
  if (Number.isNaN(num)) return String(n);
  return num.toLocaleString('id-ID');
}

function stockLabel(it) {
  return it.stock < 999999 ? String(it.stock) : 'Unlimited';
}

function ownerLink(item) {
  const owner = (config.ownerNumber[0] || '').replace(/[^0-9]/g, '');
  if (!owner) return null;
  const msg = `Hello, I would like to order:\n- ${item.name} (${item.id})\n- Type: ${item.type === 'scripts' ? 'Script' : 'Data'}\n- Price: ${money(item.price)}`;
  return `https://wa.me/${owner}?text=${encodeURIComponent(msg)}`;
}

module.exports = {
  name: 'store',
  alias: ['shop', 'liststore'],
  category: 'store',
  desc: 'Store for scripts & data (private chat only)',
  usage: '.store list [script|data] | .store detail <id|name> | .store buy <id> | .store add <script|data>|<name>|<price>|<description> | .store del <id> | .store stat',
  async execute(ctx) {
    const sub = (ctx.command === 'liststore' ? 'list' : (ctx.args[0] || 'list')).toLowerCase();
    const rest = ctx.command === 'liststore' ? ctx.text : ctx.args.slice(1).join(' ').trim();

    if (ctx.isGroup && ['add', 'del', 'buy', 'detail', 'stat'].includes(sub)) {
      return ctx.reply(box('Store', ['The store is only available in private chat.']));
    }

    if (sub === 'list') {
      const filter = (rest || '').toLowerCase();
      let items = listItems();
      if (filter === 'script' || filter === 'scripts' || filter === 'sc') items = listItems('scripts');
      else if (filter === 'data' || filter === 'dataset') items = listItems('data');
      if (!items.length) {
        return ctx.reply(box('Store', ['No items yet.', '', `Admin: ${ctx.prefix}store add <script|data>|<name>|<price>|<desc>`]));
      }

      const lines = ['All transactions are handled by the owner (private chat).', ''];
      items.slice(0, 30).forEach((it, i) => {
        const tag = it.type === 'scripts' ? 'SCR' : 'DATA';
        lines.push(`${i + 1}. [${tag}] ${it.name}`);
        lines.push(`   ID: ${it.id} | ${money(it.price)}${it.stock < 999999 ? ` | Stock: ${it.stock}` : ''}`);
      });
      lines.push('');
      lines.push(`Detail: ${ctx.prefix}store detail <id>`);
      lines.push(`Buy: ${ctx.prefix}store buy <id>`);
      return ctx.reply(box(config.store.name, lines));
    }

    if (sub === 'detail' || sub === 'info') {
      const it = findItem(rest);
      if (!it) return ctx.reply(box('Store', ['Item not found.', `Check: ${ctx.prefix}store list`]));
      return ctx.reply(box(it.name, [
        `ID: ${it.id}`,
        `Type: ${it.type === 'scripts' ? 'Script' : 'Data'}`,
        `Price: ${money(it.price)}`,
        `Stock: ${stockLabel(it)}`,
        `Sold: ${it.sold || 0}`,
        '',
        `Description: ${it.desc || '-'}`,
        '',
        `Delivery: ${it.delivery || 'Contact the owner after payment.'}`,
        '',
        `Buy: ${ctx.prefix}store buy ${it.id}`
      ]));
    }

    if (sub === 'buy' || sub === 'beli') {
      const it = findItem(rest);
      if (!it) return ctx.reply(box('Store', ['Item not found.']));
      if (it.stock < 999999 && it.stock <= 0) return ctx.reply(box('Store', ['This item is out of stock.']));
      const link = ownerLink(it);
      markSold(it.id);
      return ctx.reply(box('Order', [
        `Item: ${it.name}`,
        `ID: ${it.id}`,
        `Price: ${money(it.price)}`,
        '',
        'Send your payment proof to the owner and the item will be delivered. Order recorded.',
        ...(link ? [link] : ['(owner number is not set)'])
      ]));
    }

    if (sub === 'stat' || sub === 'stats') {
      const scripts = listItems('scripts');
      const data = listItems('data');
      const soldScripts = scripts.reduce((a, b) => a + Number(b.sold || 0), 0);
      const soldData = data.reduce((a, b) => a + Number(b.sold || 0), 0);
      return ctx.reply(box('Store Statistics', [
        `Scripts: ${scripts.length} item(s), ${soldScripts} sold`,
        `Data: ${data.length} item(s), ${soldData} sold`,
        `Total sold: ${soldScripts + soldData}`
      ]));
    }

    // Admin-only mutations
    if (ctx.role !== 'admin') return ctx.reply(box('Access Denied', ['Only the owner can manage the store.']));

    if (sub === 'add') {
      const parts = rest.split('|').map((s) => s.trim());
      const [type, name, price, ...descArr] = parts;
      try {
        const item = addItem({ type, name, price, desc: descArr.join('|') });
        return ctx.reply(box('Item Added', [
          `ID: ${item.id}`,
          `Name: ${item.name}`,
          `Price: ${money(item.price)}`,
          `View: ${ctx.prefix}store list`
        ]));
      } catch (err) {
        return ctx.reply(box('Store', [`Failed to add item: ${err.message}`, `Format: ${ctx.prefix}store add <script|data>|<name>|<price>|<description>`]));
      }
    }

    if (sub === 'del' || sub === 'remove' || sub === 'delete') {
      const removed = removeItem(rest);
      if (!removed) return ctx.reply(box('Store', ['Item not found.']));
      return ctx.reply(box('Store', [`Removed: ${removed.name} (${removed.id})`]));
    }

    return ctx.reply(box('Store', [
      `${ctx.prefix}store list`,
      `${ctx.prefix}store list script`,
      `${ctx.prefix}store detail <id>`,
      `${ctx.prefix}store buy <id>`,
      `${ctx.prefix}store stat`,
      '',
      'Admin:',
      `${ctx.prefix}store add <script|data>|<name>|<price>|<desc>`,
      `${ctx.prefix}store del <id>`
    ]));
  }
};
