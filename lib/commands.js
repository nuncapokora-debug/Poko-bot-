const config = require('../config');
const { loadDb, saveDb } = require('./db');
const registry = require('./registry');

const digits = (v) => String(v || '').replace(/\D/g, '');

function isOwner(jid, db) {
  const n = digits(String(jid).split('@')[0]);
  if (config.ownerNumber && n === digits(config.ownerNumber)) return true;
  return (db.owners || []).includes(jid);
}

async function handleMessage({ sock, msg, from, isGroup, sender, text, mentioned, quoted, quotedParticipant, pushName }) {
  const db = loadDb();
  db.stats.messages = (db.stats.messages || 0) + 1;
  db.users[sender] = db.users[sender] || {};
  db.users[sender].name = pushName || db.users[sender].name || null;
  db.users[sender].lastSeen = new Date().toISOString();
  if (typeof db.users[sender].coins !== 'number') db.users[sender].coins = 0;
  saveDb(db);

  if (db.banned.includes(sender)) return null;

  const owner = isOwner(sender, db);
  if (db.settings.mode === 'private' && !owner) return null;

  const ctx = {
    sock, msg, from, isGroup, sender, mentioned, quoted, quotedParticipant,
    name: pushName || db.users[sender].name,
    db, save: () => saveDb(db), isOwner: owner, command: null,
  };

  // mots filtres
  if (db.filters.length && db.settings.automod) {
    const low = text.toLowerCase();
    const hit = db.filters.find((f) => low.includes(f));
    if (hit && !owner) return { text: `Mot interdit detecte : ${hit}` };
  }

  if (!text.startsWith(config.prefix)) {
    if (db.settings.autoreply && db.settings.autoReplyText && !owner) return { text: db.settings.autoReplyText };
    return null;
  }

  const [raw, ...args] = text.slice(config.prefix.length).trim().split(/\s+/);
  const name = (raw || '').toLowerCase();
  const cmd = registry.find(name);

  if (!cmd) return { text: `Commande inconnue : ${config.prefix}${name}\n${config.prefix}menu pour la liste` };

  ctx.command = name;

  if (cmd.groupOnly && !isGroup) return { text: `Commande reservee aux groupes : ${config.prefix}${name}` };
  if (cmd.ownerOnly && !owner) return { text: `⛔ Commande reservee au proprietaire (${config.ownerName}).` };

  try {
    const out = await cmd.fn(args, ctx);
    if (out == null) return null;
    if (typeof out === 'string') return { text: out };
    if (out.imageBuffer) return { imageBuffer: out.imageBuffer, caption: out.caption };
    if (out.image) return { image: out.image, caption: out.caption };
    if (out.text !== undefined) return out;
    return { text: String(out) };
  } catch (e) {
    return { text: `Erreur dans ${config.prefix}${name} : ${e.message}` };
  }
}

module.exports = { handleMessage, isOwner };
