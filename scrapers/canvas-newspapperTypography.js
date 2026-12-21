#!/usr/bin/env node
'use strict';

/**
 * Name: Canvas Newspaper Typography
 * Creator: Razeerh
 * Type: Canvas
 * Description: Canvas render teks to newspaper
 * Note: Error? fix sendiri kalo gak sesuai? sesuain sendiri aja.
 **/

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { createRequire } = require('module');

const W = 576;
const H = 1024;
const FPS = 30;
const TOTAL_FRAMES = 630;
const HOLD_FRAMES = 32; // final slow-zoom hold (32 frames = 1.07 s)
const DURATION = +(TOTAL_FRAMES / FPS + 0.014).toFixed(3);
const HOOK_CX = 288;
const HOOK_CY = 512;

const BODY_X = 79;
const BODY_W = 390;
const BODY_FS = 15.5;
const BODY_LH = 22.4;
const HEAD_X = 79;
const HEAD_W = 436;

const C = {
  inkHead: '#211f1c',
  inkBody: '#3e3b36',
  inkMacro: '#403e39',
  inkHook: '#1f1c18',
  byline: '#625f58',
  bylineSmall: '#7a776f',
  masthead: '#4a4843',
  date: '#8b8881',
  rule: '#706d66',
  highlight: '#f2ef67',
  edge: '#e7e6df',
};

const DEFAULT_MUSIC_URL = 'https://www.image2url.com/r2/default/audio/1797771513793-f21fa80b-ef1d-4128-ae44-6dc44b8c896d.mp3';

// Local fallback
const LOCAL_MUSIC_NAME = 'ainsi_bass_la_vida.mp3';

// Gelasio (SorkinType/Gelasio) + Roboto (google/fonts), pinned to commit SHAs
const GELASIO_SHA = '7ab20e7e5c42791e603b9ee3201a0b49849cfdb2';
const ROBOTO_SHA = '113bac0943d5b85dcc6c2c01b48fae88d4b5c52a';
const fontSource = (file, rawPath, cdnPath, bytes, sha256) => ({
  file,
  raw: `https://raw.githubusercontent.com/${rawPath}/${file}`,
  cdn: `https://cdn.jsdelivr.net/gh/${cdnPath}/${file}`,
  bytes,
  sha256,
});
const FONT_SOURCES = {
  serif: fontSource('Gelasio-Regular.ttf', `SorkinType/Gelasio/${GELASIO_SHA}/fonts/ttf`, `SorkinType/Gelasio@${GELASIO_SHA}/fonts/ttf`, 147572, '48c797fbe0e07c48a18cb962e7bdfa23f19618327dddf54093265328dc9eb39d'),
  bold: fontSource('Gelasio-Bold.ttf', `SorkinType/Gelasio/${GELASIO_SHA}/fonts/ttf`, `SorkinType/Gelasio@${GELASIO_SHA}/fonts/ttf`, 148380, 'e0ef3addf1acf35f5c6aef2be00d0a2c01363bf70a5950e16650976051a0c462'),
  italic: fontSource('Gelasio-Italic.ttf', `SorkinType/Gelasio/${GELASIO_SHA}/fonts/ttf`, `SorkinType/Gelasio@${GELASIO_SHA}/fonts/ttf`, 160268, '1d8bda4ff258bb8251eae4f7d7500c8d97d084136192bb264bc2305168765d1b'),
  boldItalic: fontSource('Gelasio-BoldItalic.ttf', `SorkinType/Gelasio/${GELASIO_SHA}/fonts/ttf`, `SorkinType/Gelasio@${GELASIO_SHA}/fonts/ttf`, 160812, 'aa87e21b46aef3dcb50a68dc6e1946f0c0a9819d067e4be6a98a6daa8f5b3c16'),
  sans: fontSource('Roboto-Regular.ttf', `google/fonts/${ROBOTO_SHA}/ofl/roboto/static`, `google/fonts@${ROBOTO_SHA}/ofl/roboto/static`, 171676, '79e851404657dac2106b3d22ad256d47824a9a5765458edb72c9102a45816d95'),
  sansMed: fontSource('Roboto-Medium.ttf', `google/fonts/${ROBOTO_SHA}/ofl/roboto/static`, `google/fonts@${ROBOTO_SHA}/ofl/roboto/static`, 172064, 'f205cc511821ea56078a105557fcea6253129404d411c997e1866fbd006abb68'),
};
const FONT_FETCH_TIMEOUT_MS = 15000;
const MUSIC_FETCH_TIMEOUT_MS = 30000;
const MUSIC_MAX_BYTES = 80 * 1024 * 1024;

const F = {
  serif: 'NPBodySerif',
  bold: 'NPBodyBold',
  italic: 'NPBodyItalic',
  boldItalic: 'NPBodyBoldItalic',
  sans: 'NPBodySans',
  sansMed: 'NPBodySansMed',
};

const HOOK_STYLES = {
  Bold: { fam: F.bold, base: 31.65, box: 33 },
  Regular: { fam: F.serif, base: 36.76, box: 35 },
  BoldItalic: { fam: F.boldItalic, base: 30.72, box: 33 },
  Italic: { fam: F.italic, base: 35.5, box: 35 },
};

const STYLE_CYCLE = [
  'Bold', 'Regular', 'Bold', 'BoldItalic', 'Regular', 'Bold',
  'Regular', 'Italic', 'Bold', 'BoldItalic', 'Regular', 'Regular',
];

/* ------------------------------------------------------------------ */
/* Copy: absurd newspaper filler                                      */
/* ------------------------------------------------------------------ */

const FILLER = [
  'Nobody read it.', 'The dog was fine.', 'It was beige.',
  'The meeting was rescheduled four times and then cancelled.',
  'The permit, it turns out, was never filed.',
  'The investigation is ongoing, apparently.',
  'The mayor denied everything and then left the building.',
  'Sources say it was always like this.',
  'The app was updated. It is worse now.',
  'The corporation released a statement. Nobody read it.',
  'Authorities are urging calm, which is not helping.',
  'He was asked to return the trophy. He kept the trophy.',
  'Neighbors describe him as quiet, which is what they always say.',
  'The statue has been removed pending further discussion.',
  'An audit was mentioned briefly and then not mentioned again.',
  'The consultant fee was not disclosed. It was large.',
  'The email was sent to everyone, including the people it was about.',
  'CCTV captured something. Officers are reviewing it slowly.',
  'He said it twice. Nobody wrote it down.',
  'She won the appeal. The other thing is still being appealed.',
  'Three people clapped. Several others checked their phones.',
  'Most of it. Eventually.',
  'Sources say they were told there were no sources.',
  'The spokesperson smiled and said nothing that could be quoted.',
  'Police arrived three hours later. They had sandwiches.',
  'The contractor billed for work that is not visible to anyone.',
  'Funding has been allocated. Its current location is unknown.',
  'A van was seen leaving at speed. It was beige.',
  'A pigeon was briefly detained. It offered no statement.',
  'Local residents were surprised but not shocked. Mostly not shocked.',
  'Experts called the situation "not ideal" and left.',
  'The building has been there for years. Nobody noticed until now.',
  'A second van was also seen. Nobody mentioned this until now.',
  'The chairman called it unprecedented. It had happened twice before.',
  'The report is nineteen pages and solves nothing.',
  'Witnesses disagree on basically everything.',
  'The union was informed. The union was not surprised.',
  'A committee has been formed to look into the committee.',
  'The results were described as "mixed" by people who did not read them.',
  'It is unclear who approved it. It is clear who is sorry.',
  'The deadline passed quietly, surrounded by family.',
  'Nobody was charged but several people were deeply embarrassed.',
  'City council voted 4-3 to table the issue indefinitely.',
  'Her publicist says she is resting and reflecting on the experience.',
  'A full refund was promised to some of the affected customers.',
  'All parties described it as a misunderstanding.',
  'The suspect was later found at a nearby buffet.',
  'Officials confirmed the smell but not the source.',
  'The report was delayed by a meeting about the delay.',
  'The budget was balanced by removing the part that cost money.',
  'He described the transaction as routine. It was not routine.',
  'A source close to the situation is also close to the cafeteria.',
  'Critics called the plan ambitious. Supporters called it a plan.',
  'The ceremony was cancelled due to rain. Indoors.',
  'The explanation was clear to everyone who did not need it.',
  'The numbers were adjusted for inflation and also for optimism.',
  'The new policy takes effect immediately, retroactively.',
  'A study found that the study was inconclusive.',
  'The apology was printed on page twelve, below the crossword.',
  'Nobody remembers who approved the font.',
  'The committee praised the committee for its thoroughness.',
  'A fourth meeting was scheduled to discuss why the first three failed.',
  'The ribbon was cut. The ribbon was later returned.',
  'The figures were rounded up, then rounded down, then released.',
  'The public was invited to provide feedback, in writing, to no one.',
  'He was unavailable for comment and also for most meetings.',
  'The memo was marked urgent and then filed alphabetically under "later".',
  'The facts were described as optional. The adjectives were mandatory.',
  'The consultant delivered a binder. The binder was mostly dividers.',
  'A survey found that most people had not been asked.',
  'The map was accurate except for the roads.',
  'A subcommittee was formed to determine whether the committee existed.',
  'The decision was unanimous, apart from the people who disagreed.',
  'The vote was postponed until after the vote.',
  'Everything was under control, according to the person hiding.',
  'The warning signs were removed for being too negative.',
  'The office reopened. Nobody could tell.',
  'The minutes were lost. The hour was also lost.',
  'She blamed her assistant. The assistant has since resigned.',
  'Nobody had asked about the dog.',
  'The dog was fine.',
  'He resigned "to spend more time with his investments."',
  'A local man claims responsibility. Police are not convinced.',
  'The official timeline, which also does not mention the statue, is attached.',
  'The public was thanked for its patience and asked for more.',
  'The meeting ended early when someone read the agenda aloud.',
  'The numbers did not add up, so they were given more time.',
  'A spokesperson confirmed that a spokesperson would be appointed.',
  'The inquiry is ongoing, apparently, and also expensive.',
  'The process is ongoing, apparently.',
  'The situation is fluid, according to a source standing in it.',
  'The results will be released soon, according to last year\'s schedule.',
  'A mistake was made, according to the person who made it, who is also investigating it.',
  'The plan was praised as bold by the people who wrote the plan.',
  'The report, nineteen pages long, concludes that more reporting is needed.',
  'The explanation was three sentences long and one of them was an apology.',
  'A witness described the scene as "a scene".',
  'The inquiry will conclude after it determines what it was inquiring about.',
  'The public record was updated in pencil.',
  'Nobody could remember who had brought the sandwiches.',
  'The figures were described as preliminary, final, and subject to change.',
  'The review found that the review had been reviewed.',
  'Officials say the delay is temporary and has been extended indefinitely.',
];

