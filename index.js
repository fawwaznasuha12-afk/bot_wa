const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const http = require('http');
const path = require('path');
const config = require('./config');
const { loadPlugins } = require('./src/lib/loader');
const { handleMessage } = require('./src/handler');
const { ensureDataFiles } = require('./src/lib/db');
const { getGroup } = require('./src/lib/groupSettings');
const { box } = require('./src/lib/ui');

async function start() {
  ensureDataFiles();
  const plugins = loadPlugins(path.join(__dirname, 'plugins'));
  const { state, saveCreds } = await useMultiFileAuthState(path.join(__dirname, config.sessionName));
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' }))
    },
    browser: [config.botName, 'Chrome', '1.0.0'],
    generateHighQualityLinkPreview: true,
    markOnlineOnConnect: false
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      console.log(`\nScan this QR to connect ${config.botName}:\n`);
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = reason !== DisconnectReason.loggedOut;
      console.log('Connection closed:', reason, shouldReconnect ? '(reconnecting)' : '(logged out)');
      if (shouldReconnect) start().catch(console.error);
    } else if (connection === 'open') {
      console.log(`${config.botName} is online.`);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages[0];
    if (!msg?.message) return;
    if (msg.key?.remoteJid === 'status@broadcast') return;
    try {
      await handleMessage(sock, msg, plugins);
    } catch (err) {
      console.error('Handler error:', err);
    }
  });

  sock.ev.on('group-participants.update', async (update) => {
    try {
      const { id, participants, action } = update;
      if (!['add', 'remove'].includes(action)) return;
      const g = getGroup(id);
      if (!g.welcome?.on) return;
      for (const p of participants) {
        const jid = typeof p === 'string' ? p : (p.id || p.phoneNumber || '');
        const number = String(jid).replace(/@.*/, '');
        if (action === 'add') {
          const text = (g.welcome.text || 'Welcome @user to @group.')
            .replace(/@user/g, `@${number}`)
            .replace(/@group/g, (await sock.groupMetadata(id).catch(() => ({ subject: 'this group' }))).subject || 'this group');
          await sock.sendMessage(id, { text: box('Welcome', [text]), mentions: [jid] });
        } else {
          const text = `@${number} left the group.`;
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

const PORT = process.env.PORT || 3000;
http.createServer((_, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end(`${config.botName} is running`);
}).listen(PORT, '0.0.0.0', () => console.log(`Health server listening on ${PORT}`));

start().catch((err) => {
  console.error('Failed to start bot:', err);
  process.exit(1);
});
