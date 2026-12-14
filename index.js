const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');
const config = require('./config');

const DB_PATH = path.join(__dirname, 'db.json');

function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch (e) {
    return { users: {}, notes: [], stats: { messages: 0 } };
  }
}

function saveDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

// Un message vient de 34678227828@s.whatsapp.net : on compare le numero seul
function isOwner(jid) {
  if (!config.ownerNumber) return false;
  return onlyDigits(jid.split('@')[0]) === onlyDigits(config.ownerNumber);
}

function menu() {
  return [
    `*${config.botName}*`,
    `${config.prefix}ping - verifier que le bot repond`,
    `${config.prefix}menu - afficher ce menu`,
    `${config.prefix}stats - statistiques`,
    `${config.prefix}save <texte> - enregistrer une note`,
    `${config.prefix}notes - lister les notes`,
  ].join('\n');
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['Bot', 'Chrome', '1.0.0'],
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('\nScanne ce QR code avec WhatsApp > Appareils connectes :\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      console.log(`${config.botName} connecte`);
    }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      const reconnect = code !== DisconnectReason.loggedOut;
      console.log('Deconnecte (' + code + ')' + (reconnect ? ' -> reconnexion' : ' -> session fermee'));
      if (reconnect) start();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      '';
    if (!text.startsWith(config.prefix)) return;

    const [cmd, ...args] = text.slice(config.prefix.length).trim().split(/\s+/);
    const command = (cmd || '').toLowerCase();
    const db = loadDb();

    if (config.features.logMessages) {
      db.stats.messages = (db.stats.messages || 0) + 1;
      db.users[from] = {
        name: msg.pushName || db.users[from]?.name || null,
        lastSeen: new Date().toISOString(),
      };
      saveDb(db);
    }

    const ownerOnly = config.ownerOnly || [];
    if (ownerOnly.includes(command) && !isOwner(from)) {
      await sock.sendMessage(from, { text: `Commande reservee au proprietaire de ${config.botName}.` });
      return;
    }

    let reply = null;
    switch (command) {
      case 'ping':
        reply = 'pong';
        break;
      case 'menu':
      case 'help':
        reply = menu();
        break;
      case 'stats':
        reply = `Messages traites : ${db.stats.messages || 0}\nContacts : ${Object.keys(db.users || {}).length}`;
        break;
      case 'save': {
        const note = args.join(' ').trim();
        if (!note) {
          reply = `Usage : ${config.prefix}save <texte>`;
        } else {
          db.notes = db.notes || [];
          db.notes.push({ from, note, at: new Date().toISOString() });
          saveDb(db);
          reply = 'Note enregistree';
        }
        break;
      }
      case 'notes': {
        const notes = (db.notes || []).slice(-10);
        reply = notes.length
          ? notes.map((n, i) => `${i + 1}. ${n.note}`).join('\n')
          : 'Aucune note pour le moment.';
        break;
      }
      default:
        reply = `Commande inconnue. Essaie ${config.prefix}menu`;
    }

    if (reply) await sock.sendMessage(from, { text: reply });
  });
}

start().catch((err) => {
  console.error('Erreur au demarrage :', err);
  process.exit(1);
});
