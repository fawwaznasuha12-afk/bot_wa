const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const targets = ['index.js', 'config.js'];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

for (const sub of ['src', 'plugins', 'test', 'scripts']) {
  targets.push(...walk(path.join(root, sub)).map((f) => path.relative(root, f)));
}

let failed = 0;
for (const rel of targets) {
  const res = spawnSync(process.execPath, ['--check', path.join(root, rel)], { encoding: 'utf8' });
  if (res.status !== 0) {
    failed += 1;
    console.error(`Syntax error in ${rel}:\n${res.stderr || res.stdout}`);
  }
}

if (failed) {
  console.error(`${failed} file(s) failed syntax check.`);
  process.exit(1);
}
console.log(`Syntax OK: ${targets.length} JS files.`);