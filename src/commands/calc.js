const { box } = require('../lib/ui');

function safeCalc(expr) {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().%^]+$/.test(cleaned)) throw new Error('Invalid characters in expression.');
  if (cleaned.length > 100) throw new Error('Expression is too long.');
  // Replace ^ with ** for power
  const jsExpr = cleaned.replace(/\^/g, '**');
  // eslint-disable-next-line no-new-func
  const result = Function(`"use strict"; return (${jsExpr});`)();
  if (typeof result !== 'number' || !Number.isFinite(result)) throw new Error('Invalid result.');
  return result;
}

module.exports = {
  name: 'calc',
  alias: ['mathcalc', 'calculate'],
  category: 'tools',
  desc: 'Calculate a math expression',
  usage: '.calc 12*(5+2)',
  async execute(ctx) {
    const expr = ctx.text.trim();
    if (!expr) return ctx.reply(box('Calculator', [`Usage: ${ctx.prefix}calc <expression>`, 'Example: .calc 12*(5+2)']));
    try {
      const result = safeCalc(expr);
      await ctx.reply(box('Calculator', [`Expression: ${expr}`, 'Result:', '```', String(result), '```']));
    } catch (err) {
      await ctx.reply(box('Calculator', ['Invalid expression.', err.message]));
    }
  }
};
