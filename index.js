const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcodeTerminal = require('qrcode-terminal');
const QRCode = require('qrcode');
const http = require('http');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { loadPlugins } = require('./src/lib/loader');
const { handleMessage } = require('./src/handler');
const { ensureDataFiles } = require('./src/lib/db');
const { getGroup } = require('./src/lib/groupSettings');
const { getGroupMetadata, invalidateGroupMetadata } = require('./src/lib/groupMeta');
const { TTLMap } = require('./src/lib/cache');
const { flushAll } = require('./src/lib/store');
const { box } = require('./src/lib/ui');

const DISCORD_QR_WEBHOOK = process.env.DISCORD_QR_WEBHOOK || '';
const RECONNECT_BASE_MS = 5000;
const RECONNECT_MAX_MS = 60000;

let lastQr = '';
let lastQrSentAt = 0;
let reconnectAttempts = 0;
let reconnectTimer = null;
let shuttingDown = false;
let activeSock = null;
let online = false;
let onlineSince = null;
const startedAtBoot = Date.now();

// De-duplicate messages replayed by WhatsApp after a reconnect or retry.
const seenMessages = new TTLMap(10 * 60 * 1000, 5000, 60000);
// Recent message cache used to answer Baileys retry receipts.
const recentMessages = new TTLMap(10 * 60 * 1000, 1000, 60000);
const logger = pino({ level: process.env.LOG_LEVEL || 'silent' });

function messageKey(msg) {
  return `${msg.key?.remoteJid || ''}:${msg.key?.id || ''}`;
}

async function sendQrToDiscord(qr) {
  if (!DISCORD_QR_WEBHOOK) return;
  const now = Date.now();
  if (qr === lastQr && now - lastQrSentAt < 120000) return;
  if (now - lastQrSentAt < 20000) return;
  lastQr = qr;
  lastQrSentAt = now;
  try {
    const buf = await QRCode.toBuffer(qr, { type: 'png', width: 512, margin: 2, errorCorrectionLevel: 'M' });
    const form = new FormData();
    form.append('content', `**${config.botName} WhatsApp QR**\nScan this from WhatsApp > Linked Devices. A new QR will be sent only when needed.`);
    form.append('files[0]', new Blob([buf], { type: 'image/png' }), 'rxnzzz-whatsapp-qr.png');
    const res = await fetch(DISCORD_QR_WEBHOOK, { method: 'POST', body: form });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error('Discord QR webhook failed:', res.status, text.slice(0, 200));
    } else {
      console.log('QR image sent to Discord webhook.');
    }
  } catch (err) {
    console.error('Discord QR webhook error:', err.message);
  }
}

function scheduleReconnect(plugins) {
  if (shuttingDown || reconnectTimer) return;
  const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * Math.pow(2, Math.min(reconnectAttempts, 4)));
  reconnectAttempts += 1;
  console.log(`Reconnecting in ${Math.round(delay / 1000)}s (attempt ${reconnectAttempts})`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    start(plugins).catch((err) => {
      console.error('Reconnect failed:', err.message);
      scheduleReconnect(plugins);
    });
  }, delay);
  if (typeof reconnectTimer.unref === 'function') reconnectTimer.unref();
}

async function processUpsert(sock, plugins, upsert) {
  const { messages = [], type } = upsert || {};
  if (type !== 'notify') return;
  for (const msg of messages) {
    if (!msg?.message) continue;
    if (msg.key?.remoteJid === 'status@broadcast') continue;
    const key = messageKey(msg);
    if (msg.key?.id) recentMessages.set(key, msg);
    if (seenMessages.get(key)) continue;
    seenMessages.set(key, true);
    try {
      await handleMessage(sock, msg, plugins);
    } catch (err) {
      console.error('Handler error:', err);
    }
  }
}

