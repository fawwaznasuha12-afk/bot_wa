# RxNzzz

A WhatsApp bot built with Node.js and Baileys. Commands are loaded from the `plugins/` folder.

## Features

- **Downloader** — TikTok, YouTube MP3/MP4, direct URL (`.dl`, `.tiktok`, `.ytmp3`, `.ytmp4`, `.play`)
- **User info** — your profile or someone else's (`.me`, `.userinfo`)
- **Games** — math, quiz, rock-paper-scissors (`.game`, `.suit`)
- **Group tools** — open/close, tagall/hidetag, kick/add/promote/demote, invite link, name/description (`.group`)
- **Plugin system** — install plugins from WhatsApp by sending a `.js` file
- **Web search** — DuckDuckGo via Playwright (`.search`)
- **Menu** — rich card (rendered HTML image) plus a short caption (`.menu` / `.help`; set `RICH_CARDS=false` for plain text)
- **OSINT** — IP, GitHub user, WHOIS/RDAP, DNS, HTTP headers (`.osint`)
- **Stalker** — public profile lookup for TikTok, Instagram, YouTube, GitHub, X (`.stalk`)
- **Tools** — sticker, video sticker, to image, to mp3, QR generate, QR/QRIS leak (`.sticker`, `.soundstc`, `.toimg`, `.tomp3`, `.qr`, `.qrleak`)
- **Roles** — `admin` and `user` (`.setrole`, `.listrole`)
- **Access control** — blacklist, premium users, cooldown (`.blacklist`, `.premium`)
- **Group polls** — create and vote in simple polls (`.poll`, `vote <n>`)
- **Bot info** — runtime and status (`.infobot`)
- **Store** — script and data catalog with stock and price, rendered as a rich HTML card, private chat only (`.store`)
- **Configurable prefix** — change the prefix without editing files (`.setprefix`)
- **Auto reply** — replies in private chat, or in groups when the bot is mentioned/replied to/named

- **AI chat** — GPT OSS 120B, DeepSeek R1, QwQ 32B, GLM 4.7 Flash, Phi-2 via SiputzX (`.ai`)
- **Web search API** — Brave Search via SiputzX (`.websearch`)
- **Downloader API** — TikTok, Instagram, Facebook, Spotify, X via SiputzX with endpoint fallback (`.dlapi`)
- **Brat** — Brat text image and animated GIF (`.brat`, `.bratvid`)
- **IQC** — quote card rendered locally with @napi-rs/canvas (`.iqc`)
- **View-once reveal** — recovers media via direct download, message cache, or media re-upload (`.vv`)
- **Rich HTML cards** — `.menu`, `.store`, `.me`, and `.userinfo` render an HTML card to PNG via Playwright and send it with a short caption; falls back to plain text when Chromium is unavailable or `RICH_CARDS=false`

## Setup

1. Install Node.js 18+.
2. Install dependencies:

```bash
npm install
```

3. Install Chromium for web search:

```bash
npx playwright install chromium
```

4. Install `ffmpeg` (needed for sticker/video/audio conversion):

```bash
sudo apt install ffmpeg
```

5. Edit `config.js`:
- `ownerNumber` — your number (format `628...`, no `+` or spaces)
- `prefix` — default command prefix

Or use environment variables (see `.env.example`): `BOT_NAME`, `OWNER_NAME`, `OWNER_NUMBER`,
`BOT_PREFIX`, `DEFAULT_ROLE`, `LOG_LEVEL`, `PORT`, `DISCORD_QR_WEBHOOK`.

## Run

```bash
npm start
```

Scan the QR code in the terminal with WhatsApp.

Health check: `GET http://localhost:3000/health` returns JSON (`ok`, `online`, `uptimeSec`, `pid`).

Run tests and syntax check:

```bash
npm run lint
npm test
```

## Commands

- `.help` / `.menu` — show commands
- `.help <command>` — command details
- `.infobot` — bot status
- `.me` / `.userinfo` — user info
- `.tiktok <url>` / `.ytmp3 <url>` / `.ytmp4 <url>` / `.play <query>`
- `.sticker` (reply image/video) — make sticker
- `.soundstc` (reply video) — make animated video sticker
- `.toimg` (reply sticker) — sticker to image
- `.tomp3` (reply video) — video to audio
- `.qr <text>` — generate QR
- `.qrleak` (reply QR/QRIS image) — read QR and extract QRIS data
- `.search <query>` — web search
- `.osint ip/gh/whois/dns/header <target>`
- `.stalk tt/ig/yt/gh/x <username>`
- `.game math|quiz` / `.suit rock|paper|scissors`
- `.group open/close/tagall/hidetag/kick/add/promote/demote/link/revoke/setname/setdesc`
- `.store list/detail/buy/add/del` (private chat)
- `.setprefix <prefix>` (owner)
- `.plugin list/info/del` (owner)
- `.blacklist add/del/list` (owner)
- `.premium add/del/list` and `.premium cooldown on|off [seconds]` (owner)
- `.poll <question> | <opt1> | <opt2>` / `.poll status` / `.poll close` (group admin)
- `vote <number>` (any group member, answers an active poll)

## Installing a plugin from WhatsApp

1. Send the `.js` plugin file to the bot.
2. Reply to that file with:

```text
@plugin myplugin
```

3. Run it with:

```text
.plugin_myplugin
```

or the command name defined inside the plugin.

Only the owner/admin can install plugins from chat. Installed plugins are validated (max 100 KB,
must export `module.exports` with an `execute` function, safe name) and every install/delete is
written to `database/audit.log`.

## Plugin format

```js
module.exports = {
  name: 'hello',
  alias: ['hi'],
  category: 'main',
  desc: 'Say hello',
  role: 'user', // 'user' | 'admin'
  async execute(ctx) {
    await ctx.reply(`Hello, ${ctx.pushName}!`);
  }
};
```

## Notes

- Downloaders/stalkers/search depend on public sources and may break when platforms change.
- Instagram/X lookups are best-effort.
- `ffmpeg` is required for `.sticker` (video), `.soundstc`, `.toimg`, and `.tomp3`.
- Installing plugins from chat runs code on your machine. Keep it owner/admin only.
- `session/` stores the WhatsApp login. `database/` stores users, store items, and settings.
- On Docker/Railway, mount volumes for `/app/session` and `/app/database` so redeploys keep the
  login and data.
- Data is cached in memory and flushed to disk with a short debounce; pending writes are flushed on
  `SIGINT`/`SIGTERM`.
