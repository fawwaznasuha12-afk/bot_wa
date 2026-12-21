const fs = require('fs');
const path = require('path');

function loadPlugins(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
  const plugins = [];
  for (const file of files) {
    const full = path.join(dir, file);
    try {
      delete require.cache[require.resolve(full)];
      const mod = require(full);
      if (!mod || typeof mod !== 'object' || !mod.name || typeof mod.execute !== 'function') {
        console.warn(`[plugin] skipped ${file}: missing name/execute export`);
        continue;
      }
      mod._file = file;
      plugins.push(mod);
    } catch (err) {
      console.error(`[plugin] failed to load ${file}:`, err.message);
    }
  }
  console.log(`[plugin] loaded ${plugins.length} plugin(s)`);
  return plugins;
}

module.exports = { loadPlugins };
