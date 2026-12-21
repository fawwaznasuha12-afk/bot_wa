const fs = require('fs');
const path = require('path');
const config = require('../config');
const { serialize } = require('./lib/serialize');
const { getRole, hasRole, isGroupAdmin, isOwner } = require('./lib/permissions');
const { getUser, setUser } = require('./lib/db');
const { getGame, clearGame } = require('./lib/game');
const settings = require('./lib/settings');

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

  const existing = getUser(m.sender, { role: config.defaultRole || 'user', name: m.pushName });
  if (m.pushName && existing.name !== m.pushName) setUser(m.sender, { name: m.pushName });

  const prefix = settings.getPrefix();

  // game answer hook (non-command)
  const game = getGame(m.from);
  if (game && m.body && !m.body.startsWith(prefix)) {
    const answer = m.body.trim().toLowerCase();
    if (answer === 'give up' || answer === 'nyerah') {
      clearGame(m.from);
      await sock.sendMessage(m.from, { text: `Game over. The answer was *${game.answer}*.` }, { quoted: msg });
      return;
    }
    if ((game.type === 'math' || game.type === 'quiz') && answer === String(game.answer).toLowerCase()) {
      clearGame(m.from);
      await sock.sendMessage(m.from, { text: `Correct. The answer is *${game.answer}*.` }, { quoted: msg });
      return;
    }
  }

  // @plugin <name> : save a plugin from a replied JS document (admin/owner)
  const mentionMatch = m.body.match(/^@plugin\s+([a-z0-9_-]+)$/i);
  if (mentionMatch) {
    if (!hasRole(m.sender, 'admin', m.pushName)) {
      await sock.sendMessage(m.from, { text: 'Only the owner or an admin can install plugins.' }, { quoted: msg });
      return;
    }
    const name = mentionMatch[1].toLowerCase();
    const quoted = m.quoted;
    const doc = quoted?.message?.documentMessage;
    if (!doc) {
      await sock.sendMessage(m.from, { text: `Reply to a .js file with: @plugin <name>` }, { quoted: msg });
      return;
    }
    const fileName = (doc.fileName || '').toLowerCase();
    if (!fileName.endsWith('.js')) {
      await sock.sendMessage(m.from, { text: 'The file must use the .js extension.' }, { quoted: msg });
      return;
    }
    try {
      const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
      const stream = await downloadContentFromMessage(doc, 'document');
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      const code = buf.toString('utf8');
      if (!/module\.exports\s*=/.test(code) || !/execute\s*[:(]/.test(code)) {
        await sock.sendMessage(m.from, { text: 'Invalid plugin. It must export an object with an execute function.' }, { quoted: msg });
        return;
      }
      const pluginsDir = path.join(__dirname, '../plugins');
      const dest = path.join(pluginsDir, `${name}.js`);
      fs.writeFileSync(dest, code);
      if (typeof sock.reloadPlugins === 'function') sock.reloadPlugins();
      await sock.sendMessage(m.from, { text: `Plugin saved as *${name}.js*.\nRun it with: ${prefix}plugin_${name} (or the command defined in the plugin).` }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(m.from, { text: `Could not save the plugin: ${err.message}` }, { quoted: msg });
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
      await sock.sendMessage(m.from, { text: `Hi${m.pushName ? ' ' + m.pushName : ''}. I'm *${config.botName}*.\nType *${prefix}menu* to see what I can do.\nCurrent prefix: *${prefix}*` }, { quoted: msg });
    }
    return;
  }

  const plugin = plugins.find((p) => {
    if (p.name === cmd.name) return true;
    if (Array.isArray(p.alias)) return p.alias.includes(cmd.name);
    return false;
  });
  if (!plugin) return;

  const role = getRole(m.sender, m.pushName);
  const requiredRole = plugin.role || 'user';
  if (!hasRole(m.sender, requiredRole, m.pushName)) {
    await sock.sendMessage(m.from, { text: `This command is for *${requiredRole}* only.` }, { quoted: msg });
    return;
  }

  if (plugin.groupOnly && !m.isGroup) {
    await sock.sendMessage(m.from, { text: 'This command only works in groups.' }, { quoted: msg });
    return;
  }
  if (plugin.privateOnly && m.isGroup) {
    await sock.sendMessage(m.from, { text: 'This command only works in private chat.' }, { quoted: msg });
    return;
  }
  if (plugin.groupAdminOnly && m.isGroup) {
    const admin = await isGroupAdmin(sock, m.from, m.sender);
    const owner = isOwner(m.sender);
    if (!admin && !owner) {
      await sock.sendMessage(m.from, { text: 'Only group admins can use this command.' }, { quoted: msg });
      return;
    }
  }
  if (plugin.botAdminOnly && m.isGroup) {
    const meta = await sock.groupMetadata(m.from);
    const botJid = sock.user?.id ? sock.user.id.split(':')[0] + '@s.whatsapp.net' : '';
    const bot = meta.participants.find((p) => p.id === botJid);
    if (!bot?.admin) {
      await sock.sendMessage(m.from, { text: 'I need to be a group admin to do that.' }, { quoted: msg });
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
    await ctx.reply(`Error: ${err.message || err}`);
  }
}

module.exports = { handleMessage, parseCommand };
