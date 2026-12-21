const { setGame, getGame, clearGame } = require('../src/lib/game');

const QUIZ = [
  { q: 'What is the capital of Indonesia?', a: 'jakarta' },
  { q: 'Which planet is closest to the Sun?', a: 'mercury' },
  { q: 'What is the largest mammal on Earth?', a: 'blue whale' },
  { q: 'How many continents are there?', a: '7' },
  { q: 'What gas do plants absorb from the atmosphere?', a: 'carbon dioxide' },
  { q: 'Who wrote "Romeo and Juliet"?', a: 'shakespeare' },
  { q: 'What is the chemical symbol for gold?', a: 'au' },
  { q: 'Which ocean is the largest?', a: 'pacific' },
  { q: 'How many sides does a hexagon have?', a: '6' },
  { q: 'What is the hardest natural substance?', a: 'diamond' }
];

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

module.exports = {
  name: 'game',
  alias: ['math', 'quiz', 'suit', 'giveup'],
  category: 'game',
  desc: 'Games: math / quiz / suit / giveup',
  usage: '.game math | .game quiz | .suit rock',
  async execute(ctx) {
    const sub = (['math', 'quiz', 'suit', 'giveup'].includes(ctx.command) ? ctx.command : (ctx.args[0] || '')).toLowerCase();
    const arg = (['math', 'quiz', 'suit', 'giveup'].includes(ctx.command) ? ctx.args[0] : ctx.args[1]) || '';

    if (sub === 'math') {
      const a = randInt(1, 50);
      const b = randInt(1, 50);
      const ops = ['+', '-', '*'];
      const op = ops[randInt(0, ops.length - 1)];
      let ans;
      if (op === '+') ans = a + b;
      else if (op === '-') ans = a - b;
      else ans = a * b;
      setGame(ctx.from, { type: 'math', answer: ans });
      return ctx.reply(`*Math*\n${a} ${op} ${b} = ?\n\nReply with the answer (no prefix). You have 2 minutes.\nType *give up* to end the game.`);
    }

    if (sub === 'quiz') {
      const item = QUIZ[randInt(0, QUIZ.length - 1)];
      setGame(ctx.from, { type: 'quiz', answer: item.a.toLowerCase() });
      return ctx.reply(`*Quiz*\n${item.q}\n\nReply with the answer (no prefix). You have 2 minutes.\nType *give up* to end the game.`);
    }

    if (sub === 'giveup' || sub === 'nyerah') {
      const g = getGame(ctx.from);
      if (!g) return ctx.reply('There is no active game in this chat.');
      clearGame(ctx.from);
      return ctx.reply(`Game over. The answer was *${g.answer}*.`);
    }

    if (sub === 'suit') {
      const choices = ['rock', 'paper', 'scissors'];
      const user = arg.toLowerCase();
      const aliases = { batu: 'rock', gunting: 'scissors', kertas: 'paper' };
      const pick = aliases[user] || user;
      if (!choices.includes(pick)) return ctx.reply(`Usage: ${ctx.prefix}suit rock|paper|scissors`);
      const bot = choices[randInt(0, 2)];
      let result;
      if (pick === bot) result = "It's a tie.";
      else if ((pick === 'rock' && bot === 'scissors') || (pick === 'scissors' && bot === 'paper') || (pick === 'paper' && bot === 'rock')) result = 'You win.';
      else result = 'You lose.';
      return ctx.reply(`*Rock Paper Scissors*\nYou: ${pick}\nBot: ${bot}\n\n${result}`);
    }

    return ctx.reply(`*Games*\n${ctx.prefix}game math — quick math question\n${ctx.prefix}game quiz — trivia question\n${ctx.prefix}suit rock|paper|scissors\n${ctx.prefix}game giveup — end the current game`);
  }
};
