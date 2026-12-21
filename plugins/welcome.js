const { getGroup, setGroup } = require('../src/lib/groupSettings');
const { box } = require('../src/lib/ui');

module.exports = {
  name: 'welcome',
  alias: ['setwelcome'],
  category: 'group',
  desc: 'Configure welcome/goodbye messages',
  usage: '.welcome on|off | .welcome set <text>',
  groupOnly: true,
  groupAdminOnly: true,
  async execute(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase();
    const rest = ctx.args.slice(1).join(' ').trim();
    const g = getGroup(ctx.from, true);

    if (!sub || sub === 'status') {
      return ctx.reply(box('Welcome', [
        `Status: ${g.welcome?.on ? 'on' : 'off'}`,
        `Text: ${g.welcome?.text || '(default)'}`,
        '',
        `${ctx.prefix}welcome on`,
        `${ctx.prefix}welcome off`,
        `${ctx.prefix}welcome set Welcome @user to @group!`,
        '',
        'Placeholders: @user @group'
      ]));
    }

    if (sub === 'on' || sub === 'off') {
      g.welcome = g.welcome || { on: false, text: '' };
      g.welcome.on = sub === 'on';
      setGroup(ctx.from, { welcome: g.welcome });
      return ctx.reply(box('Welcome', [`Welcome messages: ${sub}`]));
    }

    if (sub === 'set') {
      if (!rest) return ctx.reply(box('Welcome', [`Usage: ${ctx.prefix}welcome set Welcome @user to @group!`]));
      g.welcome = g.welcome || { on: false, text: '' };
      g.welcome.text = rest;
      g.welcome.on = true;
      setGroup(ctx.from, { welcome: g.welcome });
      return ctx.reply(box('Welcome', ['Welcome text updated and enabled.', '', rest]));
    }

    if (sub === 'reset') {
      g.welcome = { on: g.welcome?.on || false, text: '' };
      setGroup(ctx.from, { welcome: g.welcome });
      return ctx.reply(box('Welcome', ['Welcome text reset to default.']));
    }

    return ctx.reply(box('Welcome', [
      `${ctx.prefix}welcome on|off`,
      `${ctx.prefix}welcome set <text>`,
      `${ctx.prefix}welcome reset`,
      `${ctx.prefix}welcome status`
    ]));
  }
};
