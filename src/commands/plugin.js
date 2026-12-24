const { box } = require('../lib/ui');
const { deletePlugin } = require('../lib/pluginManager');

module.exports = {
  name: 'plugin',
  alias: ['plugins', 'plug'],
  category: 'owner',
  desc: 'Manage user-installed plugins',
  role: 'admin',
  usage: '.plugin list | .plugin del <name> | .plugin info <name>',
  async execute(ctx) {
    const sub = (ctx.args[0] || 'list').toLowerCase();
    const target = (ctx.args[1] || '').toLowerCase().replace(/\.js$/, '');

    if (sub === 'list') {
      const userPlugins = [...ctx.plugins].filter((p) => p._source === 'user').sort((a, b) => a.name.localeCompare(b.name));
      if (!userPlugins.length) {
        return ctx.reply(box('Plugins', [
          'No user plugins installed yet.',
          '',
          'This is for plugins YOU add yourself (not built-in commands).',
          'Install: reply to a .js file with @plugin <name>',
          `Run: ${ctx.prefix}plugin_<name>`
        ]));
      }
      const lines = [];
      userPlugins.forEach((p, i) => {
        lines.push(`${i + 1}. ${p.name}${p.alias?.length ? ` (${p.alias.join(', ')})` : ''}`);
        lines.push(`   ${p.desc || '-'} | ${p._file || '-'}`);
      });
      lines.push('');
      lines.push(`Total: ${userPlugins.length}`);
      lines.push('Install: reply to a .js file with @plugin <name>');
      lines.push(`Run: ${ctx.prefix}plugin_<name>`);
      return ctx.reply(box('Plugins', lines));
    }

    if (sub === 'info') {
      if (!target) return ctx.reply(box('Plugin Info', [`Usage: ${ctx.prefix}plugin info <name>`]));
      const p = ctx.plugins.find((x) => x._source === 'user' && (x.name === target || (x.alias || []).includes(target) || x._file === target + '.js'));
      if (!p) return ctx.reply(box('Plugin Info', ['User plugin not found.']));
      return ctx.reply(box('Plugin Info', [
        `Name: ${p.name}`,
        `File: ${p._file || '-'}`,
        `Category: ${p.category || '-'}`,
        `Role: ${p.role || 'user'}`,
        `Aliases: ${(p.alias || []).join(', ') || '-'}`,
        `Description: ${p.desc || '-'}`,
        `Usage: ${p.usage || `${ctx.prefix}${p.name}`}`
      ]));
    }

    if (sub === 'del' || sub === 'delete' || sub === 'remove') {
      if (ctx.role !== 'admin') return ctx.reply(box('Access Denied', ['Only the owner can delete plugins.']));
      if (!target) return ctx.reply(box('Plugin Delete', [`Usage: ${ctx.prefix}plugin del <name>`]));
      const res = deletePlugin(target, ctx.sender);
      if (!res.ok) return ctx.reply(box('Plugin Delete', [res.error]));
      if (typeof ctx.sock.reloadPlugins === 'function') ctx.sock.reloadPlugins();
      return ctx.reply(box('Plugin Delete', [`Deleted: ${target}.js`, 'Plugins reloaded.']));
    }

    return ctx.reply(box('Plugin Manager', [
      `${ctx.prefix}plugin list`,
      `${ctx.prefix}plugin info <name>`,
      `${ctx.prefix}plugin del <name>`,
      '',
      'This is for plugins YOU add yourself (not built-in commands).',
      'Install from chat:',
      'Reply to a .js file with @plugin <name>'
    ]));
  }
};
