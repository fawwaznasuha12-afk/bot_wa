
let browserPromise = null;
let chromium = null;
let unavailable = false;

function loadChromium() {
  if (chromium !== null || unavailable) return chromium;
  try {
    chromium = require('playwright').chromium;
  } catch (err) {
    unavailable = true;
    console.warn('[rich] playwright not available:', err.message);
  }
  return chromium;
}

async function getBrowser() {
  const c = loadChromium();
  if (!c) return null;
  if (!browserPromise) {
    browserPromise = c.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
      .catch((err) => {
        browserPromise = null;
        console.warn('[rich] failed to launch chromium:', err.message);
        return null;
      });
  }
  return browserPromise;
}

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  if (Number.isNaN(num) || full.length !== 6) return '56, 189, 248';
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function initials(text) {
  const parts = String(text || '?').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const BASE_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 820px; }
body {
  font-family: 'DejaVu Sans', 'Liberation Sans', system-ui, -apple-system, sans-serif;
  background: #070b14;
  color: #e6edf7;
  -webkit-font-smoothing: antialiased;
}
.card {
  position: relative;
  width: 820px;
  padding: 30px 34px 26px;
  background:
    radial-gradient(720px 320px at 88% -8%, rgba(var(--accent-rgb), .30), transparent 68%),
    radial-gradient(640px 320px at -10% 108%, rgba(var(--accent-rgb), .20), transparent 70%),
    linear-gradient(155deg, #111b2e 0%, #0a1120 52%, #0d1626 100%);
  overflow: hidden;
}
.card::before {
  content: '';
  position: absolute; inset: 0;
  border: 1px solid rgba(148,163,184,.18);
  border-radius: 0;
  pointer-events: none;
}
.topbar {
  position: absolute; top: 0; left: 0; right: 0; height: 5px;
  background: linear-gradient(90deg, var(--accent), rgba(var(--accent-rgb), .55), var(--accent));
}
.header { display: flex; align-items: center; gap: 18px; padding-bottom: 20px; border-bottom: 1px solid rgba(148,163,184,.16); }
.avatar {
  flex: 0 0 auto; width: 62px; height: 62px; border-radius: 18px;
  display: flex; align-items: center; justify-content: center;
  font-size: 23px; font-weight: 800; letter-spacing: .5px; color: #06101d;
  background: linear-gradient(140deg, var(--accent), rgba(var(--accent-rgb), .55));
  box-shadow: 0 10px 26px -10px var(--accent);
}
.heading { flex: 1 1 auto; min-width: 0; }
.title { font-size: 28px; font-weight: 800; letter-spacing: -.2px; color: #f8fbff; line-height: 1.15; }
.subtitle { margin-top: 6px; font-size: 14px; color: #93a4bd; line-height: 1.4; }
.badge {
  flex: 0 0 auto; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.1px;
  padding: 8px 14px; border-radius: 999px; color: #04121f; background: var(--accent);
  box-shadow: 0 8px 22px -12px var(--accent);
}
.chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 20px; }
.chip {
  flex: 1 1 0; min-width: 140px; padding: 12px 16px; border-radius: 14px;
  background: rgba(148,163,184,.09); border: 1px solid rgba(148,163,184,.16);
}
.chip .chip-value { font-size: 21px; font-weight: 800; color: #f1f7ff; line-height: 1.1; }
.chip .chip-label { margin-top: 4px; font-size: 11px; letter-spacing: .9px; text-transform: uppercase; color: #8fa1ba; }
.sections { margin-top: 22px; display: flex; flex-direction: column; gap: 18px; }
.section-title {
  display: flex; align-items: center; gap: 9px;
  font-size: 12px; font-weight: 800; letter-spacing: 1.4px; text-transform: uppercase;
  color: var(--accent); margin-bottom: 10px;
}
.section-title::before { content: ''; width: 4px; height: 15px; border-radius: 3px; background: var(--accent); }
.items { display: flex; flex-direction: column; gap: 7px; }
.item {
  display: flex; align-items: baseline; justify-content: space-between; gap: 16px;
  font-size: 14px; line-height: 1.45; padding: 9px 13px; border-radius: 11px;
  background: rgba(148,163,184,.075); border: 1px solid rgba(148,163,184,.10);
}
.item .label { color: #cdd9e8; word-break: break-word; }
.item .value { color: #f3f8ff; font-weight: 700; text-align: right; max-width: 60%; word-break: break-word; }
.item.plain { justify-content: flex-start; }
.item.plain .label { color: #c2d0e2; }
.item.mono .label, .mono { font-family: 'DejaVu Sans Mono', 'Liberation Mono', monospace; font-size: 13px; }
.command { color: var(--accent); font-weight: 700; }
.footer {
  margin-top: 22px; padding-top: 14px; border-top: 1px solid rgba(148,163,184,.16);
  display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px;
  font-size: 12px; color: #7e90a8;
}
.footer .hint { padding: 5px 11px; border-radius: 999px; background: rgba(148,163,184,.10); border: 1px solid rgba(148,163,184,.14); color: #a9bacd; }
`;

function buildHtml({ title, subtitle, badge, avatar, chips = [], sections = [], footer = [], accent = '#38bdf8' }) {
  const chipsHtml = chips.length
    ? `<div class="chips">${chips.map((c) => `<div class="chip"><div class="chip-value">${esc(c.value)}</div><div class="chip-label">${esc(c.label)}</div></div>`).join('')}</div>`
    : '';

  const secHtml = sections.map((sec) => {
    const items = (sec.items || []).map((it) => {
      if (typeof it === 'string') {
        return `<div class="item plain"><span class="label">${esc(it)}</span></div>`;
      }
      const mono = it.mono ? ' mono' : '';
      if (it.label === undefined || it.label === null || it.label === '') {
        return `<div class="item plain${mono}"><span class="label">${esc(it.value ?? '')}</span></div>`;
      }
      return `<div class="item${mono}"><span class="label">${esc(it.label)}</span><span class="value">${esc(it.value ?? '')}</span></div>`;
    }).join('');
    return `<div class="section"><div class="section-title">${esc(sec.title || '')}</div><div class="items">${items}</div></div>`;
  }).join('');

  const footHtml = footer.length
    ? `<div class="footer">${footer.map((f) => `<span class="hint">${esc(f)}</span>`).join('')}</div>`
    : '';

  return `<!doctype html><html><head><meta charset="utf-8"><style>${BASE_CSS}</style></head>
<body style="--accent:${esc(accent)};--accent-rgb:${hexToRgb(accent)}">
  <div class="card">
    <div class="topbar"></div>
    <div class="header">
      <div class="avatar">${esc(avatar || initials(title))}</div>
      <div class="heading">
        <div class="title">${esc(title || '')}</div>
        ${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ''}
      </div>
      ${badge ? `<div class="badge">${esc(badge)}</div>` : ''}
    </div>
    ${chipsHtml}
    <div class="sections">${secHtml}</div>
    ${footHtml}
  </div>
</body></html>`;
}

async function screenshotHtml(html, { timeout = 20000, maxHeight = 4200 } = {}) {
  const browser = await getBrowser();
  if (!browser) return null;
  const page = await browser.newPage({ viewport: { width: 820, height: 700 }, deviceScaleFactor: 2 });
  try {
    await page.setContent(html, { waitUntil: 'load', timeout });
    const height = Math.min(maxHeight, await page.evaluate(() => Math.ceil(document.body.scrollHeight)));
    const shot = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 820, height } });
    return Buffer.isBuffer(shot) ? shot : Buffer.from(shot);
  } finally {
    await page.close().catch(() => {});
  }
}

async function renderCard(spec, opts = {}) {
  if (String(process.env.RICH_CARDS || 'true').toLowerCase() === 'false') return null;
  try {
    const html = buildHtml(spec);
    return await screenshotHtml(html, opts);
  } catch (err) {
    console.warn('[rich] renderCard failed:', err.message);
    return null;
  }
}

async function closeBrowser() {
  if (!browserPromise) return;
  const b = await browserPromise.catch(() => null);
  browserPromise = null;
  if (b && typeof b.close === 'function') await b.close().catch(() => {});
}

const CAPTION_LIMIT = 1024;

async function sendCard(ctx, spec, fallbackText, opts = {}) {
  const caption = String(opts.caption ?? '').slice(0, CAPTION_LIMIT);
  const buf = await renderCard(spec);
  if (buf) {
    try {
      await ctx.send({ image: buf, caption }, opts.quoted ? { quoted: opts.quoted } : {});
      return true;
    } catch (err) {
      console.warn('[rich] send failed, falling back to text:', err.message);
    }
  }
  if (fallbackText) await ctx.reply(fallbackText);
  return false;
}

module.exports = { renderCard, buildHtml, screenshotHtml, sendCard, closeBrowser, esc, initials, BASE_CSS };