const MASTHEADS = [
  'GREATER AREA TODAY', 'THE LIBERTY CITY LEDGER', 'DAILY DRIVEL',
  'THE HONKING GAZETTE', 'THE REGIONAL MURMUR', 'THE BLUFFINGTON POST',
  'SAN ANDREAS CHRONICLE', 'NATIONAL CONFUSER', 'THE SHRIEKING HERALD',
  'THE EVENING RUBBISH', 'THE DAILY GRIVEL', 'THE DAILY NONSENSE',
  'THE UNNECESSARY TIMES', 'THE MORNING MUMBLE', 'THE EVENING ALIBI',
  'THE SUNDAY OVERSIGHT', 'THE AFTERNOON APOLOGY', 'THE CITIZEN\'S DILEMMA',
  'THE METROPOLITAN SHRUG', 'THE COUNTY CONTRADICTION', 'THE LATE EDITION',
  'THE PUBLIC RECORD (UNVERIFIED)', 'THE WEEKLY REGRET', 'THE MUNICIPAL GAZETTE',
  'THE STANDARD EXCUSE', 'THE NATIONAL PASSIVE VOICE', 'THE BREAKING NEWS-LETTER',
  'THE POST-MERIDIAN', 'THE JOURNAL OF MODEST CLAIMS', 'THE BLUFFINGTON POST',
  'THE EVENING RUBBISH', 'GREATER AREA TODAY', 'THE DAILY GRIVEL',
];

const BYLINES = [
  '— Filed From Outside The Building',
  '— Crime & Nonsense Desk',
  '— Unconfirmed Sources Unit',
  '— By Our Least Caffeinated Reporter',
  '— By The Deputy Investigations Editor',
  '— By A Man With A Recorder',
  '— Reported From A Parking Structure',
  '— Staff Reporter (Third Week)',
  '— Our Correspondent, Allegedly',
  '— From Our Embassy Of Rumor',
  '— Investigative Team (Redacted)',
  '— The Thursday Desk',
  '— Filed Under "Probably"',
  '— By Anonymous (Not Our Usual Anonymous)',
  '— Regional Affairs, Loosely Defined',
  '— By Our Man In The Hallway',
  '— The Editor\'s Second Cousin',
  '— Wire Services, Unplugged',
  '— Killed By The Copy Desk, Twice',
  '— By A Person Who Was Standing There',
  '— From The Desk Of Later',
];

const ZOOM_BYLINES = [
  '— The One In The Newsroom Did This',
  '— Filed By The One In The Newsroom Who Did This',
  '— From The Desk Of The One In The Newsroom',
  '— The One In The Newsroom, Allegedly',
];

const SUBQUOTES = [
  'The official statement contained three facts, seven adjectives, and one apology for the adjectives.',
  'Sources close to the situation say the situation is close to sources.',
  'A source who asked not to be named was, in fact, very eager to be named.',
  'The following account has been approved by nobody and reviewed by everyone.',
  'It was unclear at press time whether anything had happened at all.',
  'This article was fact-checked by a man with a clipboard and a hunch.',
];

const STD_TEMPLATES = [
  { before: '“A local man claims responsibility.', after: 'Police are not convinced”' },
  { before: '“The spokesperson smiled and said nothing that could be quoted', after: '', quoteAfter: true },
  { before: '“An audit was mentioned briefly and', after: 'then not mentioned again”' },
  { before: '“The meeting was rescheduled four times and then cancelled.', after: '', quoteAfter: true },
  { before: '“A van was seen leaving at speed.', after: 'It was beige”' },
  { before: '“Her', after: 'publicist says she is resting and reflecting on the experience”' },
  { before: '“Local residents were surprised but not', after: 'shocked. Mostly not shocked”' },
  { before: '“The investigation', after: 'is ongoing, apparently”' },
  { before: '“Ghost of accountability whispers', after: '', quoteAfter: true },
  { before: '“He was asked to return the trophy. He kept', after: 'the trophy”' },
  { before: '“The app', after: 'was updated. It is worse now”' },
  { before: '“The report, nineteen pages long, concludes that', after: '', quoteAfter: true },
  { before: '“Mayor denies involvement in', after: '', quoteAfter: true },
  { before: '“City council voted 4-3 to table the issue indefinitely.', after: '', quoteAfter: true },
  { before: '“Nobody was charged but several people were deeply embarrassed.', after: '', quoteAfter: true },
  { before: '“Sources confirm', after: 'was always the plan”' },
  { before: '“The building has been there for years. Nobody noticed until now.', after: '', quoteAfter: true },
  { before: '“The official statement contained three facts, seven adjectives, and one apology for the adjectives.', after: '', quoteAfter: true },
  { before: '“The deadline passed quietly,', after: 'surrounded by family”' },
  { before: '“A study found that', after: 'the study was inconclusive”' },
  { before: '“The apology was printed on page twelve,', after: 'below the crossword”' },
  { before: '“Critics called the plan ambitious.', after: 'Supporters called it a plan”' },
  { before: '“He resigned to spend more time with his investments.', after: '', quoteAfter: true },
  { before: '“A second van was also seen.', after: 'Nobody mentioned this until now”' },
  { before: '“The chairman called it unprecedented.', after: 'It had happened twice before”' },
  { before: '“The union was informed.', after: 'It was not surprised”' },
  { before: '“The suspect was later found at a nearby buffet.', after: '', quoteAfter: true },
  { before: '“Everyone is talking about', after: 'and nobody can say why”' },
  { before: '“The mayor\'s office declined to comment, then commented at length on', after: '', quoteAfter: true },
  { before: '“A full refund was promised to some of the affected customers.', after: '', quoteAfter: true },
  { before: '“It is unclear who approved', after: 'and clear who is sorry”' },
  { before: '“The union has confirmed that', after: 'was not in the budget”' },
  { before: '“A committee will now investigate why', after: 'took quite so long”' },
  { before: '“Nobody told the mayor about', after: 'and he has thoughts”' },
  { before: '“The figures were released in a sealed envelope marked', after: '', quoteAfter: true },
  { before: '“A source familiar with the matter described', after: 'as "a matter"”' },
  { before: '“The permit was approved, then unapproved, then', after: 'was approved again”' },
  { before: '“Experts have concluded that', after: 'is technically possible, unfortunately”' },
  { before: '“The office of the mayor has no record of', after: 'or of the mayor”' },
  { before: '“Witnesses say the argument began over', after: 'and ended over lunch”' },
];

const ZOOM_PREFIXES = [
  'The report:', 'Sources say:', 'The filing:', 'The update:', 'The mayor\'s office:',
  'The statement:', 'The ministry:', 'The spokesperson:', 'The audit found:',
  'A witness said:', 'The memo added:', 'The notice read:', 'Late bulletin:',
  'The fine print:', 'The official line:',
];

