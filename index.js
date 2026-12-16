const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');
const { loadDb, saveDb } = require('./lib/db');
const onConnection = require('./events/connection');
const onMessages = require('./events/messages');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['PokoraBot', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (update) => onConnection({ update, start }));
  sock.ev.on('messages.upsert', (payload) => onMessages(sock, payload));

  // rappels (.remind)
  setInterval(async () => {
    const db = loadDb();
    const now = Date.now();
    const due = db.reminders.filter((r) => r.at <= now);
    if (!due.length) return;
    db.reminders = db.reminders.filter((r) => r.at > now);
    saveDb(db);
    for (const r of due) {
      try { await sock.sendMessage(r.from, { text: `⏰ Rappel : ${r.text}` }); } catch (e) { /* ignore */ }
    }
  }, 20000);

  console.log(`${config.botName} demarre - prefixe ${config.prefix}`);
}

start().catch((err) => {
  console.error('Erreur au demarrage :', err);
  process.exit(1);
});
