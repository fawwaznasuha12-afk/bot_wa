const fs = require('fs');
const path = require('path');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'plugin',
  alias: ['plugins', 'plug'],
  category: 'owner',
  desc: 'Manage plugins (list/del/info)',
  usage: '.plugin list | .plugin del <name> | .plugin info <name>',
  async execute(ctx) {
    const sub = (ctx.args[0] || 'list').toLowerCase();
    const target = (ctx.args[1] || '').toLowerCase().replace(/\.js$/, '');

    if (sub === 'list') {
      const lines = [];
      const plugins = [...ctx.plugins].sort((a, b) => a.name.localeCompare(b.name));
      plugins.forEach((p, i) => {
        lines.push(`${i + 1}. ${p.name}${p.alias?.length ? ` (${p.alias.join(', ')})` : ''}`);
        lines.push(`   ${p.category || 'other'} | ${p._file || '-'}`);
      });
      lines.push('');
      lines.push(`Total: ${plugins.length}`);
      lines.push(`Install: reply a .js file with @plugin <name>`);
      return ctx.reply(box('Plugins', lines));
    }

    if (sub === 'info') {
      if (!target) return ctx.reply(box('Plugin Info', [`Usage: ${ctx.prefix}plugin info <name>`]));
      const p = ctx.plugins.find((x) => x.name === target || (x.alias || []).includes(target) || x._file === target + '.js');
      if (!p) return ctx.reply(box('Plugin Info', ['Plugin not found.']));
      return ctx.reply(box('Plugin Info', [
        `Name: ${p.name}`,
        `File: ${p._file || '-'}`,
        `Category: ${p.category || '-'}`,
        `Role: ${p.role || 'user'}`,
        `Aliases: ${(p.alias || []).join(', ') || '-'}`,
        `Description: ${p.desc || '-'}`,
        `Usage: ${p.usage || `${ctx.prefix}${p.name}`}`,
        `Group only: ${p.groupOnly ? 'yes' : 'no'}`,
        `Private only: ${p.privateOnly ? 'yes' : 'no'}`
      ]));
    }

    if (sub === 'del' || sub === 'delete' || sub === 'remove') {
      if (ctx.role !== 'admin') return ctx.reply(box('Access Denied', ['Only the owner can delete plugins.']));
      if (!target) return ctx.reply(box('Plugin Delete', [`Usage: ${ctx.prefix}plugin del <name>`]));
      const pluginsDir = path.join(__dirname);
      const file = path.join(pluginsDir, `${target}.js`);
      if (!fs.existsSync(file)) return ctx.reply(box('Plugin Delete', [`Plugin not found: ${target}.js`]));
      // prevent deleting core? allow but warn in text not necessary; owner asked for it.
      fs.unlinkSync(file);
      if (typeof ctx.sock.reloadPlugins === 'function') ctx.sock.reloadPlugins();
      return ctx.reply(box('Plugin Delete', [`Deleted: ${target}.js`, 'Plugins reloaded.']));
    }

    return ctx.reply(box('Plugin Manager', [
      `${ctx.prefix}plugin list`,
      `${ctx.prefix}plugin info <name>`,
      `${ctx.prefix}plugin del <name>`,
      '',
      'Install from chat:',
      'Reply to a .js file with @plugin <name>'
    ]));
  }
};