const ZOOM_SUFFIXES = [
  'was right all along', 'did not respond to questions', 'could not be reached for comment',
  'was not available for comment', 'and nobody was surprised', 'was never filed',
  'has not been seen since', 'did not attend the meeting', 'would not confirm the report',
  'said it was all a misunderstanding', 'and the dog was fine', 'is now under review',
];

const ZOOM_POSTS = [
  'all along, officials said.', 'and nobody was surprised.',
  'outside the building, according to sources.', 'which explains everything.',
  'details at eleven.', 'not pictured.', 'and the rest was redacted.',
  'until further notice, apparently.',
];

const GIANT_HEADLINES = [
  'Mayor re-elected, everything else postponed',
  'Nothing is functioning, report finds',
  'Police announce plan to announce plan',
  'Everyone else\'s product launch goes ahead',
  'Local man claims responsibility for everything',
  'City council votes to table the table',
  'Area man unelected, pledges to remain unelected',
  'New policy takes effect yesterday',
  'The investigation enters its ninth year',
  'Experts call situation "not ideal"',
  'Committee formed to investigate committee',
  'Report concludes report is inconclusive',
  'Mayor denies everything, then leaves building',
  'Second van also seen, nobody mentions it',
  'Statue removed pending further discussion',
  'Sources say there are no sources',
  'Nobody noticed until now',
  'The apology was printed on page twelve',
  'Audit mentioned briefly, then not mentioned again',
  'The building has been there for years',
  'Ghost of accountability whispers, again',
  'Deadline passes quietly, surrounded by family',
  'The dog was fine, sources confirm',
  'Mayor\'s office comments at length after declining to comment',
  'The numbers did not add up, so they were given more time',
  'City unveils plan to make a plan',
  'Nobody read the report, report finds',
  'Public invited to comment, in writing, to no one',
];

const INLINE_PREFIXES = [
  'The report added:', 'A witness said:', 'The statement read:', 'Sources confirmed:',
  'Officials insisted:', 'The memo continued:', 'The update noted:',
  'The spokesperson added:', 'The filing explained:', 'The notice went on:',
  'The minutes recorded:', 'The label read:', 'The footnote added:',
];

const INLINE_SUFFIXES = [
  'and nobody was surprised.', 'which explains everything.',
  'and then left the building.', 'according to the schedule.',
  'and the dog was fine.', 'before answering a different question.',
  'and the meeting was adjourned.', 'which is not ideal.',
  'until further notice, apparently.', 'and the permit was never filed.',
  'which changed nothing at all.', 'and everyone checked their phones.',
  'and the rest was redacted.',
];

/* ------------------------------------------------------------------ */
/* Small utilities                                                    */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed, n) {
  let x = (seed ^ Math.imul((n + 1) | 0, 0x9e3779b1)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b) >>> 0;
  x ^= x >>> 13;
  return x >>> 0;
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function sanitizeText(raw) {
  let t = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/[ \t\u00a0]+/g, ' ')
    .trim();
  if (!t) throw new Error('Hook text is empty.');
  const MAX = 220;
  if (t.length > MAX) {
    t = t.slice(0, MAX - 1).replace(/\s+\S*$/, '').trimEnd() + '…';
  }
  return t;
}

