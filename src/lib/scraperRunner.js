const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const SCRAPERS_DIR = path.join(__dirname, '../../scrapers');
const MEDIA_TMP_DIR = path.join('/tmp', 'rxnzzz-media');

function ensureMediaTmpDir() {
  if (!fs.existsSync(MEDIA_TMP_DIR)) fs.mkdirSync(MEDIA_TMP_DIR, { recursive: true });
  return MEDIA_TMP_DIR;
}

function listScrapers() {
  if (!fs.existsSync(SCRAPERS_DIR)) return [];
  return fs.readdirSync(SCRAPERS_DIR).filter((f) => f.endsWith('.js')).sort();
}

function resolveScraper(name) {
  if (!name) return null;
  const rawInput = String(name);
  // Never allow path traversal or absolute paths from chat input.
  if (rawInput.includes('/') || rawInput.includes('\\') || rawInput.includes('..')) return null;
  const files = listScrapers();
  const aliases = {
    tt: 'scrape-tiktokdownloader.js',
    tiktok: 'scrape-tiktokdownloader.js',
    ttdown: 'scrape-tiktokdownloader.js',
    tiktokdl: 'scrape-tiktokdownloader.js',
    ig: 'scrape-igdl.js',
    igdl: 'scrape-igdl.js',
    yt: 'scrape-ytdownloader.js',
    ytdl: 'scrape-ytdownloader.js',
    play: 'scrape-spotifysearch.js',
    spotsearch: 'scrape-spotifysearch.js',
    spotdl: 'scrape-spotifydownloader.js',
    mediafire: 'scrape-mediafiredl.js',
    githubdl: 'scrape-githubdl.js',
    githubstalk: 'scrape-githubstalk.js',
    tiktokstalk: 'scrape-ttstalk.js',
    pinterest: 'scrape-pinterestsearch.js',
    newspaper: 'canvas-newspapperTypography.js'
  };
  let raw = name.trim().toLowerCase().replace(/\.js$/, '');
  // number support
  if (/^\d+$/.test(raw)) {
    const files = listScrapers();
    const idx = parseInt(raw,10) - 1;
    if (files[idx]) return path.join(SCRAPERS_DIR, files[idx]);
  }
  if (aliases[raw]) {
    const p = path.join(SCRAPERS_DIR, aliases[raw]);
    if (fs.existsSync(p)) return p;
  }
  const candidates = [
    raw + '.js',
    `scrape-${raw}.js`,
    `canvas-${raw}.js`,
    raw
  ];
  for (const c of candidates) {
    const hit = files.find((f) => f.toLowerCase() === c.toLowerCase());
    if (hit) return path.join(SCRAPERS_DIR, hit);
  }
  // partial match
  const partial = files.find((f) => f.toLowerCase().includes(raw));
  if (partial) return path.join(SCRAPERS_DIR, partial);
  return null;
}

function loadModule(file) {
  if (!file || !path.resolve(file).startsWith(path.resolve(SCRAPERS_DIR) + path.sep)) {
    throw new Error('Scraper path is outside the scrapers directory.');
  }
  delete require.cache[require.resolve(file)];
  return require(file);
}

function getCallable(mod, file) {
  if (!mod) return null;
  if (typeof mod === 'function') return { fn: mod, type: 'function' };
  const preferred = [
    'default',
    'scrapeTikTok', 'search', 'scrapeSpotmp3Search', 'scrapeVideo',
    'apiProfile', 'scrapeHTMLProfile', 'generateVideo', 'run', 'scrape', 'fetch', 'getData'
  ];
  for (const k of preferred) {
    if (typeof mod[k] === 'function') return { fn: mod[k], type: k };
  }
  // first exported function
  for (const [k, v] of Object.entries(mod)) {
    if (typeof v === 'function') return { fn: v, type: k };
  }
  return null;
}

function runCli(file, args = [], timeoutMs = 120000) {
  return new Promise((resolve) => {
    const proc = spawn(process.execPath, [file, ...args], {
      cwd: path.dirname(file),
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { proc.kill('SIGKILL'); } catch {}
    }, timeoutMs);
    proc.stdout.on('data', (d) => { stdout += d.toString(); if (stdout.length > 200000) stdout = stdout.slice(-200000); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); if (stderr.length > 50000) stderr = stderr.slice(-50000); });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout: stdout.trim(), stderr: stderr.trim() });
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: 1, stdout: stdout.trim(), stderr: err.message });
    });
  });
}

function tryParseJson(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch {}
  // try to find JSON block
  const m = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])\s*$/);
  if (m) {
    try { return JSON.parse(m[1]); } catch {}
  }
  // line by line last json
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try { return JSON.parse(lines[i]); } catch {}
  }
  return null;
}

function formatResult(data, maxLen = 3500) {
  let text;
  if (typeof data === 'string') text = data;
  else text = JSON.stringify(data, null, 2);
  if (text.length > maxLen) text = text.slice(0, maxLen) + '\n... (truncated)';
  return text;
}

