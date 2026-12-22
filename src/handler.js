const fs = require('fs');
const path = require('path');
const config = require('../config');
const { serialize } = require('./lib/serialize');
const { getRole, hasRole, isGroupAdmin, isOwner } = require('./lib/permissions');
const { getUser, setUser } = require('./lib/db');
const { getGame, clearGame } = require('./lib/game');
const settings = require('./lib/settings');
const { box } = require('./lib/ui');
const { getGroup } = require('./lib/groupSettings');
const { getAfk, clearAfk } = require('./lib/afk');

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
  if (m.body) console.log('[MSG]', { from: m.from, sender: m.sender, senderNumber: m.senderNumber, isGroup: m.isGroup, body: m.body.slice(0, 80) });

  const senderId = m.senderNumberJid || m.sender;
  const existing = getUser(senderId, { role: config.defaultRole || 'user', name: m.pushName });
  if (m.pushName && existing.name !== m.pushName) setUser(senderId, { name: m.pushName });

  const prefix = settings.getPrefix();

  // AFK: clear when sender speaks
  const myAfk = getAfk(senderId);
  if (myAfk) {
    clearAfk(senderId);
    await sock.sendMessage(m.from, { text: box('AFK', [`Welcome back, ${m.pushName || 'friend'}.`, 'Your AFK status was removed.']) }, { quoted: msg });
  }

  // AFK: notify when mentioning/replying AFK user
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  const replied = msg.message?.extendedTextMessage?.contextInfo?.participant;
  const targets = [...new Set([...(mentioned || []), ...(replied ? [replied] : [])])];
  for (const t of targets) {
    const afk = getAfk(t);
    if (afk) {
      const ago = Math.max(1, Math.floor((Date.now() - afk.since) / 60000));
      await sock.sendMessage(m.from, { text: box('AFK', [`@${t.replace(/@.*/, '')} is AFK.`, `Reason: ${afk.reason || '-'}`, `Since: ${ago} minute(s) ago`]), mentions: [t] }, { quoted: msg });
      break;
    }
  }

  // Anti-link (group)
  if (m.isGroup && m.body && !m.body.startsWith(prefix)) {
    const g = getGroup(m.from);
    if (g.antilink?.on) {
      const hasLink = /(https?:\/\/|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|instagram\.com\/|tiktok\.com\/)/i.test(m.body);
      if (hasLink) {
        const admin = await isGroupAdmin(sock, m.from, m.sender) || await isGroupAdmin(sock, m.from, senderId);
        const owner = isOwner(senderId) || isOwner(m.sender);
        if (!admin && !owner) {
          try { await sock.sendMessage(m.from, { delete: msg.key }); } catch {}
          await sock.sendMessage(m.from, { text: box('Anti-Link', [`Links are not allowed in this group.`, `User: @${m.sender.replace(/@.*/, '')}`]), mentions: [m.sender] });
          return;
        }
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

  // @plugin <name> : save a plugin from a replied JS document (admin/owner)
  const mentionMatch = m.body.match(/^@plugin\s+([a-z0-9_-]+)$/i);
  if (mentionMatch) {
    if (!hasRole(senderId, 'admin', m.pushName)) {
      await sock.sendMessage(m.from, { text: box('Access Denied', ['This action is for the owner only.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
      return;
    }
    const name = mentionMatch[1].toLowerCase();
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
    try {
      const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
      const stream = await downloadContentFromMessage(doc, 'document');
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      const code = buf.toString('utf8');
      const hasExport = code.includes('module.exports');
      const hasExecute = code.includes('execute');
      if (!hasExport || !hasExecute) {
        await sock.sendMessage(m.from, { text: box('Plugin Install', ['Invalid plugin file.', 'It must export an object with an execute function.']) }, { quoted: msg });
        return;
      }
      const pluginsDir = path.join(__dirname, '../plugins');
      const dest = path.join(pluginsDir, `${name}.js`);
      fs.writeFileSync(dest, code);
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
  const pluginShortcut = m.body.match(new RegExp(`^(?:\\.|${escaped})(?:plugin_)([a-z0-9_-]+)(?:\\s+([\\s\\S]*))?$`, 'i'));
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
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const repliedParticipant = msg.message?.extendedTextMessage?.contextInfo?.participant || '';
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
  if (!hasRole(m.sender, requiredRole, m.pushName)) {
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
    const admin = await isGroupAdmin(sock, m.from, m.sender) || await isGroupAdmin(sock, m.from, senderId);
    const owner = isOwner(senderId) || isOwner(m.sender);
    if (!admin && !owner) {
      await sock.sendMessage(m.from, { text: box('Access Denied', ['This command is for group admins only.', `Type ${prefix}menu to see available commands.`]) }, { quoted: msg });
      return;
    }
  }
  if (plugin.botAdminOnly && m.isGroup) {
    const meta = await sock.groupMetadata(m.from);
    const botJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
    const bot = meta.participants.find((p) => p.id === botJid);
    if (!bot?.admin) {
      await sock.sendMessage(m.from, { text: box('Bot Permission', ['I need to be a group admin to do that.']) }, { quoted: msg });
      return;
    }
  }

  const ctx = {
    sock,
    msg,
    m,
    from: m.from,
    sender: m.sender,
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
    isOwner: isOwner(m.sender),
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