function loadCanvas() {
  const errors = [];
  try { return require('@napi-rs/canvas'); } catch (e) { errors.push(e.message); }
  for (const base of [__dirname, process.cwd()]) {
    try {
      const req = createRequire(path.join(base, 'package.json'));
      return req('@napi-rs/canvas');
    } catch (e) { errors.push(e.message); }
  }
  throw new Error('Cannot load @napi-rs/canvas. Run: npm install @napi-rs/canvas\n' + errors[0]);
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function fontCacheDir() {
  if (process.env.NEWSPAPER_CACHE_DIR) return path.resolve(process.env.NEWSPAPER_CACHE_DIR);
  const home = os.homedir();
  return home
    ? path.join(home, '.cache', 'canvas-newspapperTypography')
    : path.join(os.tmpdir(), 'canvas-newspapperTypography');
}

function readCachedFont(src) {
  try {
    const buf = fs.readFileSync(path.join(fontCacheDir(), 'fonts', src.file));
    if (buf.length === src.bytes && sha256Hex(buf) === src.sha256) return buf;
  } catch (e) { /* not cached yet */ }
  return null;
}

async function fetchFont(src) {
  const errors = [];
  for (const url of [src.raw, src.cdn]) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS),
        headers: { 'user-agent': 'canvas-newspapperTypography' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length !== src.bytes || sha256Hex(buf) !== src.sha256) {
        throw new Error(`integrity check failed (${buf.length} bytes)`);
      }
      const dir = path.join(fontCacheDir(), 'fonts');
      fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, src.file);
      const tmp = `${dest}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, buf);
      fs.renameSync(tmp, dest);
      return buf;
    } catch (e) {
      errors.push(`${new URL(url).host}: ${e.message}`);
    }
  }
  throw new Error(`Could not download font ${src.file}. Check your connection.\n  ` + errors.join('\n  '));
}

let ENV_PROMISE = null;
function getEnv(options = {}) {
  if (ENV_PROMISE) return ENV_PROMISE;
  ENV_PROMISE = (async () => {
    const canvas = loadCanvas();
    if (typeof fetch !== 'function' || typeof AbortSignal.timeout !== 'function') {
      throw new Error('Node.js 18+ is required (global fetch unavailable).');
    }
    const keys = Object.keys(FONT_SOURCES);
    const buffers = new Map();
    for (const key of keys) {
      const cached = readCachedFont(FONT_SOURCES[key]);
      if (cached) buffers.set(key, cached);
    }
    const missing = keys.filter((key) => !buffers.has(key));
    const status = typeof options.onStatus === 'function' ? options.onStatus : null;
    if (missing.length && status) {
      status(`fonts: downloading ${missing.length} file(s) from GitHub (first run, cached afterwards)…`);
    }
    const t0 = Date.now();
    const fetched = await Promise.all(missing.map((key) => fetchFont(FONT_SOURCES[key])));
    missing.forEach((key, i) => buffers.set(key, fetched[i]));
    for (const key of keys) canvas.GlobalFonts.register(buffers.get(key), F[key]);
    if (missing.length && status) {
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      status(`fonts: ready (${missing.length} file(s) in ${secs}s, cache: ${fontCacheDir()})`);
    }
    return { ...canvas };
  })();
  return ENV_PROMISE.catch((err) => {
    ENV_PROMISE = null;
    throw err;
  });
}

/* ------------------------------------------------------------------ */
/* Text measurement & wrapping                                        */
/* ------------------------------------------------------------------ */

function wrapText(ctx, text, maxW, maxLines) {
  const words = String(text == null ? '' : text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  const fits = (s) => ctx.measureText(s).width <= maxW;
  const pushLong = (word) => {
    let part = '';
    for (const ch of word) {
      if (part && !fits(part + ch)) { lines.push(part); part = ch; } else part += ch;
    }
    return part;
  };
  for (const w of words) {
    if (!cur) {
      cur = fits(w) ? w : pushLong(w);
    } else if (fits(cur + ' ' + w)) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = fits(w) ? w : pushLong(w);
    }
  }
  if (cur) lines.push(cur);
  const limit = maxLines == null ? Infinity : maxLines;
  if (lines.length > limit) {
    const out = lines.slice(0, limit);
    let last = out[limit - 1];
    while (last.length > 1 && ctx.measureText(last + '…').width > maxW) {
      last = last.replace(/\s*\S+$/, '');
    }
    out[limit - 1] = last.replace(/[\s,;:—–-]+$/, '') + '…';
    return out;
  }
  return lines;
}

const LINE_BANKS = new Map();

function getLineBank(ctx, fam, fs, maxW) {
  const key = `${fam}|${fs}|${maxW}`;
  let bank = LINE_BANKS.get(key);
  if (!bank) {
    ctx.font = `400 ${fs}px ${fam}`;
    bank = wrapText(ctx, FILLER.join(' '), maxW);
    LINE_BANKS.set(key, bank);
  }
  return bank;
}

function pickBankOffset(bank, count, rng, sentenceStart) {
  const maxOff = Math.max(0, bank.length - count);
  if (maxOff <= 0) return 0;
  const off = Math.floor(rng() * maxOff);
  if (sentenceStart) {
    for (let k = 0; k < 28 && off + k <= maxOff; k++) {
      if (/^[A-Z]|^["“][A-Z]/.test(bank[off + k])) return off + k;
    }
  }
  return off;
}

function makeBodyLines(ctx, rng, fam, fs, maxW, count, sentenceStart) {
  if (count <= 0) return [];
  const bank = getLineBank(ctx, fam, fs, maxW);
  const off = pickBankOffset(bank, count, rng, sentenceStart);
  return bank.slice(off, off + count);
}

/* ------------------------------------------------------------------ */
/* Hook layout (fixed centre ~288,512; supports wrapped long hooks)   */
/* ------------------------------------------------------------------ */

const HOOK_MAXW = 416;

function fitHook(mctx, text, styleKey) {
  const st = HOOK_STYLES[styleKey];
  const fontAt = (s) => `400 ${s}px ${st.fam}`;
  mctx.letterSpacing = '0px';
  mctx.font = fontAt(st.base);
  const m0 = mctx.measureText(text);
  const ink0 = m0.actualBoundingBoxLeft + m0.actualBoundingBoxRight;
  let fs = st.base;
  let lines = null;

  if (ink0 <= HOOK_MAXW) {
    lines = [text];
  } else {
    const fs1 = Math.floor((st.base * HOOK_MAXW / ink0) * 4) / 4;
    if (fs1 >= st.base * 0.72) {
      fs = fs1;
      lines = [text];
    } else {
      const tiers = [
        { n: 2, min: 0.72 }, { n: 3, min: 0.55 }, { n: 4, min: 0.45 },
        { n: 5, min: 0.38 }, { n: 6, min: 0.32 },
      ];
      let fallback = null;
      for (const tier of tiers) {
        let best = null;
        for (let s = st.base; s >= 11; s -= 0.25) {
          mctx.font = fontAt(s);
          const ls = wrapText(mctx, text, HOOK_MAXW);
          if (ls.length <= tier.n) { best = { fs: s, lines: ls }; break; }
        }
        if (best) {
          if (!fallback) fallback = best;
          if (best.fs >= st.base * tier.min) { fs = best.fs; lines = best.lines; break; }
        }
      }
      if (!lines) {
        const b = fallback || { fs: 11, lines: wrapText(mctx, text, HOOK_MAXW) };
        fs = b.fs; lines = b.lines;
      }
    }
  }

  const boxH = Math.max(22, Math.round(st.box + (fs - st.base) * 0.8));
  const gap = Math.round(fs * 0.2);
  const blockH = lines.length * boxH + (lines.length - 1) * gap;
  const top = HOOK_CY - blockH / 2;
  mctx.font = fontAt(fs);
  const items = lines.map((t, i) => {
    const m = mctx.measureText(t);
    const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const width = ink + 9;
    const boxTop = top + i * (boxH + gap);
    return {
      text: t,
      width,
      left: (W - width) / 2,
      boxTop,
      boxH,
      baseline: boxTop + boxH - 6,
    };
  });
  const x0 = Math.min(...items.map((it) => it.left));
  const x1 = Math.max(...items.map((it) => it.left + it.width));
  return {
    styleKey, fam: st.fam, fs, items, boxH, gap,
    top: items[0].boxTop,
    bottom: items[items.length - 1].boxTop + boxH,
    x0, x1,
  };
}

function buildHooks(env, text) {
  const mctx = env.createCanvas(8, 8).getContext('2d');
  const hooks = {};
  for (const styleKey of Object.keys(HOOK_STYLES)) {
    hooks[styleKey] = fitHook(mctx, text, styleKey);
  }
  return hooks;
}

function drawHook(ctx, hook) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.highlight;
  for (const it of hook.items) {
    ctx.fillRect(it.left, it.boxTop, it.width, it.boxH);
  }
  ctx.fillStyle = C.inkHook;
  ctx.font = `400 ${hook.fs}px ${hook.fam}`;
  for (const it of hook.items) {
    ctx.fillText(it.text, it.left + 4.5, it.baseline);
  }
}

function drawClosingQuote(ctx, hook) {
  const last = hook.items[hook.items.length - 1];
  ctx.font = `400 ${hook.fs * 1.04}px ${hook.fam}`;
  ctx.fillStyle = C.inkHook;
  ctx.textAlign = 'left';
  ctx.fillText('”', last.left + last.width + 1.5, last.baseline - 1);
}

/* ------------------------------------------------------------------ */
/* Paper texture                                                      */
/* ------------------------------------------------------------------ */

function makePaper(env, rng) {
  const c = env.createCanvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const mkGrid = (cols, rows) => {
    const g = new Float32Array((cols + 1) * (rows + 1));
    for (let i = 0; i < g.length; i++) g[i] = rng();
    return g;
  };
  const sample = (g, cols, fx, fy) => {
    const x0 = fx | 0, y0 = fy | 0;
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const i = y0 * (cols + 1) + x0;
    const a = g[i], b = g[i + 1], cc = g[i + cols + 1], d = g[i + cols + 2];
    const top = a + (b - a) * sx;
    const bot = cc + (d - cc) * sx;
    return top + (bot - top) * sy;
  };

  const gw = 18, gh = 32;
  const gw2 = 56, gh2 = 100;
  const coarse = mkGrid(gw, gh);
  const fine = mkGrid(gw2, gh2);

  for (let y = 0; y < H; y++) {
    const fy1 = (y / H) * gh, fy2 = (y / H) * gh2;
    const dy = Math.abs((y - 512) / 512);
    for (let x = 0; x < W; x++) {
      const n1 = sample(coarse, gw, (x / W) * gw, fy1);
      const n2 = sample(fine, gw2, (x / W) * gw2, fy2);
      const dx = Math.abs((x - 288) / 288);
      const dark = 25 * Math.pow(dy, 2.6) + 5 * Math.pow(dx, 2.4) + 8 * Math.pow(dx * dy, 1.2);
      const mott = (n1 - 0.5) * 6.5 + (n2 - 0.5) * 3.2;
      const grain = (rng() + rng() + rng() - 1.5) * 2.0;
      const v = 238.6 + mott + grain - dark;
      const i = (y * W + x) * 4;
      data[i] = clampByte(v + 1.4);
      data[i + 1] = clampByte(v + 1.4);
      data[i + 2] = clampByte(v - 5.4);
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ------------------------------------------------------------------ */
/* Shared page pieces                                                 */
/* ------------------------------------------------------------------ */

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function randomDate(rng) {
  const d = 1 + Math.floor(rng() * 28);
  const mon = Math.floor(rng() * 12);
  const year = 1987 + Math.floor(rng() * 38);
  const vol = 100 + Math.floor(rng() * 900);
  const no = 10 + Math.floor(rng() * 90);
  return `${DAYS[Math.floor(rng() * 7)]} · ${MONTHS[mon]} ${d} ${year} · VOL.${vol} NO.${no}`;
}

function drawMasthead(ctx, rng, mastBaseline, dateBaseline) {
  const name = pick(MASTHEADS, rng);
  let fs = 9.0;
  ctx.textAlign = 'center';
  ctx.letterSpacing = '0.85px';
  ctx.font = `400 ${fs}px ${F.sansMed}`;
  while (ctx.measureText(name).width > 336 && fs > 6.4) {
    fs -= 0.25;
    ctx.font = `400 ${fs}px ${F.sansMed}`;
  }
  ctx.fillStyle = C.masthead;
  ctx.fillText(name, 288, mastBaseline);
  ctx.font = `400 7.3px ${F.sans}`;
  ctx.letterSpacing = '0.8px';
  ctx.fillStyle = C.date;
  ctx.fillText(randomDate(rng), 288, dateBaseline);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawByline(ctx, rng, x, baseline, doubleLine) {
  ctx.textAlign = 'left';
  if (doubleLine) {
    ctx.font = `400 9.5px ${F.italic}`;
    ctx.fillStyle = C.bylineSmall;
    ctx.fillText('“' + pick(SUBQUOTES, rng) + '”', x, baseline, 454);
    ctx.font = `400 11px ${F.italic}`;
    ctx.fillStyle = C.byline;
    ctx.fillText(pick(BYLINES, rng), x, baseline + 17, 430);
  } else {
    ctx.font = `400 10.5px ${F.italic}`;
    ctx.fillStyle = C.byline;
    ctx.fillText(pick(BYLINES, rng), x, baseline, 430);
  }
}

function drawBodyLines(ctx, lines, x, firstBaseline, lineH, fam, fs, color) {
  ctx.font = `400 ${fs}px ${fam}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, firstBaseline + i * lineH);
  }
}

function drawFilledBody(ctx, rng, x, firstBaseline, lineH, fam, fs, maxW, color, endY, sentenceStart) {
  const count = Math.max(0, Math.ceil((endY + 18 - firstBaseline) / lineH));
  if (!count) return;
  const lines = makeBodyLines(ctx, rng, fam, fs, maxW, count, sentenceStart);
  drawBodyLines(ctx, lines, x, firstBaseline, lineH, fam, fs, color);
}

