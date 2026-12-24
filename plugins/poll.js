const { box } = require('../src/lib/ui');
const polls = require('../src/lib/polls');

module.exports = {
  name: 'poll',
  alias: ['vote', 'voting'],
  category: 'group',
  desc: 'Create and manage a simple group poll',
  usage: '.poll <question> | <opt1> | <opt2>',
  groupOnly: true,
  groupAdminOnly: true,
  async execute(ctx) {
    const sub = (ctx.args[0] || '').toLowerCase();
    const rest = ctx.args.slice(1).join(' ').trim();
    const chatId = ctx.from;

    if (sub === 'status' || sub === 'result' || sub === 'results') {
      const p = polls.getActivePoll(chatId);
      if (!p) return ctx.reply(box('Poll', ['No active poll.']));
      const counts = p.options.map(() => 0);
      Object.values(p.votes || {}).forEach((idx) => {
        if (idx >= 0 && idx < counts.length) counts[idx] += 1;
      });
      const lines = [p.question, ''];
      p.options.forEach((opt, i) => {
        lines.push(`${i + 1}. ${opt} - ${counts[i]} vote${counts[i] === 1 ? '' : 's'}`);
      });
      lines.push('');
      lines.push('Vote with: vote <number>');
      return ctx.reply(box('Poll', lines));
    }

    if (sub === 'close' || sub === 'end') {
      const p = polls.closePoll(chatId);
      if (!p) return ctx.reply(box('Poll', ['No active poll.']));
      return ctx.reply(box('Poll Closed', [`Question: ${p.question}`, `Options: ${p.options.length}`]));
    }

    // Create a poll: .poll <question> | <opt1> | <opt2>
    const raw = ctx.text.trim();
    const parts = raw.split('|').map((s) => s.trim());
    if (parts.length < 3) {
      return ctx.reply(box('Poll', [
        'Create a poll:',
        `${ctx.prefix}poll Question? | Option A | Option B`,
        '',
        `Check results: ${ctx.prefix}poll status`,
        `Close poll: ${ctx.prefix}poll close`
      ]));
    }
    const question = parts[0];
    const options = parts.slice(1).filter(Boolean).slice(0, 10);
    if (!question || options.length < 2) {
      return ctx.reply(box('Poll', ['Need a question and at least 2 options.']));
    }
    const p = polls.savePoll(chatId, {
      question,
      options,
      votes: {},
      createdAt: Date.now(),
      createdBy: ctx.sender,
      active: true
    });
    const lines = [p.question, ''];
    p.options.forEach((opt, i) => lines.push(`${i + 1}. ${opt}`));
    lines.push('');
    lines.push('Vote with: vote <number>');
    return ctx.reply(box('Poll', lines));
  }
};