async function start(existingPlugins) {
  if (shuttingDown) return null;
  if (activeSock) {
    try { activeSock.ev.removeAllListeners(); } catch {}
    try { activeSock.end(new Error('replaced')); } catch {}
    activeSock = null;
  }

  ensureDataFiles();
  const plugins = existingPlugins || loadPlugins(path.join(__dirname, 'plugins'));
  const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, config.sessionName));
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger,
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger)
    },
    browser: [config.botName, 'Chrome', '1.0.0'],
    generateHighQualityLinkPreview: true,
    markOnlineOnConnect: false,
    connectTimeoutMs: 60000,
    defaultQueryTimeoutMs: 60000,
    keepAliveIntervalMs: 30000,
    qrTimeout: 120000,
    cachedGroupMetadata: async (jid) => {
      try {
        return await getGroupMetadata(sock, jid);
      } catch {
        return undefined;
      }
    },
    getMessage: async (key) => {
      const cached = recentMessages.get(`${key?.remoteJid || ''}:${key?.id || ''}`);
      return cached?.message || undefined;
    },
    getRecentMessage: async (key) => {
      const cached = recentMessages.get(`${key?.remoteJid || ''}:${key?.id || ''}`);
      return cached || undefined;
    },
  });

  activeSock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      if (DISCORD_QR_WEBHOOK) {
        console.log(`QR received for ${config.botName}. Sending QR image to Discord webhook...`);
        sendQrToDiscord(qr).catch((err) => console.error('QR send error:', err.message));
      } else {
        console.log(`\nScan this QR to connect ${config.botName}:\n`);
        try { qrcodeTerminal.generate(qr, { small: true }); } catch {}
        console.log('Tip: set DISCORD_QR_WEBHOOK env var to receive QR as an image on Discord.');
      }
    }
    if (connection === 'close') {
      online = false;
      const reason = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = reason === DisconnectReason.loggedOut;
      if (loggedOut) {
        console.log('Connection closed: logged out. Delete the session folder and scan again.');
        reconnectAttempts = 0;
        if (activeSock === sock) activeSock = null;
        return;
      }
      console.log('Connection closed:', reason, '- will reconnect.');
      try { sock.ev.removeAllListeners(); } catch {}
      if (activeSock === sock) activeSock = null;
      scheduleReconnect(plugins);
    } else if (connection === 'open') {
      online = true;
      onlineSince = new Date().toISOString();
      reconnectAttempts = 0;
      lastQr = '';
      console.log(`${config.botName} is online.`);
    }
  });

  // Process upsert batches sequentially so ordering is preserved.
  let upsertQueue = Promise.resolve();
  sock.ev.on('messages.upsert', (upsert) => {
    upsertQueue = upsertQueue
      .then(() => processUpsert(sock, plugins, upsert))
      .catch((err) => console.error('upsert queue error:', err.message));
  });

  sock.ev.on('groups.update', (updates) => {
    for (const u of updates || []) {
      if (u?.id) invalidateGroupMetadata(u.id);
    }
  });

  sock.ev.on('groups.upsert', (groups) => {
    for (const g of groups || []) {
      if (g?.id) invalidateGroupMetadata(g.id);
    }
  });

  sock.ev.on('group-participants.update', async (update) => {
    try {
      const { id, participants, action } = update;
      if (id) invalidateGroupMetadata(id);
      if (!['add', 'remove'].includes(action)) return;
      const g = getGroup(id);
      const needWelcome = action === 'add' && g.welcome?.on;
      const needGoodbye = action === 'remove' && g.goodbye?.on;
      if (!needWelcome && !needGoodbye) return;
      const meta = await getGroupMetadata(sock, id).catch(() => null);
      const groupName = meta?.subject || 'this group';
      for (const p of participants) {
        const jid = typeof p === 'string' ? p : (p.id || p.phoneNumber || '');
        const number = String(jid).replace(/@.*/, '');
        if (needWelcome) {
          const text = (g.welcome.text || 'Welcome @user to @group.')
            .replace(/@user/g, `@${number}`)
            .replace(/@group/g, groupName);
          await sock.sendMessage(id, { text: box('Welcome', [text]), mentions: [jid] });
        }
        if (needGoodbye) {
          const text = (g.goodbye.text || '@user left @group.')
            .replace(/@user/g, `@${number}`)
            .replace(/@group/g, groupName);
          await sock.sendMessage(id, { text: box('Goodbye', [text]), mentions: [jid] });
        }
      }
    } catch (err) {
      console.error('group-participants.update error:', err.message);
    }
  });

  sock.reloadPlugins = () => {
    const fresh = loadPlugins(path.join(__dirname, 'plugins'));
    plugins.length = 0;
    plugins.push(...fresh);
    return fresh.length;
  };

  return sock;
}

// Railway mounts one volume per service; keep JSON data on the session volume
// when /app/database is not itself mounted.
(function linkDatabaseToSessionVolume() {
  const dbDir = path.join(__dirname, 'database');
  const sessionDir = path.join(__dirname, config.sessionName);
  if (fs.existsSync(dbDir) || !fs.existsSync(sessionDir)) return;
  try {
    const target = path.join(sessionDir, 'database');
    fs.mkdirSync(target, { recursive: true });
    fs.symlinkSync(target, dbDir, 'dir');
    console.log('Database persisted on session volume:', target);
  } catch (err) {
    console.warn('Could not link database to session volume:', err.message);
  }
})();

const PORT = process.env.PORT || 3000;
const server = http.createServer((req, res) => {
  if (req.url && req.url !== '/' && req.url !== '/health') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'not found' }));
    return;
  }
  const body = {
    ok: true,
    bot: config.botName,
    online,
    uptimeSec: Math.round((Date.now() - startedAtBoot) / 1000),
    onlineSince,
    pid: process.pid
  };
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
});
server.listen(PORT, '0.0.0.0', () => console.log(`Health server listening on ${PORT}`));

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down...`);
  if (reconnectTimer) clearTimeout(reconnectTimer);
  try { flushAll(); } catch {}
  try { server.close(); } catch {}
  try { require('./src/lib/rich').closeBrowser(); } catch {}
  try {
    if (activeSock) {
      activeSock.ev.removeAllListeners();
      activeSock.end(new Error('shutdown'));
    }
  } catch {}
  setTimeout(() => process.exit(0), 500).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err?.message || err));

start().catch((err) => {
  console.error('Failed to start bot:', err);
  process.exit(1);
});