function drawInlineParts(ctx, hook, fontStr, prefix, suffix, color) {
  ctx.font = fontStr;
  ctx.fillStyle = color || C.inkMacro;
  ctx.textAlign = 'right';
  if (prefix) ctx.fillText(prefix, hook.x0 - 9, hook.items[0].baseline);
  ctx.textAlign = 'left';
  if (suffix) ctx.fillText(suffix, hook.x1 + 9, hook.items[hook.items.length - 1].baseline);
}

/* ------------------------------------------------------------------ */
/* Layout 1: classic front page                                       */
/* ------------------------------------------------------------------ */

function renderFront(ctx, rng, page) {
  const hook = page.hook;
  const italic = hook.styleKey === 'BoldItalic' || hook.styleKey === 'Italic';
  const headFam = italic ? F.boldItalic : F.bold;
  const headFS = italic ? 32.5 : (hook.styleKey === 'Bold' ? 34 : 33.2);
  const headLH = italic ? 42.5 : 43.2;
  const headFont = `400 ${headFS}px ${headFam}`;

  const tpl = pick(STD_TEMPLATES, rng);
  ctx.font = headFont;
  const before = wrapText(ctx, tpl.before, HEAD_W, 4);
  const after = tpl.after ? wrapText(ctx, tpl.after, HEAD_W, 4) : [];

  const hookFirst = hook.items[0].baseline;
  const hookLast = hook.items[hook.items.length - 1].baseline;
  const firstBaseline = hookFirst - before.length * headLH;
  const lastBaseline = hookLast + after.length * headLH;
  const ruleY = Math.round(firstBaseline - (italic ? 27 : 35));
  const mastBaseline = Math.round(ruleY - 49);
  const dateBaseline = Math.round(ruleY - 31);

  // Tail of the previous article.
  const tailEnd = mastBaseline - 34;
  const nTail = Math.max(3, Math.floor((tailEnd - 8) / BODY_LH) + 1);
  const tailStart = tailEnd - (nTail - 1) * BODY_LH;
  const tailLines = makeBodyLines(ctx, rng, F.serif, BODY_FS, BODY_W, nTail, true);
  drawBodyLines(ctx, tailLines, BODY_X, tailStart, BODY_LH, F.serif, BODY_FS, C.inkBody);

  drawMasthead(ctx, rng, mastBaseline, dateBaseline);

  ctx.fillStyle = C.rule;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(HEAD_X, ruleY, 417, 1);
  ctx.globalAlpha = 1;

  ctx.font = headFont;
  ctx.fillStyle = C.inkHead;
  ctx.textAlign = 'left';
  for (let i = 0; i < before.length; i++) ctx.fillText(before[i], HEAD_X, firstBaseline + i * headLH);
  for (let i = 0; i < after.length; i++) ctx.fillText(after[i], HEAD_X, hookLast + (i + 1) * headLH);

  drawHook(ctx, hook);
  if (tpl.quoteAfter) drawClosingQuote(ctx, hook);

  const doubleBy = rng() < 0.28;
  const byBaseline = Math.round(lastBaseline + 43);
  drawByline(ctx, rng, HEAD_X, byBaseline, doubleBy);
  const bodyBase = byBaseline + (doubleBy ? 66 : 50);
  drawFilledBody(ctx, rng, BODY_X, bodyBase, BODY_LH, F.serif, BODY_FS, BODY_W, C.inkBody, H + 20, true);
}

/* ------------------------------------------------------------------ */
/* Layout 2: zoomed front, hook woven through a giant headline line   */
/* ------------------------------------------------------------------ */

function renderZoomFront(ctx, rng, page) {
  const hook = page.hook;
  const fam = hook.styleKey === 'Bold' ? F.bold
    : hook.styleKey === 'BoldItalic' ? F.boldItalic
      : hook.styleKey === 'Italic' ? F.italic : F.serif;
  const fs = hook.styleKey === 'Bold' ? 32.6
    : hook.styleKey === 'BoldItalic' ? 31.6
      : hook.styleKey === 'Italic' ? 35.2 : 36.3;
  const headFont = `400 ${fs}px ${fam}`;
  const zLH = 43.8;

  // Oversized tail text, cropped left and right like a tight zoom.
  const tailFS = 17.6, tailLH = 22.5;
  const nTail = 12 + Math.floor(rng() * 3);
  const tailLines = makeBodyLines(ctx, rng, F.serif, tailFS, 764, nTail);
  drawBodyLines(ctx, tailLines, -26, 19, tailLH, F.serif, tailFS, C.inkBody);

  const ruleY = Math.round(hook.top - 20);
  ctx.fillStyle = '#2e2c28';
  ctx.fillRect(0, ruleY, W, 2.5);

  // Integrated headline line: prefix | highlighted hook | suffix, bleeding off both sides.
  const prefix = pick(ZOOM_PREFIXES, rng) + ' ';
  const suffix = ' ' + pick(ZOOM_SUFFIXES, rng);
  drawInlineParts(ctx, hook, headFont, prefix, suffix, C.inkHead);

  drawHook(ctx, hook);

  const hookLast = hook.items[hook.items.length - 1].baseline;
  let postCount = 0;
  const rPost = rng();
  if (rPost < 0.36) postCount = 1;
  if (rPost < 0.08) postCount = 2;
  ctx.font = headFont;
  ctx.fillStyle = C.inkHead;
  ctx.textAlign = 'center';
  for (let i = 0; i < postCount; i++) {
    ctx.fillText(pick(ZOOM_POSTS, rng), 288, hookLast + zLH * (i + 1));
  }
  ctx.textAlign = 'left';
  const lastHeadBase = hookLast + postCount * zLH;

  // Small italic pair under the headline.
  const tinyBase = lastHeadBase + 49;
  const bigBase = lastHeadBase + 76;
  ctx.textAlign = 'center';
  ctx.font = `400 9.5px ${F.italic}`;
  ctx.fillStyle = C.bylineSmall;
  ctx.fillText('“' + pick(SUBQUOTES, rng) + '”', 288, tinyBase);
  ctx.font = `400 17px ${F.italic}`;
  ctx.fillStyle = C.byline;
  ctx.fillText(pick(ZOOM_BYLINES, rng), 288, bigBase);
  ctx.textAlign = 'left';

  // Zoomed body copy below.
  const bodyBase = lastHeadBase + 149;
  drawFilledBody(ctx, rng, -26, bodyBase, tailLH, F.serif, tailFS, 764, C.inkBody, H + 24);
}

/* ------------------------------------------------------------------ */
/* Layout 3: close-up page, giant headline bleeding off the top       */
/* ------------------------------------------------------------------ */

function renderCloseup(ctx, rng, page) {
  const hook = page.hook;
  const gText = pick(GIANT_HEADLINES, rng);
  let gFS = 66;
  let gLines = [];
  do {
    ctx.font = `400 ${gFS}px ${F.bold}`;
    gLines = wrapText(ctx, gText, 700);
    if (gLines.length <= 2) break;
    gFS -= 2;
  } while (gFS > 46);
  if (gLines.length > 2) gLines = gLines.slice(0, 2);
  const gLH = Math.round(gFS * 1.09);
  const gBase0 = 8 + Math.floor(rng() * 10);
  ctx.fillStyle = '#25231f';
  ctx.textAlign = 'center';
  for (let i = 0; i < gLines.length; i++) ctx.fillText(gLines[i], 288, gBase0 + i * gLH);
  ctx.textAlign = 'left';
  const giantBottom = gBase0 + (gLines.length - 1) * gLH + 16;

  const doubleBy = rng() < 0.24;
  const byBaseline = Math.round(Math.max(112, giantBottom + (doubleBy ? 46 : 32)));
  drawByline(ctx, rng, HEAD_X, byBaseline, doubleBy);
  const byLast = byBaseline + (doubleBy ? 17 : 0);
  const ruleY = Math.round(byLast + 32);
  ctx.fillStyle = C.rule;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(HEAD_X, ruleY, 417, 1);
  ctx.globalAlpha = 1;

  drawInlineHookBody(ctx, rng, hook, {
    fs: 26, lh: 43.5, x: 79, wrapW: 650, topLimit: ruleY + 30,
    endY: H + 22, color: C.inkMacro, maxAbove: 8,
    prefix: pick(INLINE_PREFIXES, rng), suffix: pick(INLINE_SUFFIXES, rng),
  });
}

