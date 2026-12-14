// Version Discord du bot : memes commandes, memes donnees (db.json)
const { Client, GatewayIntentBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config');

const DB_PATH = path.join(__dirname, 'db.json');
const TOKEN = process.env.DISCORD_TOKEN || config.discord?.token || '';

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

function isOwner(userId) {
  const owner = config.discord?.ownerId || '';
  return Boolean(owner) && userId === owner;
}

function menu() {
  return [
    `**${config.botName}**`,
    `\`${config.prefix}ping\` - verifier que le bot repond`,
    `\`${config.prefix}menu\` - afficher ce menu`,
    `\`${config.prefix}stats\` - statistiques`,
    `\`${config.prefix}save <texte>\` - enregistrer une note`,
    `\`${config.prefix}notes\` - lister les notes`,
  ].join('\n');
}

if (!TOKEN) {
  console.error('DISCORD_TOKEN manquant : ajoute-le dans .env (voir .env.example)');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once('ready', () => {
  console.log(`${config.botName} connecte a Discord en tant que ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.content.startsWith(config.prefix)) return;

  const [rawCmd, ...args] = message.content.slice(config.prefix.length).trim().split(/\s+/);
  const command = (rawCmd || '').toLowerCase();
  const db = loadDb();

  if (config.features.logMessages) {
    db.stats.messages = (db.stats.messages || 0) + 1;
    db.users[message.author.id] = {
      name: message.author.username,
      lastSeen: new Date().toISOString(),
    };
    saveDb(db);
  }

  const ownerOnly = config.ownerOnly || [];
  if (ownerOnly.includes(command) && !isOwner(message.author.id)) {
    return message.reply(`Commande reservee au proprietaire de ${config.botName}.`);
  }

  switch (command) {
    case 'ping':
      return message.reply('pong');
    case 'menu':
    case 'help':
      return message.reply(menu());
    case 'stats':
      return message.reply(
        `Messages traites : ${db.stats.messages || 0}\nContacts : ${Object.keys(db.users || {}).length}`
      );
    case 'save': {
      const note = args.join(' ').trim();
      if (!note) return message.reply(`Usage : ${config.prefix}save <texte>`);
      db.notes = db.notes || [];
      db.notes.push({ from: message.author.id, note, at: new Date().toISOString() });
      saveDb(db);
      return message.reply('Note enregistree');
    }
    case 'notes': {
      const notes = (db.notes || []).slice(-10);
      return message.reply(
        notes.length ? notes.map((n, i) => `${i + 1}. ${n.note}`).join('\n') : 'Aucune note pour le moment.'
      );
    }
    default:
      return message.reply(`Commande inconnue. Essaie ${config.prefix}menu`);
  }
});

client.login(TOKEN);
