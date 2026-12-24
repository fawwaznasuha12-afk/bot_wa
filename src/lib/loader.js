const fs = require('fs');
const path = require('path');

function readDirJs(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f));
}

function loadPlugins(dir) {
  const baseDir = path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
  const commandsDir = path.join(__dirname, '../commands');
  // `dir` remains the user-plugin folder (for installs/reloads). Core commands load from src/commands.
  const commandFiles = readDirJs(commandsDir).map((full) => ({ full, file: path.basename(full), source: 'core' }));
  const userFiles = readDirJs(baseDir).map((full) => ({ full, file: path.basename(full), source: 'user' }));
  const files = [...commandFiles, ...userFiles];

  const plugins = [];
  const seen = new Set();
  for (const { full, file, source } of files) {
    try {
      delete require.cache[require.resolve(full)];
      const mod = require(full);
      if (!mod || typeof mod !== 'object' || !mod.name || typeof mod.execute !== 'function') {
        console.warn(`[plugin] skipped ${file}: missing name/execute export`);
        continue;
      }
      mod._file = file;
      mod._source = source;
      if (seen.has(mod.name)) {
        console.warn(`[plugin] duplicate name ${mod.name} from ${file}, skipped`);
        continue;
      }
      seen.add(mod.name);
      plugins.push(mod);
    } catch (err) {
      console.error(`[plugin] failed to load ${file}:`, err.message);
    }
  }
  console.log(`[plugin] loaded ${plugins.length} plugin(s) (${commandFiles.length} core, ${userFiles.length} user)`);
  return plugins;
}

module.exports = { loadPlugins };