function drawInlineHookBody(ctx, rng, hook, o) {
  const { fs, lh, x, wrapW, topLimit, endY, color, maxAbove } = o;
  const asc = fs * 0.74;
  const hookBase = hook.items[0].baseline;
  const hookLast = hook.items[hook.items.length - 1].baseline;
  const multi = hook.items.length > 1;

  const aboveBases = [];
  if (!multi) {
    for (let k = 1; k <= 10; k++) {
      const b = hookBase - k * lh;
      if (b - asc < topLimit) break;
      aboveBases.unshift(b);
    }
  } else {
    let b = hook.top - 18;
    for (let k = 1; k <= 10; k++) {
      if (b - asc < topLimit) break;
      aboveBases.unshift(b);
      b -= lh;
    }
  }
  if (aboveBases.length > maxAbove) aboveBases.splice(0, aboveBases.length - maxAbove);

  const belowBases = [];
  const firstBelow = multi ? hook.bottom + 38 : hookBase + lh;
  for (let b = firstBelow; b - asc <= endY; b += lh) belowBases.push(b);

  ctx.font = `400 ${fs}px ${F.serif}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  if (aboveBases.length || belowBases.length) {
    const bank = getLineBank(ctx, F.serif, fs, wrapW);
    const lastAbove = aboveBases.length ? aboveBases[aboveBases.length - 1] : 0;
    const gap = aboveBases.length && belowBases.length
      ? Math.max(1, Math.round((belowBases[0] - lastAbove) / lh) - 1) : 1;
    const span = aboveBases.length + gap + belowBases.length;
    const maxOff = Math.max(0, bank.length - span);
    let off = maxOff > 0 ? Math.floor(rng() * maxOff) : 0;
    if (aboveBases.length) {
      for (let k = 0; k < 28 && off + k <= maxOff; k++) {
        if (/^[A-Z]|^["“][A-Z]/.test(bank[off + k])) { off += k; break; }
      }
    }
    for (let i = 0; i < aboveBases.length; i++) ctx.fillText(bank[off + i], x, aboveBases[i]);
    const belowOff = off + aboveBases.length + gap;
    for (let i = 0; i < belowBases.length; i++) ctx.fillText(bank[belowOff + i], x, belowBases[i]);
  }

  drawInlineParts(ctx, hook, `400 ${fs}px ${F.serif}`, o.prefix, o.suffix);
  drawHook(ctx, hook);
}

/* ------------------------------------------------------------------ */
/* Layout 4: macro body copy (also the final held shot)               */
/* ------------------------------------------------------------------ */

function renderMacro(ctx, rng, page) {
  const hook = page.hook;
  const isFinal = !!page.final;
  const prefix = isFinal ? '' : 'The report added:';
  const suffix = 'and nobody was surprised.';
  drawInlineHookBody(ctx, rng, hook, {
    fs: 36, lh: 58.2, x: 79, wrapW: 690, topLimit: -40,
    endY: H + 30, color: C.inkMacro, maxAbove: 8,
    prefix, suffix,
  });
}

/* ------------------------------------------------------------------ */
/* Page selection, rendering and caching                              */
/* ------------------------------------------------------------------ */

const RENDERERS = {
  front: renderFront,
  zoom: renderZoomFront,
  closeup: renderCloseup,
  macro: renderMacro,
};

function chooseLayout(pageId, shotIndex, rng) {
  if (pageId === -1) return 'macro';
  if (shotIndex === 0) return 'front';
  if (shotIndex === 1) return 'zoom';
  if (shotIndex === 2) return 'closeup';
  const r = rng();
  if (r < 0.34) return 'front';
  if (r < 0.52) return 'zoom';
  if (r < 0.78) return 'closeup';
  return 'macro';
}

function chooseStyle(pageId, shotIndex, layout, rng) {
  if (pageId === -1 || layout === 'macro') return 'Regular';
  if (shotIndex === 0) return 'Bold';
  if (shotIndex === 1) return 'Regular';
  const off = Math.floor(rng() * 3);
  return STYLE_CYCLE[(shotIndex * 5 + off) % STYLE_CYCLE.length];
}

function renderPage(env, ctxObj, pageId, shotIndex, final) {
  const { seed, paper, hooks } = ctxObj;
  const rng = mulberry32(hashSeed(seed, pageId === -1 ? 0x7fffffff : pageId * 3 + 17));
  const layout = chooseLayout(pageId, shotIndex, rng);
  const styleKey = chooseStyle(pageId, shotIndex, layout, rng);
  const hook = hooks[styleKey];

  const content = env.createCanvas(W, H);
  const ctx = content.getContext('2d');
  ctx.drawImage(paper, 0, 0);
  const tint = rng();
  ctx.fillStyle = tint < 0.5 ? 'rgba(255,251,238,0.045)' : 'rgba(226,220,204,0.05)';
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = '0px';

  RENDERERS[layout](ctx, rng, { hook, final, layout, styleKey, pageId });

  // Gentle baked-in softness, close to the reference's compressed print look.
  const soft = env.createCanvas(W, H);
  const sctx = soft.getContext('2d');
  sctx.fillStyle = C.edge;
  sctx.fillRect(0, 0, W, H);
  sctx.filter = 'blur(0.35px)';
  sctx.drawImage(content, 0, 0);
  sctx.filter = 'none';
  return soft;
}

/* ------------------------------------------------------------------ */
/* Shot schedule & camera                                             */
/* ------------------------------------------------------------------ */

function buildSchedule(seed) {
  const rng = mulberry32((seed ^ 0xa53c9e17) >>> 0);
  const pre = TOTAL_FRAMES - HOLD_FRAMES;
  const shots = [];
  let cursor = 0;
  let id = 0;

  // Shot lengths ramp from near-single-frame strobing to 3-4 frame beats,
  // with occasional longer holds, mirroring the reference edit rhythm.
  const durationAt = (pos) => {
    const r = rng();
    if (pos < 50) return r < 0.73 ? 1 : r < 0.85 ? 2 : r < 0.94 ? 3 : 4;
    if (pos < 100) return r < 0.53 ? 1 : r < 0.78 ? 2 : r < 0.89 ? 3 : 4;
    if (pos < 150) return r < 0.46 ? 1 : r < 0.77 ? 2 : r < 0.81 ? 3 : r < 0.96 ? 4 : 5;
    if (pos < 240) return r < 0.28 ? 1 : r < 0.84 ? 2 : r < 0.93 ? 3 : r < 0.96 ? 4 : r < 0.98 ? 5 : 8;
    if (pos < 330) return r < 0.61 ? 2 : r < 0.74 ? 3 : r < 0.87 ? 4 : r < 0.90 ? 5 : r < 0.97 ? 6 : 7;
    if (pos < 390) return r < 0.26 ? 2 : r < 0.84 ? 3 : r < 0.95 ? 5 : 8;
    if (pos < 445) return r < 0.67 ? 3 : r < 0.84 ? 6 : r < 0.92 ? 7 : 12;
    if (pos < 505) return r < 0.46 ? 3 : r < 0.84 ? 4 : r < 0.92 ? 10 : 11;
    if (pos < 550) return r < 0.33 ? 3 : r < 0.78 ? 4 : r < 0.89 ? 8 : 12;
    return r < 0.1 ? 3 : r < 0.8 ? 4 : 8;
  };

  while (cursor < pre) {
    let d = durationAt(cursor);
    if (cursor + d > pre) d = pre - cursor;
    if (d <= 0) break;
    shots.push({ index: id, id, start: cursor, dur: d, pageId: id });
    cursor += d;
    id++;
  }
  shots.push({ index: id, id, start: pre, dur: HOLD_FRAMES, pageId: -1, final: true });
  return shots;
}

function cameraFor(shot, seed) {
  if (shot.final) return { z0: 1.0, z1: 1.045 };
  const rng = mulberry32(hashSeed(seed, shot.index + 9001));
  const z0 = 1.0 + rng() * 0.022;
  const z1 = shot.dur > 1 ? z0 + 0.016 + rng() * 0.014 : z0;
  return { z0, z1 };
}

/* ------------------------------------------------------------------ */
/* ffmpeg streaming                                                   */
/* ------------------------------------------------------------------ */

function isHttpUrl(v) {
  return /^https?:\/\//i.test(String(v).trim());
}

function hasUrlScheme(v) {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(String(v).trim());
}

function validateMusicUrl(raw) {
  let u;
  try {
    u = new URL(String(raw).trim());
  } catch (e) {
    throw new Error(`Invalid music URL: ${raw}`);
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error(`Unsupported music URL protocol "${u.protocol}" (use http:// or https://)`);
  }
  return u.href;
}

function findLocalMusic() {
  for (const c of [path.join(__dirname, LOCAL_MUSIC_NAME), path.join(process.cwd(), LOCAL_MUSIC_NAME)]) {
    try { if (fs.statSync(c).isFile()) return c; } catch (e) { /* keep looking */ }
  }
  return null;
}

