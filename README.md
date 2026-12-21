# RxNzzz

A WhatsApp bot built with Node.js and Baileys. Commands are loaded from the `plugins/` folder, so adding a feature is mostly a matter of adding a file.

## Features

- **Downloader** — TikTok, YouTube MP3/MP4, or a direct URL (`.dl`, `.tiktok`, `.ytmp3`, `.ytmp4`)
- **User info** — your profile or someone else's (`.me`, `.userinfo`)
- **Games** — math, quiz, rock-paper-scissors (`.game`, `.suit`)
- **Group tools** — open/close, tagall/hidetag, kick/add/promote/demote, invite link, name/description (`.group`)
- **Plugin system** — install plugins from WhatsApp by sending a `.js` file
- **Web search** — DuckDuckGo via Playwright (`.search`)
- **Menu** — command list (`.menu`)
- **OSINT** — IP, GitHub user, WHOIS/RDAP, DNS, HTTP headers (`.osint`)
- **Stalker** — public profile lookup for TikTok, Instagram, YouTube, GitHub, X (`.stalk`)
- **Roles** — `admin` and `user` (`.setrole`, `.listrole`)
- **Bot info** — runtime and status (`.infobot`)
- **Store** — simple script/item catalog, private chat only (`.store`)
- **Configurable prefix** — change the prefix without editing files (`.setprefix`)
- **Auto reply** — replies in private chat, or in groups when the bot is mentioned/replied to/named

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

4. Edit `config.js`:
- `ownerNumber` — your number (format `628...`, no `+` or spaces)
- `prefix` — default command prefix (can be changed later from chat)
- `botName` — defaults to `RxNzzz`

## Run

```bash
npm start
```

Scan the QR code in the terminal with WhatsApp.

## Commands

- `.menu` — show commands
- `.infobot` — bot status
- `.me` — your profile
- `.userinfo @tag` — another user's profile
- `.tiktok <url>` — download TikTok media
- `.ytmp3 <url>` / `.ytmp4 <url>` — download YouTube audio/video
- `.search <query>` — web search
- `.osint ip 8.8.8.8` — IP lookup
- `.osint dns google.com` — DNS lookup
- `.osint header https://example.com` — HTTP headers
- `.stalk tt <username>` — TikTok profile (photo + public data)
- `.stalk ig <username>` — Instagram profile (photo + public data)
- `.stalk yt <@channel>` — YouTube channel
- `.stalk gh <username>` — GitHub profile
- `.stalk x <username>` — X/Twitter (best effort)
- `.game math` / `.game quiz` / `.suit rock` — games
- `.group tagall` — group tools (group admins)
- `.store list` — store (private chat)

## Installing a plugin from WhatsApp

1. Send the `.js` plugin file to the bot.
2. Reply to that file with:

```text
@plugin myplugin
```

3. The bot saves it to `plugins/myplugin.js` and reloads plugins.
4. Run it with:

```text
.plugin_myplugin
```

You can also call the command name defined inside the plugin (for example `.myplugin`).

Only the owner/admin can install plugins from chat.

## Changing the prefix

```text
.setprefix !
```

Check the current prefix:

```text
.prefix
```

## Plugin format

Create a `.js` file in `plugins/`:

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

Reload plugins without restarting (admin):

```text
.reload
```

## Notes

- Downloaders, stalkers, and search rely on public sources. If a platform changes or blocks access, the related plugin may need an update.
- Instagram/X lookups are best-effort because public access is limited.
- Installing plugins from chat runs code on your machine. Keep that restricted to the owner/admin.
- The `session/` folder keeps your WhatsApp login. Don't delete it unless you want to scan the QR again.
- `database/*.json` stores users, store items, and settings.
