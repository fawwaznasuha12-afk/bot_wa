const { box } = require('../src/lib/ui');
const { siputzx, extractData } = require('../src/lib/siputzx');

const DEFAULT_MODEL = 'gpt-oss-120b';
const MAX_TEXT = 2000;

module.exports = {
  name: 'ai',
  alias: ['chat', 'gpt', 'duckai'],
  category: 'tools',
  desc: 'Chat with AI (GPT OSS 120B / DeepSeek / GLM / QwQ via SiputzX)',
  usage: '.ai <text> | .ai deepseek <text> | .ai glm <text>',
  async execute(ctx) {
    const args = ctx.args.map((s) => s.toLowerCase());
    let model = DEFAULT_MODEL;
    let text = ctx.text.trim();
    if (['deepseek', 'deepseekr1', 'qwq', 'qwq32b', 'glm', 'phi', 'phi2', 'gpt', 'gptoss120b'].includes(args[0])) {
      const choice = args.shift();
      model = choice;
      text = ctx.args.join(' ').trim();
    }
    if (!text) {
      return ctx.reply(box('AI', [
        `Usage: ${ctx.prefix}ai <text>`,
        `${ctx.prefix}ai deepseek <text>`,
        `${ctx.prefix}ai glm <text>`,
        `${ctx.prefix}ai qwq <text>`,
        '',
        'Default model: GPT OSS 120B'
      ]));
    }
    await ctx.react('⏳');
    try {
      let result;
      if (model === 'deepseek' || model === 'deepseekr1') result = await siputzx('/api/ai/deepseekr1', { prompt: text });
      else if (model === 'qwq' || model === 'qwq32b') result = await siputzx('/api/ai/qwq32b', { prompt: text });
      else if (model === 'glm') result = await siputzx('/api/ai/glm47flash', { prompt: text });
      else if (model === 'phi' || model === 'phi2') result = await siputzx('/api/ai/phi2', { prompt: text });
      else result = await siputzx('/api/ai/gptoss120b', { prompt: text });
      const data = extractData(result);
      const answer = String(data?.response || data?.message || data || '').slice(0, MAX_TEXT);
      if (!answer) throw new Error('AI returned no answer.');
      await ctx.react('✅');
      await ctx.reply(box('AI', [answer]));
    } catch (err) {
      await ctx.react('❌');
      await ctx.reply(box('AI Failed', [err.message]));
    }
  }
};