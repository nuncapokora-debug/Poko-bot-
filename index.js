const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const http = require('http');
const config = require('./config');
const { loadDb, saveDb } = require('./lib/db');
const onConnection = require('./events/connection');
const onMessages = require('./events/messages');
const registry = require('./lib/registry');

const up = () => {
  const s = Math.floor(process.uptime());
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`;
};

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

  // Serveur HTTP minimal : Render (et autres hebergeurs web) exigent un port qui repond
  const port = process.env.PORT || process.env.SERVER_PORT;
  if (port) {
    http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`${config.botName} OK - ${up()} - ${registry.count} commandes`);
    }).listen(port, () => console.log(`Health check sur le port ${port}`));
  }

  console.log(`${config.botName} demarre - prefixe ${config.prefix}`);
}

start().catch((err) => {
  console.error('Erreur au demarrage :', err);
  process.exit(1);
});
