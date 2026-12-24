const config = require('../config');
const { serialize } = require('./lib/serialize');
const { getRole, hasRole, isGroupAdmin, isOwner } = require('./lib/permissions');
const { getUser, setUser } = require('./lib/db');
const { getGame, clearGame } = require('./lib/game');
const settings = require('./lib/settings');
const { box } = require('./lib/ui');
const { getGroup } = require('./lib/groupSettings');
const { getGroupMetadata } = require('./lib/groupMeta');
const { TTLMap } = require('./lib/cache');
const { getAfk, clearAfk } = require('./lib/afk');
const { isBlacklisted, getCooldown, isPremium } = require('./lib/access');

const cooldownMap = new TTLMap(10 * 60 * 1000, 2000, 60000);
const spamMap = new TTLMap(2 * 60 * 1000, 2000, 60000);

function parseCommand(body, prefix) {
  if (!body.startsWith(prefix)) return null;
  const parts = body.slice(prefix.length).trim().split(/\s+/);
  const name = (parts.shift() || '').toLowerCase();
  const text = parts.join(' ');
  return { name, text, args: text ? text.split(/\s+/) : [] };
}

async function handleMessage(sock, msg, plugins) {
  const m = serialize(sock, msg);
  if (msg.key?.fromMe) return;
  if (m.body) {
    console.log('[MSG]', {
      from: m.from,
      sender: m.senderNumber || m.sender,
      isGroup: m.isGroup,
      type: msg.message ? Object.keys(msg.message)[0] : 'unknown',
      length: m.body.length
    });
  }

  const senderId = m.senderNumberJid || m.sender;
  const existing = getUser(senderId, { role: config.defaultRole || 'user', name: m.pushName });
  if (m.pushName && existing.name !== m.pushName) setUser(senderId, { name: m.pushName });

  const prefix = settings.getPrefix();

  // blacklist
  if (isBlacklisted(senderId) || isBlacklisted(m.senderNumber || '')) {
    return;
  }

  // AFK: clear when sender speaks
  const myAfk = getAfk(senderId);
  if (myAfk) {
    clearAfk(senderId);
    await sock.sendMessage(m.from, { text: box('AFK', [`Welcome back, ${m.pushName || 'friend'}.`, 'Your AFK status was removed.']) }, { quoted: msg });
  }

  // AFK: notify when mentioning/replying AFK user
  const mentioned = m.mentioned || [];
  const replied = m.contextInfo?.participant;
  const targets = [...new Set([...(mentioned || []), ...(replied ? [replied] : [])])];
  for (const t of targets) {
    const afk = getAfk(t);
    if (afk) {
      const ago = Math.max(1, Math.floor((Date.now() - afk.since) / 60000));
      await sock.sendMessage(m.from, { text: box('AFK', [`@${t.replace(/@.*/, '')} is AFK.`, `Reason: ${afk.reason || '-'}`, `Since: ${ago} minute(s) ago`]), mentions: [t] }, { quoted: msg });
      break;
    }
  }

  // Group moderation (non-command messages)
  if (m.isGroup && m.body && !m.body.startsWith(prefix)) {
    const g = getGroup(m.from);
    const admin = await isGroupAdmin(sock, m.from, m.senderNumberJid || m.sender);
    const owner = isOwner(senderId) || isOwner(m.sender);

    // group stats (lightweight)
    try {
      const { setGroup } = require('./lib/groupSettings');
      const stats = { ...(g.stats || {}) };
      const key = senderId || m.sender;
      stats[key] = (stats[key] || 0) + 1;
      if ((stats[key] % 10) === 1) setGroup(m.from, { stats });
    } catch {}

    if (!admin && !owner) {
      if (g.antilink?.on) {
        const hasLink = /(https?:\/\/|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|instagram\.com\/|tiktok\.com\/)/i.test(m.body);
        if (hasLink) {
          const wl = (g.antilink.whitelist || []).map((x) => String(x).toLowerCase());
          const lower = m.body.toLowerCase();
          const whitelisted = wl.some((d) => d && lower.includes(d));
          if (!whitelisted) {
            try { await sock.sendMessage(m.from, { delete: msg.key }); } catch {}
            await sock.sendMessage(m.from, { text: box('Anti-Link', ['Links are not allowed in this group.', `User: @${m.sender.replace(/@.*/, '')}`]), mentions: [m.sender] });
            return;
          }
        }
      }

      if (g.antibadword?.on) {
        const words = (g.antibadword.words || []).map((w) => String(w).toLowerCase()).filter(Boolean);
        const lower = ' ' + m.body.toLowerCase() + ' ';
        const hit = words.find((w) => lower.includes(w.toLowerCase()));
        if (hit) {
          try { await sock.sendMessage(m.from, { delete: msg.key }); } catch {}
          await sock.sendMessage(m.from, { text: box('Anti-Badword', ['A blocked word was detected.', `User: @${m.sender.replace(/@.*/, '')}`]), mentions: [m.sender] });
          return;
        }
      }

      if (g.antispam?.on) {
        const k = m.from + ':' + senderId;
        const now = Date.now();
        const arr = (spamMap.get(k) || []).filter((t) => now - t < 7000);
        arr.push(now);
        spamMap.set(k, arr);
        if (arr.length >= 6) {
          spamMap.set(k, []);
          await sock.sendMessage(m.from, { text: box('Anti-Spam', ['Please slow down.', `User: @${m.sender.replace(/@.*/, '')}`]), mentions: [m.sender] });
          return;
        }
      }
    }
  }

  // autosticker (group, image without caption/command)
  if (m.isGroup && !m.body.startsWith(prefix)) {
    const g = getGroup(m.from);
    if (g.autosticker?.on) {
      const img = msg.message?.imageMessage;
      if (img && !(img.caption || '').trim()) {
        try {
          const { Sticker, StickerTypes } = require('wa-sticker-formatter');
          const { downloadMediaMessage } = require('./lib/media');
          const media = await downloadMediaMessage(img, 'image');
          const sticker = new Sticker(media, { pack: 'RxNzzz', author: m.pushName || 'RxNzzz', type: StickerTypes.FULL, quality: 60 });
          const out = await sticker.toBuffer();
          await sock.sendMessage(m.from, { sticker: out }, { quoted: msg });
          return;
        } catch {}
      }
    }
  }

  // game answer hook (non-command)
  const game = getGame(m.from);
  if (game && m.body && !m.body.startsWith(prefix)) {
    const answer = m.body.trim().toLowerCase();
    if (answer === 'give up' || answer === 'nyerah') {
      clearGame(m.from);
      await sock.sendMessage(m.from, { text: box('Game', ['Game over.', `Answer: ${game.answer}`]) }, { quoted: msg });
      return;
    }
    if ((game.type === 'math' || game.type === 'quiz') && answer === String(game.answer).toLowerCase()) {
      clearGame(m.from);
      await sock.sendMessage(m.from, { text: box('Game', ['Correct.', `Answer: ${game.answer}`]) }, { quoted: msg });
      return;
    }
  }

  // poll vote hook: .vote 1 / vote 1
  if (m.isGroup && m.body && !m.body.startsWith(prefix)) {
    const vm = m.body.trim().match(/^vote\s+(\d+)$/i);
    if (vm) {
      try {
        const polls = require('./lib/polls');
        const p = polls.getActivePoll(m.from);
        if (p) {
          const idx = parseInt(vm[1], 10) - 1;
          if (idx < 0 || idx >= p.options.length) {
            await sock.sendMessage(m.from, { text: box('Poll', [`Invalid option. Use 1-${p.options.length}.`]) }, { quoted: msg });
            return;
          }
          p.votes = p.votes || {};
          p.votes[senderId] = idx;
          polls.savePoll(m.from, p);
          await sock.sendMessage(m.from, { text: box('Poll', [`Vote recorded: ${p.options[idx]}`]) }, { quoted: msg });
          return;
        }
      } catch {}
    }
  }

  // @plugin <name> : save a plugin from a replied JS document (admin/owner)
  const mentionMatch = m.body.match(/^@plugin\s+([a-z0-9_-]+)$/i);
  if (mentionMatch) {
    if (!hasRole(senderId, 'admin', m.pushName)) {
      await sock.sendMessage(m.from, { text: box('Access Denied', ['This action is for the owner only.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
      return;
    }
    const name = mentionMatch[1].toLowerCase();
    const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
    const { MAX_PLUGIN_BYTES, installPlugin } = require('./lib/pluginManager');
    const quoted = m.quoted;
    const doc = quoted?.message?.documentMessage;
    if (!doc) {
      await sock.sendMessage(m.from, { text: box('Plugin Install', ['Reply to a .js file with:', `@plugin <name>`]) }, { quoted: msg });
      return;
    }
    const fileName = (doc.fileName || '').toLowerCase();
    if (!fileName.endsWith('.js')) {
      await sock.sendMessage(m.from, { text: box('Plugin Install', ['The file must use the .js extension.']) }, { quoted: msg });
      return;
    }
    if (Number(doc.fileLength || 0) > MAX_PLUGIN_BYTES) {
      await sock.sendMessage(m.from, { text: box('Plugin Install', [`File too large (max ${Math.round(MAX_PLUGIN_BYTES / 1024)} KB).`]) }, { quoted: msg });
      return;
    }
    try {
      const stream = await downloadContentFromMessage(doc, 'document');
      let buf = Buffer.from([]);
      for await (const chunk of stream) {
        buf = Buffer.concat([buf, chunk]);
        if (buf.length > MAX_PLUGIN_BYTES) {
          await sock.sendMessage(m.from, { text: box('Plugin Install', ['File too large.']) }, { quoted: msg });
          return;
        }
      }
      const code = buf.toString('utf8');
      const res = installPlugin(name, code, senderId);
      if (!res.ok) {
        await sock.sendMessage(m.from, { text: box('Plugin Install', [res.error]) }, { quoted: msg });
        return;
      }
      if (typeof sock.reloadPlugins === 'function') sock.reloadPlugins();
      await sock.sendMessage(m.from, { text: box('Plugin Installed', [`Saved as: ${name}.js`, `Run: ${prefix}plugin_${name}`, `Or use the command defined inside the plugin.`]) }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(m.from, { text: box('Plugin Install', ['Failed to save the plugin.', `Error: ${err.message}`]) }, { quoted: msg });
    }
    return;
  }

  // support ".plugin_name" / "<prefix>plugin_name" shortcut
  let bodyForCmd = m.body;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pluginShortcut = m.body.match(new RegExp(`^${escaped}plugin_([a-z0-9_-]+)(?:\\s+([\\s\\S]*))?$`, 'i'));
  if (pluginShortcut) {
    const pName = pluginShortcut[1].toLowerCase();
    const rest = pluginShortcut[2] || '';
    bodyForCmd = `${prefix}${pName}${rest ? ' ' + rest : ''}`;
  }

  const cmd = parseCommand(bodyForCmd, prefix);
  if (!cmd || !cmd.name) {
    // auto-reply when the message is directed at the bot (mention/reply/name/PM)
    const lower = (m.body || '').toLowerCase();
    const botName = (config.botName || 'rxnzzz').toLowerCase();
    const botJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
    const mentioned = m.mentioned || [];
    const repliedParticipant = m.contextInfo?.participant || '';
    const isReplyToBot = repliedParticipant && botJid && repliedParticipant === botJid;
    const isMentionBot = botJid && mentioned.includes(botJid);
    const saysBotName = lower.includes(botName) || /\brxnzzz\b|\brxn\b/.test(lower);
    // In PM: reply to any non-command text. In groups: only when directed at the bot.
    const directed = isMentionBot || isReplyToBot || saysBotName || (!m.isGroup && !!m.body);
    if (directed && m.body && !m.body.startsWith(prefix) && !mentionMatch) {
      await sock.sendMessage(m.from, { text: box(config.botName, [`Hi${m.pushName ? ', ' + m.pushName : ''}.`, `Type ${prefix}menu to see available commands.`, `Prefix: ${prefix}`]) }, { quoted: msg });
    }
    return;
  }

  const plugin = plugins.find((p) => {
    if (p.name === cmd.name) return true;
    if (Array.isArray(p.alias)) return p.alias.includes(cmd.name);
    return false;
  });
  if (!plugin) return;

  const role = getRole(senderId, m.pushName);
  const requiredRole = plugin.role || 'user';
  if (!hasRole(senderId, requiredRole, m.pushName)) {
    await sock.sendMessage(m.from, { text: box('Access Denied', ['This command is for the owner only.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
    return;
  }

  if (plugin.groupOnly && !m.isGroup) {
    await sock.sendMessage(m.from, { text: box('Access Denied', ['This command only works in groups.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
    return;
  }
  if (plugin.privateOnly && m.isGroup) {
    await sock.sendMessage(m.from, { text: box('Access Denied', ['This command only works in private chat.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
    return;
  }
  if (plugin.groupAdminOnly && m.isGroup) {
    const admin = await isGroupAdmin(sock, m.from, m.senderNumberJid || m.sender);
    const owner = isOwner(senderId) || isOwner(m.sender);
    if (!admin && !owner) {
      await sock.sendMessage(m.from, { text: box('Access Denied', ['This command is for group admins only.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
      return;
    }
  }
  if (plugin.botAdminOnly && m.isGroup) {
    const meta = await getGroupMetadata(sock, m.from);
    const botJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
    const bot = (meta.participants || []).find((p) => p.id === botJid || p.phoneNumber === botJid);
    if (!bot?.admin) {
      await sock.sendMessage(m.from, { text: box('Bot Permission', ['I need to be a group admin to do that.']) }, { quoted: msg });
      return;
    }
  }

  // cooldown (skip owner; premium bypass)
  const cd = getCooldown();
  if (cd.on && !isOwner(senderId) && !isOwner(m.sender) && !isPremium(senderId)) {
    const key = senderId + ':' + (plugin.name || cmd.name);
    const now = Date.now();
    const waitMs = Math.max(1, Number(cd.seconds || 3)) * 1000;
    const last = cooldownMap.get(key) || 0;
    if (now - last < waitMs) {
      const left = Math.ceil((waitMs - (now - last)) / 1000);
      await sock.sendMessage(m.from, { text: box('Cooldown', [`Please wait ${left}s before using ${prefix}${plugin.name} again.`]) }, { quoted: msg });
      return;
    }
    cooldownMap.set(key, now, waitMs);
  }

  const ctx = {
    sock,
    msg,
    m,
    from: m.from,
    sender: senderId,
    senderNumberJid: m.senderNumberJid,
    senderNumber: m.senderNumber,
    isGroup: m.isGroup,
    pushName: m.pushName,
    body: m.body,
    text: cmd.text,
    args: cmd.args,
    command: cmd.name,
    prefix,
    config,
    plugins,
    role,
    isOwner: isOwner(senderId) || isOwner(m.sender),
    isPremium: isPremium(senderId),
    reply: (text, opts = {}) => sock.sendMessage(m.from, { text, ...opts }, { quoted: msg }),
    send: (content, opts = {}) => sock.sendMessage(m.from, content, opts),
    react: (emoji) => sock.sendMessage(m.from, { react: { text: emoji, key: msg.key } })
  };

  try {
    await plugin.execute(ctx);
  } catch (err) {
    console.error(`Plugin ${plugin.name} error:`, err);
    await ctx.reply(box('Error', [String(err.message || err)]));
  }
}

module.exports = { handleMessage, parseCommand };
