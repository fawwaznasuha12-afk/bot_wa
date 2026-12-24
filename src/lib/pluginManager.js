const fs = require('fs');
const path = require('path');
const { DB_DIR } = require('./store');

const MAX_PLUGIN_BYTES = 100 * 1024;
const NAME_RE = /^[a-z0-9][a-z0-9_-]{1,40}$/;
const AUDIT_FILE = path.join(DB_DIR, 'audit.log');

function sanitizeName(name) {
  const clean = String(name || '').trim().toLowerCase().replace(/\.js$/, '');
  if (!NAME_RE.test(clean)) return null;
  return clean;
}

function validatePluginCode(code) {
  if (typeof code !== 'string' || !code.trim()) return { ok: false, error: 'Empty file.' };
  if (Buffer.byteLength(code, 'utf8') > MAX_PLUGIN_BYTES) {
    return { ok: false, error: `File too large (max ${Math.round(MAX_PLUGIN_BYTES / 1024)} KB).` };
  }
  if (!/module\.exports\s*=/.test(code)) {
    return { ok: false, error: 'It must export module.exports.' };
  }
  if (!/execute\s*(\(|:|\s*=\s*(?:async\s+)?function)/.test(code)) {
    return { ok: false, error: 'It must define an execute function.' };
  }
  return { ok: true };
}

function pluginsDir() {
  return path.join(__dirname, '../../user_plugins');
}

function audit(event, detail = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...detail });
  console.log('[AUDIT]', line);
  try {
    if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
    fs.appendFileSync(AUDIT_FILE, line + '\n');
  } catch {}
}

function installPlugin(name, code, actor = '') {
  const clean = sanitizeName(name);
  if (!clean) return { ok: false, error: 'Invalid plugin name (use a-z, 0-9, _ or -).' };
  const check = validatePluginCode(code);
  if (!check.ok) return { ok: false, error: check.error };

  const dir = pluginsDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, `${clean}.js`);
  if (fs.existsSync(dest)) {
    return { ok: false, error: `Plugin "${clean}" already exists. Delete it first.` };
  }
  fs.writeFileSync(dest, code);
  audit('plugin.install', { name: clean, bytes: Buffer.byteLength(code, 'utf8'), by: actor });
  return { ok: true, file: `${clean}.js` };
}

function deletePlugin(name, actor = '') {
  const clean = sanitizeName(name);
  if (!clean) return { ok: false, error: 'Invalid plugin name.' };
  const dest = path.join(pluginsDir(), `${clean}.js`);
  if (!fs.existsSync(dest)) return { ok: false, error: `Plugin not found: ${clean}.js` };
  fs.unlinkSync(dest);
  audit('plugin.delete', { name: clean, by: actor });
  return { ok: true };
}

module.exports = {
  MAX_PLUGIN_BYTES,
  sanitizeName,
  validatePluginCode,
  installPlugin,
  deletePlugin,
  audit
};