// Returns { kind: 'url', url, explicit } | { kind: 'file', file, explicit } | null.
// Priority: explicit option > env vars > DEFAULT_MUSIC_URL > local fallback file.
function resolveMusic(explicit) {
  if (explicit != null && String(explicit).trim() !== '') {
    const v = String(explicit).trim();
    if (hasUrlScheme(v)) return { kind: 'url', url: validateMusicUrl(v), explicit: true };
    const abs = path.resolve(v);
    let ok = false;
    try { ok = fs.statSync(abs).isFile(); } catch (e) { /* missing */ }
    if (!ok) throw new Error(`Music file not found: ${abs}`);
    return { kind: 'file', file: abs, explicit: true };
  }
  if (process.env.NEWSPAPER_MUSIC_URL) {
    return { kind: 'url', url: validateMusicUrl(process.env.NEWSPAPER_MUSIC_URL), explicit: false };
  }
  for (const [name, val] of [['NEWSPAPER_MUSIC', process.env.NEWSPAPER_MUSIC], ['MUSIC_PATH', process.env.MUSIC_PATH]]) {
    if (!val || !val.trim()) continue;
    const v = val.trim();
    if (isHttpUrl(v)) return { kind: 'url', url: validateMusicUrl(v), explicit: false };
    if (hasUrlScheme(v)) throw new Error(`Unsupported music URL protocol in ${name}: ${v}`);
    const abs = path.resolve(v);
    try { if (fs.statSync(abs).isFile()) return { kind: 'file', file: abs, explicit: false }; } catch (e) { /* keep looking */ }
  }
  if (DEFAULT_MUSIC_URL && DEFAULT_MUSIC_URL.trim()) {
    const v = DEFAULT_MUSIC_URL.trim();
    if (!isHttpUrl(v)) throw new Error(`DEFAULT_MUSIC_URL must start with http:// or https:// (got: ${v})`);
    return { kind: 'url', url: validateMusicUrl(v), explicit: false };
  }
  const local = findLocalMusic();
  if (local) return { kind: 'file', file: local, explicit: false };
  return null;
}

function netError(e, timeoutMs) {
  const name = e && e.name;
  if (name === 'TimeoutError' || name === 'AbortError') return `timed out after ${timeoutMs} ms`;
  return (e && e.message) || String(e);
}

// Fetch a music URL into a private temp file (removed after the render).
async function downloadMusic(url, timeoutMs) {
  let res;
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'user-agent': 'canvas-newspapperTypography' },
    });
  } catch (e) {
    throw new Error(netError(e, timeoutMs));
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}${res.statusText ? ' ' + res.statusText : ''}`);
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared > MUSIC_MAX_BYTES) {
    throw new Error(`file too large (${(declared / 1048576).toFixed(1)} MB, limit ${MUSIC_MAX_BYTES / 1048576} MB)`);
  }
  const chunks = [];
  let total = 0;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        total += chunk.length;
        if (total > MUSIC_MAX_BYTES) {
          try { await reader.cancel(); } catch (e) { /* ignore */ }
          throw new Error(`file exceeds ${MUSIC_MAX_BYTES / 1048576} MB limit`);
        }
        chunks.push(chunk);
      }
    } catch (e) {
      throw new Error(netError(e, timeoutMs));
    }
  } else {
    const buf = Buffer.from(await res.arrayBuffer());
    total = buf.length;
    if (total > MUSIC_MAX_BYTES) throw new Error(`file too large (${(total / 1048576).toFixed(1)} MB)`);
    chunks.push(buf);
  }
  if (!total) throw new Error('empty response');
  const buf = Buffer.concat(chunks, total);
  const head = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<')) throw new Error('URL returned a web page instead of an audio file');
  const file = path.join(
    os.tmpdir(),
    `canvas-newspapper-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.audio`
  );
  fs.writeFileSync(file, buf);
  return { file, bytes: total };
}

function ffmpegArgs(music, output, crf, preset) {
  return [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
    '-i', music,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf),
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
    '-t', String(DURATION), '-movflags', '+faststart', '-threads', '2',
    output,
  ];
}

/**
 * Render the full 21-second newspaper kinetic-typography video.
 *
 * Fonts are downloaded once from pinned raw GitHub URLs and cached locally.
 * Music can be an http(s) URL (downloaded to a temp file, removed afterwards)
 * or a local audio file.
 *
 * @param {string} rawText  Hook sentence shown in the yellow highlight.
 * @param {object} [options]
 * @param {string} [options.output]    Output MP4 (default: ./newspaper-typography.mp4)
 * @param {string} [options.music]     Music URL or local file (default: DEFAULT_MUSIC_URL, env, then local mp3)
 * @param {number} [options.seed]      Layout/rhythm seed (default: 20250720)
 * @param {number} [options.timeoutMs] Hard timeout for the ffmpeg render, default 180000 (3 min)
 * @param {number} [options.crf]       x264 CRF, default 24
 * @param {string} [options.preset]    x264 preset, default veryfast
 * @param {string} [options.ffmpegPath] ffmpeg binary, default ffmpeg on PATH
 * @param {function} [options.onProgress] (framesDone, totalFrames) => void
 * @param {function} [options.onStatus]   (message) => void for downloads/cache notices
 * @returns {Promise<{output:string,width:number,height:number,fps:number,frames:number,duration:number,bytes:number,music:string,musicSource:string,text:string}>}
 */
async function generateVideo(rawText, options = {}) {
  const text = sanitizeText(rawText);
  const numOpt = (name, v, def) => {
    if (v == null) return def;
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`Invalid ${name}: ${v}`);
    return n;
  };
  const seed = numOpt('seed', options.seed, 20250720) >>> 0;
  const timeoutMs = numOpt('timeoutMs', options.timeoutMs, 180000);
  if (timeoutMs <= 0) throw new Error('timeoutMs must be a positive number of milliseconds');
  const crf = numOpt('crf', options.crf, 24);
  if (crf < 0 || crf > 51) throw new Error('crf must be between 0 and 51');
  const preset = options.preset || 'veryfast';
  const ffmpeg = options.ffmpegPath || process.env.FFMPEG_PATH || 'ffmpeg';
  const output = path.resolve(options.output || path.join(process.cwd(), 'newspaper-typography.mp4'));
  const log = typeof options.onStatus === 'function' ? options.onStatus : null;

  const chosen = resolveMusic(options.music);
  if (!chosen) {
    throw new Error(
      'Music not found. Paste a music URL into DEFAULT_MUSIC_URL (top of script), ' +
      'pass --music <url|file> / options.music, or place ' + LOCAL_MUSIC_NAME + ' beside the script.'
    );
  }

  const env = await getEnv(options);

  let ffMusic = chosen.kind === 'file' ? chosen.file : '';
  let usedMusic = chosen.kind === 'file' ? chosen.file : chosen.url;
  let musicSource = chosen.kind;
  let tempMusic = null;
  if (chosen.kind === 'url') {
    if (log) log(`music: downloading ${new URL(chosen.url).host}…`);
    try {
      const dl = await downloadMusic(chosen.url, Math.min(MUSIC_FETCH_TIMEOUT_MS, timeoutMs));
      tempMusic = dl.file;
      ffMusic = dl.file;
      usedMusic = chosen.url;
      musicSource = 'url';
      if (log) log(`music: downloaded ${(dl.bytes / 1048576).toFixed(2)} MB`);
    } catch (e) {
      const local = chosen.explicit ? null : findLocalMusic();
      if (local) {
        ffMusic = local;
        usedMusic = local;
        musicSource = 'file';
        if (log) log(`music: URL failed (${e.message}); using local file ${local}`);
      } else {
        throw new Error(`Could not download music from ${chosen.url}: ${e.message}`);
      }
    }
  }

  try {
    const hooks = buildHooks(env, text);
    const paper = makePaper(env, mulberry32((seed ^ 0x51ed270b) >>> 0));
    const schedule = buildSchedule(seed);
    const pageCtx = { seed, paper, hooks };

    const pageCache = new Map();
    const getPage = (shot) => {
      const key = shot.pageId;
      if (pageCache.has(key)) {
        const cv = pageCache.get(key);
        pageCache.delete(key);
        pageCache.set(key, cv);
        return cv;
      }
      const cv = renderPage(env, pageCtx, shot.pageId, shot.index, !!shot.final);
      pageCache.set(key, cv);
      while (pageCache.size > 6) pageCache.delete(pageCache.keys().next().value);
      return cv;
    };

    fs.mkdirSync(path.dirname(output), { recursive: true });
    const outCanvas = env.createCanvas(W, H);
    const outCtx = outCanvas.getContext('2d');

    let ff = null;
    let closed = null;
    let stderr = '';
    let timer = null;
    let timedOut = false;

    const args = ffmpegArgs(ffMusic, output, crf, preset);

    try {
      ff = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'] });
      // Keep a permanent no-op listener so a late EPIPE can never crash Node
      // after writeFrame() has already detached its own error listener.
      ff.stdin.on('error', () => {});
      ff.stderr.on('data', (d) => { stderr = (stderr + d.toString()).slice(-4000); });
      closed = new Promise((resolve, reject) => {
        ff.once('error', reject);
        ff.once('close', (code, signal) => resolve({ code, signal }));
      });
      closed.catch(() => {});

      timer = setTimeout(() => {
        timedOut = true;
        try { ff.stdin.destroy(); } catch (e) { /* ignore */ }
        try { ff.kill('SIGKILL'); } catch (e) { /* ignore */ }
      }, timeoutMs);

      const writeFrame = (buf) => new Promise((resolve, reject) => {
        let settled = false;
        const finish = (err) => {
          if (settled) return;
          settled = true;
          ff.stdin.off('drain', onDrain);
          ff.stdin.off('error', onError);
          ff.off('close', onClose);
          if (err) reject(err); else resolve();
        };
        const onDrain = () => finish();
        const onError = (e) => finish(e);
        const onClose = () => finish(new Error('ffmpeg closed before all frames were written'));
        ff.stdin.once('drain', onDrain);
        ff.stdin.once('error', onError);
        ff.once('close', onClose);
        if (ff.stdin.destroyed) {
          finish(new Error('ffmpeg closed before all frames were written'));
          return;
        }
        let okWrite = false;
        try {
          okWrite = ff.stdin.write(buf, (err) => {
            if (err) finish(err);
            else if (okWrite) finish();
          });
        } catch (e) {
          finish(e);
        }
      });

      let framesWritten = 0;
      for (const shot of schedule) {
        const page = getPage(shot);
        const cam = cameraFor(shot, seed);
        for (let f = 0; f < shot.dur; f++) {
          const t = shot.dur > 1 ? f / (shot.dur - 1) : 0;
          const zoom = cam.z0 + (cam.z1 - cam.z0) * t;

          outCtx.setTransform(1, 0, 0, 1, 0, 0);
          outCtx.fillStyle = C.edge;
          outCtx.fillRect(0, 0, W, H);
          outCtx.translate(HOOK_CX, HOOK_CY);
          outCtx.scale(zoom, zoom);
          outCtx.translate(-HOOK_CX, -HOOK_CY);
          outCtx.drawImage(page, 0, 0);
          outCtx.setTransform(1, 0, 0, 1, 0, 0);

          const buf = Buffer.from(outCanvas.data());
          await writeFrame(buf);
          framesWritten++;
          if (typeof options.onProgress === 'function') options.onProgress(framesWritten, TOTAL_FRAMES);
        }
      }

      ff.stdin.end();
      const info = await closed;
      clearTimeout(timer);
      if (timedOut) throw new Error(`Render timed out after ${timeoutMs} ms`);
      if (info.code !== 0) {
        const tail = stderr.trim().split('\n').filter(Boolean).slice(-3).join(' | ');
        throw new Error(`ffmpeg exited with code ${info.code}${info.signal ? ` (${info.signal})` : ''}${tail ? ': ' + tail : ''}`);
      }
      const stat = fs.statSync(output);
      if (!stat.size) throw new Error('ffmpeg produced an empty file');
      return {
        output, width: W, height: H, fps: FPS, frames: TOTAL_FRAMES,
        duration: DURATION, bytes: stat.size, music: usedMusic, musicSource, text,
      };
    } catch (err) {
      if (timer) clearTimeout(timer);
      try { if (ff) ff.stdin.destroy(); } catch (e) { /* ignore */ }
      let info = null;
      if (closed) {
        try { info = await Promise.race([closed, new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* ignore */ }
      }
      try { if (ff && !info) ff.kill('SIGKILL'); } catch (e) { /* ignore */ }
      try { if (fs.existsSync(output)) fs.rmSync(output, { force: true }); } catch (e) { /* ignore */ }
      if (timedOut) throw new Error(`Render timed out after ${timeoutMs} ms`);
      if (info && typeof info.code === 'number' && info.code !== 0 && !/^ffmpeg exited/.test(err.message)) {
        const tail = stderr.trim().split('\n').filter(Boolean).slice(-3).join(' | ');
        if (tail) throw new Error(`ffmpeg exited with code ${info.code}${info.signal ? ` (${info.signal})` : ''}: ${tail}`);
      }
      throw err;
    }
  } finally {
    if (tempMusic) {
      try { fs.rmSync(tempMusic, { force: true }); } catch (e) { /* ignore */ }
    }
  }
}

/* ------------------------------------------------------------------ */
/* CLI                                                                */
/* ------------------------------------------------------------------ */

function parseArgv(argv) {
  const out = { positional: [] };
  const val = (flag, i) => {
    if (i + 1 >= argv.length) throw new Error(`Missing value for ${flag}`);
    return argv[i + 1];
  };
  const num = (flag, raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) throw new Error(`Invalid number for ${flag}: ${raw}`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--music' || a === '-m') { out.music = val(a, i); i++; }
    else if (a.startsWith('--music=')) out.music = a.slice(8);
    else if (a === '--output' || a === '-o') { out.output = val(a, i); i++; }
    else if (a.startsWith('--output=')) out.output = a.slice(9);
    else if (a === '--seed') { out.seed = num(a, val(a, i)); i++; }
    else if (a.startsWith('--seed=')) out.seed = num('--seed', a.slice(7));
    else if (a === '--timeout') { out.timeoutMs = num(a, val(a, i)); i++; }
    else if (a.startsWith('--timeout=')) out.timeoutMs = num('--timeout', a.slice(10));
    else if (a === '--crf') { out.crf = num(a, val(a, i)); i++; }
    else if (a.startsWith('--crf=')) out.crf = num('--crf', a.slice(6));
    else if (a === '--preset') { out.preset = val(a, i); i++; }
    else if (a.startsWith('--preset=')) out.preset = a.slice(9);
    else if (a === '--text' || a === '-t') { out.text = val(a, i); i++; }
    else if (a.startsWith('--text=')) out.text = a.slice(7);
    else if (a === '--help' || a === '-h') out.help = true;
    else if (a.startsWith('-')) throw new Error(`Unknown option: ${a}`);
    else out.positional.push(a);
  }
  return out;
}

const USAGE = `Newspaper kinetic-typography generator (576x1024, 30fps, 21s MP4)

