const os = require('os');
const config = require('../config');
const { box } = require('../src/lib/ui');

function formatUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

module.exports = {
  name: 'infobot',
  alias: ['botinfo', 'status'],
  category: 'main',
  desc: 'Show bot status',
  async execute(ctx) {
    const mem = process.memoryUsage();
    const used = (mem.rss / 1024 / 1024).toFixed(1);
    const total = (os.totalmem() / 1024 / 1024).toFixed(0);
    await ctx.reply(box(`${config.botName} Status`, [
      `Name: ${config.botName}`,
      `Owner: ${config.ownerName}`,
      `Prefix: ${ctx.prefix}`,
      `Runtime: Node ${process.version}`,
      `Platform: ${os.platform()} ${os.arch()}`,
      `Bot uptime: ${formatUptime(process.uptime())}`,
      `System uptime: ${formatUptime(os.uptime())}`,
      `RAM: ${used} MB / ${total} MB`,
      `Plugins: ${ctx.plugins.length}`
    ]));
  }
};