async function runScraper(name, input, options = {}) {
  const file = resolveScraper(name);
  if (!file) {
    return { ok: false, error: `Scraper not found: ${name}`, file: null };
  }
  const base = path.basename(file);
  const args = Array.isArray(input) ? input : (input ? [input] : []);

  // Special handling for known scrapers
  try {
    const src = fs.readFileSync(file, 'utf8');
    const hasExports = /module\.exports\s*=|exports\./.test(src);
    const looksCliAutoRun = /if\s*\(require\.main\s*===\s*module\)|require\.main\s*===\s*module/.test(src) ? false : /\bmain\s*\(/.test(src);
    // Avoid requiring CLI-only scripts that auto-execute on import
    if (!hasExports && looksCliAutoRun) {
      const cli = await runCli(file, args, options.timeoutMs || 120000);
      const parsed = tryParseJson(cli.stdout);
      if (cli.code === 0 || parsed) return { ok: true, file: base, type: parsed ? 'json' : 'text', data: parsed || cli.stdout || cli.stderr || '(no output)', stderr: cli.stderr };
      return { ok: false, file: base, error: parsed?.error || cli.stderr || cli.stdout || `Process exited with code ${cli.code}` };
    }

    const mod = loadModule(file);
    const callable = getCallable(mod);

    // canvas/newspaper
    if (base === 'canvas-newspapperTypography.js' && typeof mod.generateVideo === 'function') {
      const text = args.join(' ').trim();
      if (!text) return { ok: false, error: 'Usage: .sc newspaper <text>', file: base };
      const out = path.join(ensureMediaTmpDir(), `newspaper_${Date.now()}.mp4`);
      const result = await mod.generateVideo(text, { output: out });
      return { ok: true, file: base, type: 'file', mediaPath: result.output || out, mediaType: 'video', data: { output: result.output || out } };
    }

    // tiktok downloader
    if (base === 'scrape-tiktokdownloader.js' && typeof mod.scrapeTikTok === 'function') {
      const url = args[0];
      if (!url) return { ok: false, error: 'Usage: .sc tiktokdownloader <url>', file: base };
      const data = await mod.scrapeTikTok(url);
      return { ok: true, file: base, type: 'json', data };
    }

    // spotify search
    if (base === 'scrape-spotifysearch.js' && typeof mod.search === 'function') {
      const query = args.join(' ').trim();
      if (!query) return { ok: false, error: 'Usage: .sc spotifysearch <query>', file: base };
      const data = await mod.search(query, { limit: 10, maxPages: 1 });
      return { ok: true, file: base, type: 'json', data };
    }

    // spotify downloader
    if (base === 'scrape-spotifydownloader.js' && typeof mod.spotifyDownload === 'function') {
      const url = args[0];
      if (!url) return { ok: false, error: 'Usage: .sc spotifydownloader <spotify url>', file: base };
      const data = await mod.spotifyDownload(url);
      return { ok: true, file: base, type: 'json', data };
    }

    // mediafire
    if (base === 'scrape-mediafiredl.js' && typeof mod.mediafireDl === 'function') {
      const url = args[0];
      if (!url) return { ok: false, error: 'Usage: .sc mediafiredl <url>', file: base };
      const data = await mod.mediafireDl(url);
      return { ok: true, file: base, type: 'json', data };
    }

    // github dl
    if (base === 'scrape-githubdl.js' && typeof mod.githubDownloader === 'function') {
      const url = args[0];
      if (!url) return { ok: false, error: 'Usage: .sc githubdl <github repo url>', file: base };
      const data = await mod.githubDownloader(url);
      return { ok: true, file: base, type: 'json', data };
    }

    // youtube downloader
    if (base === 'scrape-ytdownloader.js' && typeof mod.scrapeVideo === 'function') {
      const url = args[0];
      if (!url) return { ok: false, error: 'Usage: .sc ytdownloader <youtube url>', file: base };
      const data = await mod.scrapeVideo(url);
      return { ok: true, file: base, type: 'json', data };
    }

    // github stalk
    if (base === 'scrape-githubstalk.js') {
      const username = args[0];
      if (!username) return { ok: false, error: 'Usage: .sc githubstalk <username>', file: base };
      if (typeof mod.apiProfile === 'function') {
        const data = await mod.apiProfile(username);
        return { ok: true, file: base, type: 'json', data };
      }
      if (typeof mod.scrapeHTMLProfile === 'function') {
        const data = await mod.scrapeHTMLProfile(username);
        return { ok: true, file: base, type: 'json', data };
      }
    }

    // Generic: if it exports a single-arg async function, try calling it
    if (callable && callable.type !== 'default') {
      // skip modules whose main export is clearly not a scraper entry
      const safeNames = ['search', 'scrape', 'run', 'fetch', 'getData', 'scrapeTikTok', 'scrapeSpotmp3Search', 'scrapeVideo', 'apiProfile', 'generateVideo'];
      if (safeNames.includes(callable.type) || typeof mod.default === 'function') {
        try {
          const inputArg = args.length <= 1 ? (args[0] || '') : args;
          const data = await callable.fn(inputArg, options.extra || {});
          return { ok: true, file: base, type: typeof data === 'object' ? 'json' : 'text', data };
        } catch (e) {
          // fall through to CLI
        }
      }
    }

    // Fallback: run as CLI
    const cli = await runCli(file, args, options.timeoutMs || 120000);
    const parsed = tryParseJson(cli.stdout);
    if (cli.code === 0 || parsed) {
      return { ok: true, file: base, type: parsed ? 'json' : 'text', data: parsed || cli.stdout || cli.stderr || '(no output)', stderr: cli.stderr };
    }
    return { ok: false, file: base, error: parsed?.error || cli.stderr || cli.stdout || `Process exited with code ${cli.code}` };
  } catch (err) {
    // last resort: CLI
    try {
      const cli = await runCli(file, args, options.timeoutMs || 120000);
      const parsed = tryParseJson(cli.stdout);
      if (cli.code === 0 || parsed) return { ok: true, file: base, type: parsed ? 'json' : 'text', data: parsed || cli.stdout || cli.stderr };
      return { ok: false, file: base, error: cli.stderr || cli.stdout || err.message };
    } catch (e2) {
      return { ok: false, file: base, error: err.message };
    }
  }
}

module.exports = { listScrapers, resolveScraper, runScraper, formatResult, runCli, tryParseJson };