Usage:
  node canvas-newspapperTypography.js "<hook text>" [output.mp4] [options]

Options:
  -m, --music <url|file> Music URL (e.g. Catbox) or local audio file
                         (default: DEFAULT_MUSIC_URL → ${LOCAL_MUSIC_NAME} beside script/cwd)
  -o, --output <file>    Output MP4 (default: ./newspaper-typography.mp4)
      --seed <number>    Layout/rhythm seed (default: 20250720)
      --timeout <ms>     Hard timeout in milliseconds (default: 180000)
      --crf <number>     x264 CRF, lower is better/larger (default: 24)
      --preset <name>    x264 preset (default: veryfast)
  -h, --help             Show this help

Environment:
  NEWSPAPER_MUSIC_URL    Music URL (used when --music is not given)
  NEWSPAPER_CACHE_DIR    Font cache folder (default: ~/.cache/canvas-newspapperTypography)

Fonts are downloaded once from raw GitHub and cached; later runs work offline.
Example:
  node canvas-newspapperTypography.js "Fokus pada dirimu sendiri jangan pernah terlena dengan hasrat dunia ini." --music https://files.catbox.moe/xxxxxx.mp3`;

async function main() {
  const args = parseArgv(process.argv.slice(2));
  if (args.help) { console.log(USAGE); return; }
  const text = args.text != null ? args.text : args.positional[0];
  if (!text) { console.error(USAGE); process.exitCode = 1; return; }
  const output = args.output || args.positional[1] || path.join(process.cwd(), 'newspaper-typography.mp4');
  const t0 = Date.now();
  const tty = !!process.stderr.isTTY;
  let lastPct = -1;
  const result = await generateVideo(text, {
    output, music: args.music, seed: args.seed, timeoutMs: args.timeoutMs,
    crf: args.crf, preset: args.preset,
    onStatus: (msg) => process.stderr.write(msg + '\n'),
    onProgress: (done, total) => {
      if (!tty) return;
      const pct = Math.floor((done / total) * 20) * 5;
      if (pct !== lastPct) {
        lastPct = pct;
        process.stderr.write(`\rRendering ${String(pct).padStart(3)}% (${done}/${total} frames)`);
      }
    },
  });
  if (tty) process.stderr.write('\n');
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Done in ${secs}s -> ${result.output} (${result.width}x${result.height}, ${result.fps}fps, ${result.frames} frames, ${(result.bytes / 1048576).toFixed(2)} MB, music: ${result.musicSource})`);
}

module.exports = { generateVideo, buildSchedule };

if (require.main === module) {
  main().catch((err) => {
    console.error('Error: ' + (err && err.message ? err.message : err));
    process.exitCode = 1;
  });
}
