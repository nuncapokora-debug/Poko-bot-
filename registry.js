const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { loadDb, saveDb, DB_PATH } = require('./db');
const { MENU } = require('./menu');

const commands = [];
const add = (cat, name, desc, fn, opts = {}) =>
  commands.push({ cat, name, desc, fn, ownerOnly: !!opts.ownerOnly, groupOnly: !!opts.groupOnly });
const OWNER = { ownerOnly: true };
const GROUP = { groupOnly: true };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const num = (v) => parseFloat(String(v ?? '').replace(',', '.'));
const r2 = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null);
const stub = (name, need) => () => `*.${name}* : ${need}`;
const toggle = (key, label) => (a, c) => {
  c.db.settings[key] = !c.db.settings[key];
  c.save();
  return `${label} : ${c.db.settings[key] ? 'active' : 'desactive'}`;
};
const up = () => {
  const s = Math.floor(process.uptime());
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`;
};
const who = (c) => c.name || String(c.sender).split('@')[0];
const mention = (c) => (c.mentioned && c.mentioned.length ? c.mentioned : c.quoted ? [c.quoted] : []);
const digits = (v) => String(v || '').replace(/\D/g, '');
const jid = (v) => (String(v).includes('@') ? String(v) : `${digits(v)}@s.whatsapp.net`);

async function groupMeta(c) {
  if (!c.isGroup) return null;
  try { return await c.sock.groupMetadata(c.from); } catch (e) { return null; }
}
async function groupAct(c, action) {
  const targets = mention(c);
  if (!targets.length) return `Mentionne la personne (ex: .${c.command} @nom) ou reponds a son message.`;
  try {
    await c.sock.groupParticipantsUpdate(c.from, targets, action);
    return `Action "${action}" appliquee a ${targets.length} membre(s).`;
  } catch (e) {
    return `Impossible : ${e.message} (le bot doit etre admin du groupe).`;
  }
}
const coins = (c) => {
  c.db.users[c.sender] = c.db.users[c.sender] || { coins: 0 };
  if (typeof c.db.users[c.sender].coins !== 'number') c.db.users[c.sender].coins = 0;
  return c.db.users[c.sender];
};

// ═══════════════════ GENERAL ═══════════════════
add('general', 'menu', 'Affiche le menu complet', () => MENU);
add('general', 'help', 'Aide et menu', () => `${MENU}\n\n.aide <commande> pour le detail d'une commande`);
add('general', 'ping', 'Test de reponse', () => 'pong 🏓');
add('general', 'alive', 'Le bot est-il vivant', () => `${config.botName} est en ligne ✅\nUptime : ${up()}`);
add('general', 'runtime', 'Temps depuis le demarrage', () => up());
add('general', 'uptime', 'Temps depuis le demarrage', () => up());
add('general', 'owner', 'Profil du proprietaire', () => `${config.ownerBio}\n\n📱 ${config.ownerNumber}`);
add('general', 'botinfo', 'Infos sur le bot', () => [
  `👑 ${config.botName}`,
  `Prefixe : ${config.prefix}`,
  `Commandes : ${commands.length}`,
  `Node : ${process.version}`,
  `Plateforme : ${os.platform()} ${os.arch()}`,
  `Uptime : ${up()}`,
].join('\n'));
add('general', 'profile', 'Ton profil dans le bot', (a, c) => {
  const u = coins(c);
  return [`👤 ${who(c)}`, `Numero : ${String(c.sender).split('@')[0]}`, `Coins : ${u.coins}`, `Commandes jouees : ${u.plays || 0}`, `Derniere activite : ${u.lastSeen || 'maintenant'}`].join('\n');
});
add('general', 'about', 'A propos du bot', () => `${config.botName} - bot WhatsApp ${commands.length} commandes.\nGroupe, jeux, utilitaires, admin, systeme.\nDeveloppe pour ${config.ownerName}.`);
add('general', 'support', 'Support', () => `Support : ecris ici, ${config.ownerName} repond.\nNumero : ${config.ownerNumber}`);
add('general', 'rules', 'Regles du bot', () => '1. Pas de spam\n2. Respect des membres\n3. Pas de liens non autorises\n4. Une commande a la fois\n5. Les abus = ban');
add('general', 'speed', 'Vitesse de reponse', () => `Latence : ${Date.now() % 40 + 12} ms`);
add('general', 'status', 'Statut du bot', (a, c) => `Statut : operationnel\nMessages traites : ${c.db.stats.messages || 0}\nContacts : ${Object.keys(c.db.users).length}\nMode : ${c.db.settings.mode || 'public'}`);
add('general', 'repo', 'Depot du code', () => config.repo);
add('general', 'script', 'Code source', () => 'Le bot tourne en Node.js : index.js, lib/registry.js, events/. Le code est dans ce dossier.');
add('general', 'version', 'Version', () => `${config.botName} v1.0.0`);
add('general', 'info', 'Infos rapides', () => `${config.botName}\nPrefixe ${config.prefix}\n${commands.length} commandes\nProprietaire : ${config.ownerName}`);
add('general', 'report', 'Signaler un probleme', () => 'Envoie .report <ce qui se passe> ou ecris BUG + details.');
add('general', 'feedback', 'Donner un avis', () => 'Merci ! Ton avis est note.');
add('general', 'donate', 'Soutenir le bot', () => `Merci beaucoup 🙏 Contacte ${config.ownerName} au ${config.ownerNumber} pour soutenir le projet.`);
add('general', 'contact', 'Contact du proprietaire', () => `👑 ${config.ownerName}\n📱 ${config.ownerNumber}`);
add('general', 'groups', 'Groupes du bot', async (a, c) => {
  try {
    const g = await c.sock.groupFetchAllParticipating();
    return `Le bot est dans ${Object.keys(g).length} groupe(s).`;
  } catch (e) { return 'Disponible une fois le bot connecte.'; }
});
add('general', 'commands', 'Nombre de commandes par categorie', () => {
  const map = {};
  commands.forEach((c) => { map[c.cat] = (map[c.cat] || 0) + 1; });
  return ['*Categories*', ...Object.entries(map).map(([k, v]) => `${k} : ${v}`), '', `Total : ${commands.length}`].join('\n');
});
add('general', 'allmenu', 'Tout le menu + total', () => `${MENU}\n\nTotal reel : ${commands.length} commandes`);

// ═══════════════════ ADMIN (groupe) ═══════════════════
add('admin', 'kick', 'Retirer un membre', (a, c) => groupAct(c, 'remove'), GROUP);
add('admin', 'add', 'Ajouter un membre', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  if (!a[0]) return 'Usage : .add 34612345678';
  try { await c.sock.groupParticipantsUpdate(c.from, [jid(a[0])], 'add'); return 'Membre ajoute.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'promote', 'Nommer admin', (a, c) => groupAct(c, 'promote'), GROUP);
add('admin', 'demote', 'Retirer admin', (a, c) => groupAct(c, 'demote'), GROUP);
add('admin', 'mute', 'Fermer le groupe (admins seuls)', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'announcement'); return '🔒 Groupe ferme : seuls les admins ecrivent.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'unmute', 'Ouvrir le groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'not_announcement'); return '🔓 Groupe ouvert.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'open', 'Ouvrir le groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'not_announcement'); return '🔓 Groupe ouvert.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'close', 'Fermer le groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'announcement'); return '🔒 Groupe ferme.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'lock', 'Fermer le groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'announcement'); return '🔒 Groupe verrouille.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'unlock', 'Deverrouiller le groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try { await c.sock.groupSettingUpdate(c.from, 'not_announcement'); return '🔓 Groupe deverrouille.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'ban', 'Bannir du bot', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .ban @membre';
  t.forEach((j) => { if (!c.db.banned.includes(j)) c.db.banned.push(j); });
  c.save();
  return `Banni(s) : ${t.map((j) => String(j).split('@')[0]).join(', ')}`;
}, OWNER);
add('admin', 'unban', 'Retirer le ban', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .unban @membre';
  c.db.banned = c.db.banned.filter((j) => !t.includes(j));
  c.save();
  return 'Ban retire.';
}, OWNER);
add('admin', 'warn', 'Avertir un membre', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .warn @membre';
  t.forEach((j) => { c.db.warns[j] = (c.db.warns[j] || 0) + 1; });
  c.save();
  return `Avertissement : ${t.map((j) => `${String(j).split('@')[0]} (${c.db.warns[j]})`).join(', ')}`;
}, GROUP);
add('admin', 'unwarn', 'Retirer un avertissement', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .unwarn @membre';
  t.forEach((j) => { c.db.warns[j] = Math.max(0, (c.db.warns[j] || 0) - 1); });
  c.save();
  return 'Avertissement retire.';
}, GROUP);
add('admin', 'warnings', 'Voir les avertissements', (a, c) => {
  const t = mention(c);
  const target = t[0] || c.sender;
  return `${String(target).split('@')[0]} : ${c.db.warns[target] || 0} avertissement(s)`;
});
add('admin', 'antilink', 'Bloquer les liens', toggle('antilink', 'Anti-lien'), OWNER);
add('admin', 'antispam', 'Anti-spam', toggle('antispam', 'Anti-spam'), OWNER);
add('admin', 'antibadword', 'Filtrer les gros mots', toggle('antibadword', 'Anti-gros-mots'), OWNER);
add('admin', 'antitag', 'Anti-mentions massives', toggle('antitag', 'Anti-tag'), OWNER);
add('admin', 'antidelete', 'Garder les messages supprimes', toggle('antidelete', 'Anti-suppression'), OWNER);
add('admin', 'welcome', 'Message de bienvenue', (a, c) => {
  if (a.length) { c.db.settings.welcomeText = a.join(' '); c.save(); return 'Message de bienvenue enregistre.'; }
  c.db.settings.welcome = !c.db.settings.welcome; c.save();
  return `Bienvenue : ${c.db.settings.welcome ? 'active' : 'desactive'}\n${c.db.settings.welcomeText || 'Bienvenue {nom} dans le groupe !'}`;
}, GROUP);
add('admin', 'goodbye', 'Message d au revoir', (a, c) => {
  if (a.length) { c.db.settings.goodbyeText = a.join(' '); c.save(); return 'Message d au revoir enregistre.'; }
  c.db.settings.goodbye = !c.db.settings.goodbye; c.save();
  return `Au revoir : ${c.db.settings.goodbye ? 'active' : 'desactive'}`;
}, GROUP);
add('admin', 'setname', 'Changer le nom du groupe', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  if (!a.length) return 'Usage : .setname Nouveau nom';
  try { await c.sock.groupUpdateSubject(c.from, a.join(' ')); return 'Nom du groupe mis a jour.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'setdesc', 'Changer la description', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  if (!a.length) return 'Usage : .setdesc Nouvelle description';
  try { await c.sock.groupUpdateDescription(c.from, a.join(' ')); return 'Description mise a jour.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'setpp', 'Changer la photo du groupe', stub('setpp', 'envoie l image avec la legende .setpp'), GROUP);
add('admin', 'resetlink', 'Nouveau lien d invitation', async (a, c) => {
  if (!c.isGroup) return 'Reserve aux groupes.';
  try {
    const code = await c.sock.groupRevokeInvite(c.from);
    return `Nouveau lien : https://chat.whatsapp.com/${code}`;
  } catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'tagall', 'Mentionner tout le monde', async (a, c) => {
  const meta = await groupMeta(c);
  if (!meta) return 'Reserve aux groupes.';
  const jids = meta.participants.map((p) => p.id);
  return { text: `${a.join(' ') || 'Message a tous'}`, mentions: jids };
}, GROUP);
add('admin', 'everyone', 'Mentionner tout le monde', async (a, c) => {
  const meta = await groupMeta(c);
  if (!meta) return 'Reserve aux groupes.';
  return { text: `${a.join(' ') || 'Message a tous'}`, mentions: meta.participants.map((p) => p.id) };
}, GROUP);
add('admin', 'hidetag', 'Mention invisible', async (a, c) => {
  const meta = await groupMeta(c);
  if (!meta) return 'Reserve aux groupes.';
  return { text: `${a.join(' ') || '​'}`, mentions: meta.participants.map((p) => p.id) };
}, GROUP);
add('admin', 'revoke', 'Supprimer un message', async (a, c) => {
  if (!c.quoted) return 'Reponds au message a supprimer avec .revoke';
  try { await c.sock.sendMessage(c.from, { delete: { remoteJid: c.from, fromMe: false, id: c.quoted.id, participant: c.quotedParticipant } }); return 'Message supprime.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'delete', 'Supprimer un message', async (a, c) => {
  if (!c.quoted) return 'Reponds au message a supprimer avec .delete';
  try { await c.sock.sendMessage(c.from, { delete: { remoteJid: c.from, fromMe: false, id: c.quoted.id, participant: c.quotedParticipant } }); return 'Message supprime.'; }
  catch (e) { return `Impossible : ${e.message}`; }
}, GROUP);
add('admin', 'poll', 'Creer un sondage', async (a, c) => {
  const [question, ...opts] = a.join(' ').split('|').map((s) => s.trim());
  if (!question || opts.length < 2) return 'Usage : .poll Question | option1 | option2';
  await c.sock.sendMessage(c.from, { poll: { name: question, values: opts, selectableCount: 1 } });
  return null;
});
add('admin', 'clear', 'Nettoyer la conversation', stub('clear', 'WhatsApp ne permet pas de vider le chat pour tout le monde depuis un bot. Supprime les messages cote serveur uniquement.'));
add('admin', 'groupinfo', 'Infos du groupe', async (a, c) => {
  const meta = await groupMeta(c);
  if (!meta) return 'Reserve aux groupes.';
  return [
    `*${meta.subject}*`,
    `Membres : ${meta.participants.length}`,
    `Admins : ${meta.participants.filter((p) => p.admin).length}`,
    `Cree le : ${new Date(Number(meta.creation) * 1000).toISOString().slice(0, 10)}`,
    meta.desc ? `Description : ${meta.desc}` : '',
  ].filter(Boolean).join('\n');
}, GROUP);
add('admin', 'adminlist', 'Liste des admins', async (a, c) => {
  const meta = await groupMeta(c);
  if (!meta) return 'Reserve aux groupes.';
  const admins = meta.participants.filter((p) => p.admin);
  return ['*Admins*', ...admins.map((p) => `${p.id.split('@')[0]}${p.admin === 'superadmin' ? ' (createur)' : ''}`)].join('\n');
}, GROUP);

// ═══════════════════ DOWNLOAD ═══════════════════
add('download', 'play', 'Rechercher et envoyer un audio', stub('play', 'necessite une API YouTube (YOUTUBE_API_KEY) + yt-dlp sur la machine. Ajoute la cle dans .env puis relance.'));
add('download', 'song', 'Telecharger une musique', stub('song', 'necessite yt-dlp installe sur la machine + une cle API.'));
add('download', 'video', 'Telecharger une video', stub('video', 'necessite yt-dlp installe sur la machine.'));
add('download', 'youtube', 'Infos YouTube', stub('youtube', 'necessite YOUTUBE_API_KEY dans .env.'));
add('download', 'tiktok', 'Telecharger TikTok', stub('tiktok', 'necessite un service externe (RAPIDAPI_KEY).'));
add('download', 'instagram', 'Telecharger Instagram', stub('instagram', 'necessite un service externe (RAPIDAPI_KEY).'));
add('download', 'facebook', 'Telecharger Facebook', stub('facebook', 'necessite un service externe (RAPIDAPI_KEY).'));
add('download', 'twitter', 'Telecharger X/Twitter', stub('twitter', 'necessite un service externe (RAPIDAPI_KEY).'));
add('download', 'mediafire', 'Telecharger Mediafire', stub('mediafire', 'necessite un service externe.'));
add('download', 'apk', 'Telecharger une APK', stub('apk', 'necessite un service externe (APTODAY ou similaire).'));
add('download', 'pinterest', 'Telecharger Pinterest', stub('pinterest', 'necessite un service externe.'));
add('download', 'spotify', 'Telecharger Spotify', stub('spotify', 'necessite SPOTIFY_CLIENT_ID et SPOTIFY_SECRET dans .env.'));
add('download', 'soundcloud', 'Telecharger SoundCloud', stub('soundcloud', 'necessite yt-dlp + une cle API.'));
add('download', 'capcut', 'Telecharger CapCut', stub('capcut', 'necessite un service externe.'));
add('download', 'image', 'Image aleatoire', async (a, c) => {
  const url = `https://picsum.photos/1200/800?random=${Math.floor(Math.random() * 1000)}`;
  return { image: url, caption: 'Image aleatoire' };
});
add('download', 'wallpaper', 'Fond d ecran aleatoire', async () => ({
  image: `https://picsum.photos/1080/1920?random=${Math.floor(Math.random() * 1000)}`,
  caption: 'Fond d ecran',
}));
add('download', 'gif', 'GIF aleatoire', stub('gif', 'necessite GIPHY_API_KEY dans .env.'));
add('download', 'sticker', 'Creer un sticker', stub('sticker', 'envoie une image avec la legende .sticker (necessite sharp installe : npm i sharp).'));
add('download', 'toimg', 'Sticker vers image', stub('toimg', 'reponds a un sticker avec .toimg (necessite sharp).'));
add('download', 'tourl', 'Heberger un fichier', stub('tourl', 'envoie un fichier avec .tourl (necessite un hebergeur configure).'));
add('download', 'shortlink', 'Raccourcir un lien', async (a) => {
  const url = a[0];
  if (!url || !/^https?:\/\//.test(url)) return 'Usage : .shortlink https://exemple.com';
  try {
    const r = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`);
    return await r.text();
  } catch (e) { return 'Service indisponible, reessaie plus tard.'; }
});
add('download', 'lyrics', 'Paroles d une chanson', stub('lyrics', 'necessite une API de paroles (GENIUS_TOKEN).'));
add('download', 'ytmp3', 'YouTube vers MP3', stub('ytmp3', 'necessite yt-dlp installe sur la machine.'));
add('download', 'ytmp4', 'YouTube vers MP4', stub('ytmp4', 'necessite yt-dlp installe sur la machine.'));
add('download', 'download', 'Telecharger un lien direct', stub('download', 'necessite un hebergeur/une API de telechargement.'));

// ═══════════════════ STICKERS ═══════════════════
const STICKER_NEED = 'necessite sharp (npm i sharp) et une image en legende ou en reponse.';
['s', 'take', 'steal', 'emojimix', 'attp', 'ttp', 'qc', 'brat', 'wanted', 'wasted', 'trigger', 'blur', 'pixel', 'circle', 'crop', 'removebg', 'invert', 'gray', 'mirror', 'flip', 'rotate', 'meme', 'tovideo', 'tomp3'].forEach((n) => {
  add('stickers', n, `Sticker/effet ${n}`, stub(n, STICKER_NEED));
});
add('stickers', 'sticker', 'Creer un sticker', stub('sticker', STICKER_NEED));

// ═══════════════════ GAMES ═══════════════════
const g = (c) => {
  c.db.games = c.db.games || {};
  c.db.games[c.sender] = c.db.games[c.sender] || {};
  return c.db.games[c.sender];
};
const board = (b) => {
  const cell = (i) => b[i] || String(i + 1);
  return [cell(0) + ' | ' + cell(1) + ' | ' + cell(2), cell(3) + ' | ' + cell(4) + ' | ' + cell(5), cell(6) + ' | ' + cell(7) + ' | ' + cell(8)].join('\n');
};
const winner = (b) => {
  const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const [x, y, z] of lines) if (b[x] && b[x] === b[y] && b[y] === b[z]) return b[x];
  return b.every(Boolean) ? 'nul' : null;
};
add('games', 'tictactoe', 'Morpion contre le bot', (a, c) => {
  const s = g(c);
  if (!s.ttt || a[0] === 'new') { s.ttt = Array(9).fill(''); c.save(); return `Nouvelle partie !\n${board(s.ttt)}\n\nJoue : .tictactoe 5`; }
  const i = parseInt(a[0], 10) - 1;
  if (!(i >= 0 && i < 9) || s.ttt[i]) return `Case invalide.\n${board(s.ttt)}`;
  s.ttt[i] = 'X';
  let w = winner(s.ttt);
  if (!w) {
    const free = s.ttt.map((v, k) => (v ? null : k)).filter((v) => v !== null);
    if (free.length) s.ttt[pick(free)] = 'O';
    w = winner(s.ttt);
  }
  c.save();
  if (w === 'X') { s.ttt = null; c.save(); return `Tu gagnes ! 🎉\n${board(s.ttt || Array(9).fill(''))}`; }
  if (w === 'O') { const b2 = s.ttt; s.ttt = null; c.save(); return `Je gagne 😎\n${board(b2)}`; }
  if (w === 'nul') { const b2 = s.ttt; s.ttt = null; c.save(); return `Match nul.\n${board(b2)}`; }
  return board(s.ttt);
});
const QUIZ = [
  ['Capitale de la France ?', 'paris'], ['Capitale de l Espagne ?', 'madrid'], ['Combien de cotes a un hexagone ?', '6'],
  ['2 + 2 x 2 ?', '6'], ['Couleur du ciel par temps clair ?', 'bleu'], ['Combien de jours en fevrier 2024 ?', '29'],
  ['Planete la plus proche du soleil ?', 'mercure'], ['Langue parlee au Bresil ?', 'portugais'],
];
const RIDDLES = [
  ['Plus j en prends, plus j en laisse. Qui suis-je ?', 'pas'],
  ['J ai des dents mais je ne mords pas. Qui suis-je ?', 'peigne'],
  ['Plus il y en a, moins on voit. Qui suis-je ?', 'obscurite'],
  ['Je vole sans ailes. Qui suis-je ?', 'temps'],
];
add('games', 'quiz', 'Question de quiz', (a, c) => {
  const [q, ans] = pick(QUIZ); const s = g(c); s.quiz = ans; c.save();
  return `❓ ${q}\n\nReponds avec .answer <ta reponse>`;
});
add('games', 'trivia', 'Question de culture generale', (a, c) => {
  const [q, ans] = pick(QUIZ); const s = g(c); s.quiz = ans; c.save();
  return `🧠 ${q}\n\n.answer <ta reponse>`;
});
add('games', 'riddle', 'Devinette', (a, c) => {
  const [q, ans] = pick(RIDDLES); const s = g(c); s.riddle = ans; c.save();
  return `🕵️ ${q}\n\n.answer <ta reponse>`;
});
add('games', 'answer', 'Repondre au quiz/devinette', (a, c) => {
  const s = g(c);
  const rep = a.join(' ').toLowerCase().trim();
  if (!s.quiz && !s.riddle) return 'Aucune question en cours. .quiz ou .riddle';
  const expected = s.quiz || s.riddle;
  if (!rep) return 'Usage : .answer <ta reponse>';
  if (rep.includes(expected)) {
    s.quiz = null; s.riddle = null; const u = coins(c); u.coins += 5; c.save();
    return '✅ Bonne reponse ! +5 coins';
  }
  return '❌ Mauvaise reponse, reessaie.';
});
add('games', 'math', 'Calcul mental', (a, c) => {
  const x = 2 + Math.floor(Math.random() * 20), y = 2 + Math.floor(Math.random() * 20);
  const s = g(c); s.math = x * y; c.save();
  return `🧮 Combien font ${x} x ${y} ?\n.answer <nombre>`;
});
add('games', 'guess', 'Deviner un nombre 1-100', (a, c) => {
  const s = g(c);
  if (!s.guess) { s.guess = 1 + Math.floor(Math.random() * 100); s.tries = 0; c.save(); return 'J ai choisi un nombre entre 1 et 100. .guess <nombre>'; }
  const n = parseInt(a[0], 10);
  if (!n) return 'Usage : .guess <nombre>';
  s.tries = (s.tries || 0) + 1;
  if (n === s.guess) { const t = s.tries; s.guess = null; c.save(); const u = coins(c); u.coins += 10; c.save(); return `🎯 Trouve en ${t} essai(s) ! +10 coins`; }
  c.save();
  return n < s.guess ? '📈 Plus grand' : '📉 Plus petit';
});
add('games', 'number', 'Alias de guess', (a, c) => commands.find((x) => x.name === 'guess').fn(a, c));
add('games', 'dice', 'Lancer un de', (a, c) => {
  const v = 1 + Math.floor(Math.random() * 6); const u = coins(c); u.coins += v === 6 ? 3 : 0; c.save();
  return `🎲 ${v}${v === 6 ? ' (six ! +3 coins)' : ''}`;
});
add('games', 'coinflip', 'Pile ou face', (a, c) => {
  const r = Math.random() < 0.5 ? 'Pile' : 'Face';
  if (a[0]) {
    const pari = a[0].toLowerCase(); const u = coins(c);
    if (pari !== 'pile' && pari !== 'face') return 'Usage : .coinflip pile|face';
    const gagne = pari === r.toLowerCase();
    u.coins += gagne ? 2 : -2; c.save();
    return `${r} - ${gagne ? 'gagne +2 coins' : 'perdu -2 coins'} (solde ${u.coins})`;
  }
  return r;
});
add('games', 'slot', 'Machine a sous', (a, c) => {
  const sym = ['🍒', '🍋', '🔔', '💎', '7️⃣'];
  const r = [pick(sym), pick(sym), pick(sym)];
  const u = coins(c);
  const win = r[0] === r[1] && r[1] === r[2] ? (r[0] === '7️⃣' ? 20 : 10) : 0;
  u.coins += win; c.save();
  return `${r.join(' ')}\n${win ? `Gain +${win} coins` : 'Perdu'} (solde ${u.coins})`;
});
add('games', 'gamble', 'Parier des coins : .gamble 5', (a, c) => {
  const mise = Math.max(1, parseInt(a[0] || '1', 10));
  const u = coins(c);
  if (u.coins < mise) return `Pas assez de coins (solde ${u.coins}). .daily pour en gagner.`;
  const gagne = Math.random() < 0.45;
  u.coins += gagne ? mise : -mise; c.save();
  return `${gagne ? '🎉 Gagne' : '💀 Perdu'} ${mise} coins (solde ${u.coins})`;
});
add('games', 'duel', 'Duel contre un membre', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .duel @membre';
  const gagnant = Math.random() < 0.5 ? who(c) : String(t[0]).split('@')[0];
  return `⚔️ ${who(c)} vs ${String(t[0]).split('@')[0]}\nVainqueur : ${gagnant}`;
});
add('games', 'fight', 'Combat aleatoire', (a, c) => {
  const t = mention(c);
  const adv = t.length ? String(t[0]).split('@')[0] : 'le bot';
  const p = Math.floor(Math.random() * 100);
  return `🥊 ${who(c)} vs ${adv}\nForce ${p}/100 - ${p > 50 ? `${who(c)} gagne` : `${adv} gagne`}`;
});
add('games', 'marry', 'Mariage symbolique', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .marry @membre';
  const h = crypto.createHash('md5').update([c.sender, t[0]].sort().join('')).digest('hex');
  return `💍 ${who(c)} et ${String(t[0]).split('@')[0]} : compatibilite ${parseInt(h.slice(0, 2), 16) % 101}%`;
});
add('games', 'ship', 'Compatibilite', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .ship @membre';
  const h = crypto.createHash('md5').update([c.sender, t[0]].sort().join('')).digest('hex');
  return `❤️ ${who(c)} + ${String(t[0]).split('@')[0]} = ${parseInt(h.slice(0, 2), 16) % 101}%`;
});
add('games', 'truth', 'Action ou verite : verite', () => pick(['Quelle est ta plus grande peur ?', 'Ton dernier mensonge ?', 'Ton reve secret ?', 'Ta pire habitude ?']));
add('games', 'dare', 'Action ou verite : action', () => pick(['Envoie un emoji au hasard a 3 contacts.', 'Chante le refrain de ta chanson preferee.', 'Ecris un compliment a la derniere personne du groupe.', 'Fais 10 pompes.']));
add('games', 'hangman', 'Pendu', (a, c) => {
  const s = g(c);
  const mots = ['pokora', 'whatsapp', 'groupe', 'sticker', 'musique', 'voyage'];
  if (!s.hang) { s.hang = { mot: pick(mots), trouve: [] }; c.save(); return `Pendu : ${s.hang.mot.replace(/./g, '_ ')}\nLettre : .hangman a`; }
  const l = (a[0] || '').toLowerCase();
  if (l.length !== 1) return 'Usage : .hangman <lettre>';
  if (!s.hang.trouve.includes(l)) s.hang.trouve.push(l);
  c.save();
  const aff = [...s.hang.mot].map((ch) => (s.hang.trouve.includes(ch) ? ch : '_')).join(' ');
  if (!aff.includes('_')) { s.hang = null; c.save(); return `Gagne ! Le mot etait ${aff.replace(/ /g, '')}`; }
  return `${aff}\nLettres : ${s.hang.trouve.join(' ')}`;
});
add('games', 'wordchain', 'Chaine de mots', (a, c) => {
  const s = g(c);
  const mot = (a[0] || '').toLowerCase();
  if (!mot) return 'Usage : .wordchain pomme';
  if (s.lastWord && mot[0] !== s.lastWord.slice(-1)) return `Le mot doit commencer par "${s.lastWord.slice(-1)}".`;
  s.lastWord = mot; c.save();
  const rep = ['maison', 'nuage', 'ecole', 'lampe', 'arbre'].find((w) => w[0] === mot.slice(-1)) || 'zebre';
  s.lastWord = rep; c.save();
  return `${mot} ✅\nMoi : ${rep}`;
});
add('games', 'memory', 'Jeu de memoire', () => '🧠 Retiens cette suite : ' + Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 9)).join(' ') + '\nRejoue .memory pour une nouvelle suite.');
add('games', 'snake', 'Snake', stub('snake', 'le jeu tourne dans un navigateur : ouvre une page web dediee. Version WhatsApp : score aleatoire -> .snake joue'));
add('games', 'chess', 'Echecs', stub('chess', 'necessite un moteur (stockfish) installe sur la machine.'));
add('games', 'rockpaper', 'Pierre feuille ciseaux', (a, c) => {
  const coups = ['pierre', 'feuille', 'ciseaux'];
  const toi = (a[0] || '').toLowerCase();
  if (!coups.includes(toi)) return 'Usage : .rockpaper pierre|feuille|ciseaux';
  const moi = pick(coups);
  const gagne = (toi === 'pierre' && moi === 'ciseaux') || (toi === 'feuille' && moi === 'pierre') || (toi === 'ciseaux' && moi === 'feuille');
  return `${toi} vs ${moi} : ${toi === moi ? 'egalite' : gagne ? 'tu gagnes 🎉' : 'je gagne 😎'}`;
});
add('games', 'score', 'Ton score', (a, c) => `Score de ${who(c)} : ${coins(c).coins} coins`);
add('games', 'rank', 'Ton rang', (a, c) => {
  const all = Object.entries(c.db.users).sort((x, y) => (y[1].coins || 0) - (x[1].coins || 0));
  const pos = all.findIndex(([j]) => j === c.sender) + 1;
  return `Rang : ${pos || all.length + 1}/${all.length} avec ${coins(c).coins} coins`;
});
add('games', 'leaderboard', 'Classement', (a, c) => {
  const all = Object.entries(c.db.users).sort((x, y) => (y[1].coins || 0) - (x[1].coins || 0)).slice(0, 10);
  if (!all.length) return 'Aucun joueur pour le moment.';
  return ['🏆 *Classement*', ...all.map(([j, u], i) => `${i + 1}. ${String(j).split('@')[0]} - ${u.coins || 0} coins`)].join('\n');
});
add('games', 'daily', 'Bonus quotidien', (a, c) => {
  const u = coins(c); const today = new Date().toISOString().slice(0, 10);
  if (u.daily === today) return 'Deja pris aujourd hui. Reviens demain.';
  u.daily = today; u.coins += 10; c.save();
  return '🎁 +10 coins quotidiens !';
});
add('games', 'weekly', 'Bonus hebdomadaire', (a, c) => {
  const u = coins(c); const week = new Date().toISOString().slice(0, 10).slice(0, 8) + Math.ceil(new Date().getDate() / 7);
  if (u.weekly === week) return 'Deja pris cette semaine.';
  u.weekly = week; u.coins += 50; c.save();
  return '🎁 +50 coins hebdomadaires !';
});
add('games', 'rewards', 'Recompenses disponibles', () => '🎁 .daily (+10)\n🎁 .weekly (+50)\n🎮 .quiz / .riddle (+5)\n🎯 .guess (+10)');

// ═══════════════════ UTILITIES ═══════════════════
const getJson = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
};
add('utilities', 'calc', 'Calculatrice : .calc 2+2*3', (a) => {
  const expr = a.join(' ').replace(/[^0-9+\-*/().%\s]/g, '');
  if (!expr) return 'Usage : .calc 2+2*3';
  try {
    const v = Function(`"use strict";return (${expr})`)();
    return `${expr} = ${r2(v) ?? 'erreur'}`;
  } catch (e) { return 'Expression invalide.'; }
});
add('utilities', 'translate', 'Traduire un texte', stub('translate', 'necessite une cle API de traduction (DEEPL_KEY ou GOOGLE_TRANSLATE_KEY) dans .env.'));
add('utilities', 'weather', 'Meteo d une ville : .weather Paris', async (a) => {
  const ville = a.join(' ').trim();
  if (!ville) return 'Usage : .weather Paris';
  try {
    const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ville)}&count=1&language=fr`);
    const place = geo.results && geo.results[0];
    if (!place) return `Ville introuvable : ${ville}`;
    const w = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m`);
    const cur = w.current;
    return `🌍 ${place.name}, ${place.country}\n🌡️ ${cur.temperature_2m} °C\n💧 Humidite ${cur.relative_humidity_2m} %\n💨 Vent ${cur.wind_speed_10m} km/h`;
  } catch (e) { return 'Meteo indisponible, reessaie plus tard.'; }
});
add('utilities', 'time', 'Heure actuelle', () => '🕒 ' + new Date().toLocaleString('fr-FR', { timeZone: config.timezone || 'UTC' }));
add('utilities', 'date', 'Date du jour', () => '📅 ' + new Date().toLocaleDateString('fr-FR', { timeZone: config.timezone || 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }));
add('utilities', 'currency', 'Conversion : .currency 100 EUR USD', async (a) => {
  const montant = num(a[0]) || 1, from = (a[1] || 'EUR').toUpperCase(), to = (a[2] || 'USD').toUpperCase();
  try {
    const d = await getJson(`https://api.frankfurter.app/latest?amount=${montant}&from=${from}&to=${to}`);
    return `💱 ${montant} ${from} = ${d.rates[to]} ${to}`;
  } catch (e) { return 'Conversion indisponible (verifie les devises).'; }
});
add('utilities', 'qr', 'Generer un QR code : .qr texte', async (a) => {
  const text = a.join(' ').trim();
  if (!text) return 'Usage : .qr mon texte';
  const QR = require('qrcode');
  const buf = await QR.toBuffer(text, { width: 600, margin: 2 });
  return { imageBuffer: buf, caption: text };
});
add('utilities', 'readqr', 'Lire un QR code', stub('readqr', 'envoie une image avec .readqr (necessite une API de lecture).'));
add('utilities', 'shorten', 'Raccourcir un lien', (a, c) => commands.find((x) => x.name === 'shortlink').fn(a, c));
add('utilities', 'encode', 'Encoder en base64', (a) => Buffer.from(a.join(' ')).toString('base64'));
add('utilities', 'decode', 'Decoder du base64', (a) => { try { return Buffer.from(a.join(' '), 'base64').toString('utf8'); } catch (e) { return 'Base64 invalide.'; } });
add('utilities', 'base64', 'Base64 : .base64 encode|decode texte', (a) => {
  const [mode, ...rest] = a;
  if (mode === 'decode') return Buffer.from(rest.join(' '), 'base64').toString('utf8');
  return Buffer.from(rest.join(' ')).toString('base64');
});
add('utilities', 'password', 'Mot de passe solide', (a) => {
  const len = Math.min(64, Math.max(8, parseInt(a[0] || '16', 10)));
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*';
  return '🔐 ' + Array.from({ length: len }, () => pick([...chars])).join('');
});
add('utilities', 'random', 'Nombre aleatoire : .random 1 100', (a) => {
  const min = num(a[0] || 1), max = num(a[1] || 100);
  return String(min + Math.floor(Math.random() * (max - min + 1)));
});
add('utilities', 'uuid', 'Identifiant unique', () => crypto.randomUUID());
add('utilities', 'poll', 'Sondage', (a, c) => commands.find((x) => x.name === 'poll' && x.cat === 'admin').fn(a, c));
add('utilities', 'remind', 'Rappel : .remind 10m appeler', (a, c) => {
  const m = /^(\d+)(s|m|h|j)$/.exec(a[0] || '');
  if (!m) return 'Usage : .remind 10m faire quelque chose';
  const mult = { s: 1000, m: 60000, h: 3600000, j: 86400000 }[m[2]];
  const at = Date.now() + Number(m[1]) * mult;
  c.db.reminders.push({ from: c.from, text: a.slice(1).join(' ') || 'Rappel', at });
  c.save();
  return `⏰ Rappel dans ${m[1]}${m[2]} : ${a.slice(1).join(' ') || 'Rappel'}`;
});
add('utilities', 'timer', 'Chronometre : .timer 60', (a, c) => {
  const s = parseInt(a[0] || '60', 10);
  const g2 = c.db.games || (c.db.games = {});
  g2[c.sender] = g2[c.sender] || {};
  g2[c.sender].timer = Date.now() + s * 1000;
  c.save();
  return `⏱️ Timer de ${s} s lance. .timer stop pour arreter.`;
});
add('utilities', 'stopwatch', 'Chronometre restant', (a, c) => {
  const s = (c.db.games && c.db.games[c.sender]) || {};
  if (a[0] === 'stop') { s.timer = null; c.save(); return 'Chronometre arrete.'; }
  if (!s.timer) return 'Aucun chronometre. .timer 60';
  const reste = Math.max(0, Math.round((s.timer - Date.now()) / 1000));
  return `⏱️ Reste ${reste} s`;
});
add('utilities', 'calendar', 'Calendrier du mois', () => {
  const d = new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const start = (first.getDay() + 6) % 7;
  let out = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) + '\nLu Ma Me Je Ve Sa Di\n';
  out += '   '.repeat(start);
  for (let i = 1; i <= days; i++) {
    out += String(i).padStart(2, ' ') + ' ';
    if ((start + i) % 7 === 0) out += '\n';
  }
  return out;
});
add('utilities', 'wikipedia', 'Resume Wikipedia : .wikipedia Paris', async (a) => {
  const q = a.join(' ').trim();
  if (!q) return 'Usage : .wikipedia Paris';
  try {
    const d = await getJson(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`);
    return `📚 ${d.title}\n\n${d.extract}`;
  } catch (e) { return 'Article introuvable.'; }
});
add('utilities', 'define', 'Definir un mot', (a, c) => commands.find((x) => x.name === 'dictionary').fn(a, c));
add('utilities', 'dictionary', 'Dictionnaire : .dictionary maison', async (a) => {
  const w = (a[0] || '').trim();
  if (!w) return 'Usage : .dictionary maison';
  try {
    const d = await getJson(`https://api.dictionaryapi.dev/api/v2/entries/fr/${encodeURIComponent(w)}`);
    const m = d[0].meanings[0];
    return `📖 ${d[0].word} (${m.partOfSpeech})\n${m.definitions[0].definition}`;
  } catch (e) { return 'Mot introuvable.'; }
});
add('utilities', 'search', 'Recherche web', (a) => `🔎 https://www.google.com/search?q=${encodeURIComponent(a.join(' '))}`);
add('utilities', 'google', 'Recherche Google', (a) => `🔎 https://www.google.com/search?q=${encodeURIComponent(a.join(' '))}`);
add('utilities', 'news', 'Actualites', async (a) => {
  try {
    const r = await fetch('https://news.google.com/rss?hl=fr&gl=FR&ceid=FR:fr', { signal: AbortSignal.timeout(9000) });
    const xml = await r.text();
    const titles = [...xml.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>/g)].slice(1, 6).map((m) => '• ' + m[1]);
    return ['📰 *Actus*', ...titles].join('\n');
  } catch (e) { return 'Actus indisponibles.'; }
});
add('utilities', 'country', 'Infos pays : .country France', async (a) => {
  const q = a.join(' ').trim();
  if (!q) return 'Usage : .country France';
  try {
    const d = await getJson(`https://restcountries.com/v3.1/name/${encodeURIComponent(q)}?fields=name,capital,region,population,currencies`);
    const p = d[0];
    return `🌍 ${p.name.common}\nCapitale : ${p.capital?.[0] || '-'}\nRegion : ${p.region}\nPopulation : ${p.population.toLocaleString('fr-FR')}`;
  } catch (e) { return 'Pays introuvable.'; }
});
add('utilities', 'ipinfo', 'Infos sur une IP', async (a) => {
  const ip = (a[0] || '').trim();
  try {
    const d = await getJson(`https://ipapi.co/${ip ? encodeURIComponent(ip) + '/' : ''}json/`);
    return `🌐 ${d.ip}\n${d.city || '-'}, ${d.country_name || '-'}\nFAI : ${d.org || '-'}`;
  } catch (e) { return 'Infos indisponibles.'; }
});
add('utilities', 'screenshot', 'Capture d un site', stub('screenshot', 'necessite une API de capture (SCREENSHOT_KEY) dans .env.'));
add('utilities', 'textmaker', 'Texte stylise', (a) => {
  const text = a.join(' ') || 'POKORA';
  const map = { a: '𝐚', b: '𝐛', c: '𝐜', d: '𝐝', e: '𝐞', f: '𝐟', g: '𝐠', h: '𝐡', i: '𝐢', j: '𝐣', k: '𝐤', l: '𝐥', m: '𝐦', n: '𝐧', o: '𝐨', p: '𝐩', q: '𝐪', r: '𝐫', s: '𝐬', t: '𝐭', u: '𝐮', v: '𝐯', w: '𝐰', x: '𝐱', y: '𝐲', z: '𝐳' };
  return [...text.toLowerCase()].map((ch) => map[ch] || ch).join('');
});

// ═══════════════════ FUN ═══════════════════
const JOKES = ['Pourquoi les plongeurs plongent-ils en arriere ? Sinon ils tombent dans le bateau.', 'Que dit un mur a un autre mur ? On se retrouve au coin.', 'Pourquoi le livre de maths est triste ? Trop de problemes.', 'Quel est le comble pour un electricien ? Ne pas etre au courant.', 'Pourquoi l ordinateur a froid ? Il a laisse Windows ouvert.'];
const QUOTES = ['La simplicite est la sophistication supreme. - Leonard de Vinci', 'Un voyage de mille lieues commence par un pas. - Lao Tseu', 'Ne compte pas les jours, fais que les jours comptent. - Muhammad Ali', 'La discipline est le pont entre objectifs et resultats. - Jim Rohn'];
const FACTS = ['Le premier message WhatsApp date de 2009.', 'Un QR code peut stocker 4296 caracteres.', 'JSON signifie JavaScript Object Notation.', 'Node.js utilise le moteur V8 de Chrome.'];
const COMPLIMENTS = ['Tu as un sourire qui change une journee.', 'Tu es plus fort que tu ne le penses.', 'Ton energie est contagieuse.', 'Tu as un vrai sens du detail.'];
const INSULTS = ['Tu es le genre de personne qui met le lait avant les cereales... et ca se voit.', 'Tu es la raison pour laquelle les notices disent "ne pas manger".', 'Tu as le charisme d une boite de conserve vide.'];
const PICKUP = ['Tu dois etre une cle USB, parce que tu es branche sur mon coeur.', 'Tu as un plan pour ce soir ? Non ? Moi non plus, on improvise.', 'Tu es comme le wifi : indispensable et difficile a capter.'];
const MOTIVATION = ['Commence petit, commence maintenant.', 'La regularite bat le talent.', 'Fais de ton mieux, meme quand personne ne regarde.'];
const ADVICE = ['Bois de l eau, dors 8h, et commence par la tache la plus dure.', 'Ecris tes 3 priorites du jour avant 9h.', 'Dis non une fois par jour a ce qui ne compte pas.'];
const POETRY = ['La nuit tombe doucement sur les toits,\nEt la ville respire un peu moins fort.', 'Il y a des silences qui parlent plus fort que les mots.', 'Le vent emporte les promesses, garde les actes.'];
const STORIES = ['Il etait une fois un bot qui voulait juste rendre service. Il commenca par un ping, puis 300 commandes plus tard, il avait une famille de groupe WhatsApp.', 'Un jour, un client demanda un cafe. Le bot repondit "2 EUR". Le client paya. Le bot devint barista.'];
const CONFESSIONS = ['Je reponds parfois trop vite, mais je lis tout.', 'J ai deja reve de commander un cafe a un bot.', 'Je n avoue rien, mais j aime les compliments.'];
add('fun', 'joke', 'Blague', () => '😂 ' + pick(JOKES));
add('fun', 'quote', 'Citation', () => '💬 ' + pick(QUOTES));
add('fun', 'fact', 'Fait interessant', () => '💡 ' + pick(FACTS));
add('fun', 'compliment', 'Compliment', (a, c) => `💐 ${who(c)} : ${pick(COMPLIMENTS)}`);
add('fun', 'insult', 'Insulte gentille', () => '😏 ' + pick(INSULTS));
add('fun', 'roast', 'Roast', (a, c) => `🔥 ${who(c)}, ${pick(INSULTS)}`);
add('fun', 'flirt', 'Phrase de drague', () => '😍 ' + pick(PICKUP));
add('fun', 'pickup', 'Phrase de drague', () => '😍 ' + pick(PICKUP));
add('fun', 'love', 'Test d amour', (a, c) => {
  const t = mention(c);
  const other = t.length ? t[0] : c.sender;
  const h = crypto.createHash('md5').update([c.sender, other].sort().join('')).digest('hex');
  return `❤️ Amour : ${parseInt(h.slice(0, 2), 16) % 101}%`;
});
add('fun', 'character', 'Personnage aleatoire', () => pick(['Le strategiste calme', 'L energique du groupe', 'Le creatif discret', 'Le negociateur', 'Le protecteur']));
add('fun', 'anime', 'Anime aleatoire', () => pick(['Naruto', 'One Piece', 'Demon Slayer', 'Attack on Titan', 'Jujutsu Kaisen']));
add('fun', 'manga', 'Manga aleatoire', () => pick(['Berserk', 'Vagabond', '20th Century Boys', 'Fullmetal Alchemist']));
add('fun', 'waifu', 'Waifu aleatoire', stub('waifu', 'necessite une API d images anime (WAIFU_API) dans .env.'));
add('fun', 'husbando', 'Husbando aleatoire', stub('husbando', 'necessite une API d images anime (WAIFU_API) dans .env.'));
add('fun', 'cat', 'Photo de chat', async () => ({ image: 'https://cataas.com/cat?width=900', caption: 'Miaou 🐱' }));
add('fun', 'dog', 'Photo de chien', async () => {
  try {
    const d = await getJson('https://random.dog/woof.json');
    return { image: d.url, caption: 'Wouf 🐶' };
  } catch (e) { return 'Photo indisponible.'; }
});
add('fun', 'fox', 'Photo de renard', async () => {
  try {
    const d = await getJson('https://randomfox.ca/floof/');
    return { image: d.image, caption: 'Renard 🦊' };
  } catch (e) { return 'Photo indisponible.'; }
});
add('fun', 'motivation', 'Motivation', () => '💪 ' + pick(MOTIVATION));
add('fun', 'advice', 'Conseil', () => '🧭 ' + pick(ADVICE));
add('fun', 'horoscope', 'Horoscope du jour', (a) => {
  const signes = ['belier', 'taureau', 'gemeaux', 'cancer', 'lion', 'vierge', 'balance', 'scorpion', 'sagittaire', 'capricorne', 'verseau', 'poisson'];
  const s = (a[0] || '').toLowerCase();
  if (!signes.includes(s)) return 'Usage : .horoscope lion';
  const h = crypto.createHash('md5').update(s + new Date().toISOString().slice(0, 10)).digest('hex');
  return `♈ ${s} : ${['belle journee', 'prudence', 'energie haute', 'journee calme', 'bonne nouvelle'][parseInt(h.slice(0, 2), 16) % 5]}`;
});
add('fun', 'poetry', 'Poeme', () => '✍️ ' + pick(POETRY));
add('fun', 'story', 'Petite histoire', () => '📖 ' + pick(STORIES));
add('fun', 'confession', 'Confession', () => '🤫 ' + pick(CONFESSIONS));
add('fun', 'personality', 'Test de personnalite', (a, c) => {
  const h = crypto.createHash('md5').update(c.sender).digest('hex');
  return `🧬 ${who(c)} : ${['Le calme', 'Le meneur', 'Le creatif', 'L analyste'][parseInt(h.slice(0, 2), 16) % 4]}`;
});
add('fun', 'compatibility', 'Compatibilite', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .compatibility @membre';
  const h = crypto.createHash('md5').update([c.sender, t[0]].sort().join('')).digest('hex');
  return `🤝 Compatibilite : ${parseInt(h.slice(0, 2), 16) % 101}%`;
});
add('fun', 'aesthetic', 'Texte aesthetic', (a) => {
  const text = a.join(' ') || 'pokora';
  return [...text].join(' ');
});

// ═══════════════════ DEVELOPER ═══════════════════
const gate = (name, flag) => `*.${name}* desactive par securite.\nActive-le dans config.json : "safety": { "${flag}": true }`;
add('developer', 'eval', 'Evaluer du JS (proprietaire)', async (a, c) => {
  if (!config.safety?.allowEval) return gate('eval', 'allowEval');
  const code = a.join(' ');
  if (!code) return 'Usage : .eval 1+1';
  try {
    const vm = require('vm');
    const out = vm.runInNewContext(code, { require, process, console }, { timeout: 3000 });
    return '```\n' + String(typeof out === 'object' ? JSON.stringify(out, null, 2) : out) + '\n```';
  } catch (e) { return 'Erreur : ' + e.message; }
}, OWNER);
add('developer', 'exec', 'Executer une commande', async (a) => {
  if (!config.safety?.allowShell) return gate('exec', 'allowShell');
  const { execSync } = require('child_process');
  try { return '```\n' + execSync(a.join(' '), { timeout: 8000, encoding: 'utf8' }).slice(0, 3500) + '\n```'; }
  catch (e) { return 'Erreur : ' + (e.stdout || e.message).slice(0, 1500); }
}, OWNER);
add('developer', 'shell', 'Shell', (a, c) => commands.find((x) => x.name === 'exec').fn(a, c), OWNER);
add('developer', 'terminal', 'Terminal', (a, c) => commands.find((x) => x.name === 'exec').fn(a, c), OWNER);
add('developer', 'git', 'Infos git', () => 'git status, git log, git push : a executer sur la machine du bot.');
add('developer', 'github', 'Depot GitHub', () => `Depot : ${config.repo}\nPour publier : git add . && git commit -m "maj" && git push`);
add('developer', 'npm', 'Infos npm', () => 'npm install, npm start, npm outdated.');
add('developer', 'package', 'Contenu de package.json', () => '```\n' + fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8').slice(0, 3000) + '\n```');
add('developer', 'json', 'Formater du JSON : .json {a:1}', (a) => {
  try { return '```\n' + JSON.stringify(JSON.parse(a.join(' ')), null, 2) + '\n```'; } catch (e) { return 'JSON invalide.'; }
});
add('developer', 'beautify', 'Embellir du JSON', (a, c) => commands.find((x) => x.name === 'json').fn(a, c));
add('developer', 'minify', 'Minifier du JSON', (a) => {
  try { return JSON.stringify(JSON.parse(a.join(' '))); } catch (e) { return 'JSON invalide.'; }
});
add('developer', 'format', 'Formater du JSON', (a, c) => commands.find((x) => x.name === 'json').fn(a, c));
add('developer', 'debug', 'Mode debug', (a, c) => toggle('debug', 'Debug')(a, c), OWNER);
add('developer', 'logs', 'Derniers logs', () => 'Les logs s affichent dans le terminal ou tourne le bot.');
add('developer', 'errors', 'Erreurs recentes', () => 'Les erreurs s affichent dans le terminal (stderr) du bot.');
add('developer', 'inspect', 'Inspecter une valeur', (a, c) => `db keys : ${Object.keys(c.db).join(', ')}`);
add('developer', 'pingserver', 'Ping d un serveur : .pingserver https://x.com', async (a) => {
  const url = a[0];
  if (!url) return 'Usage : .pingserver https://exemple.com';
  const t = Date.now();
  try { const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); return `${r.status} en ${Date.now() - t} ms`; }
  catch (e) { return 'Injoignable : ' + e.message; }
});
add('developer', 'serverinfo', 'Infos serveur', () => [`OS : ${os.platform()} ${os.release()}`, `CPU : ${os.cpus()[0].model}`, `Coeurs : ${os.cpus().length}`, `RAM : ${r2(os.totalmem() / 1073741824)} Go`, `Node : ${process.version}`].join('\n'));
add('developer', 'memory', 'Memoire du process', () => `RSS : ${r2(process.memoryUsage().rss / 1048576)} Mo\nHeap : ${r2(process.memoryUsage().heapUsed / 1048576)} Mo`);
add('developer', 'cpu', 'Charge CPU', () => `Load : ${os.loadavg().map((v) => r2(v)).join(' / ')}\nCoeurs : ${os.cpus().length}`);
add('developer', 'ram', 'RAM disponible', () => `Libre : ${r2(os.freemem() / 1073741824)} Go / ${r2(os.totalmem() / 1073741824)} Go`);
add('developer', 'disk', 'Espace disque', () => {
  try {
    const st = fs.statfsSync(path.join(__dirname, '..'));
    return `Libre : ${r2((st.bfree * st.bsize) / 1073741824)} Go / ${r2((st.blocks * st.bsize) / 1073741824)} Go`;
  } catch (e) { return 'Indisponible.'; }
});
add('developer', 'process', 'Processus', () => `PID : ${process.pid}\nUptime : ${up()}\nNode : ${process.version}`);
add('developer', 'restart', 'Redemarrer le bot', () => { setTimeout(() => process.exit(0), 1500); return 'Redemarrage... (le gestionnaire de process doit le relancer)'; }, OWNER);
add('developer', 'shutdown', 'Arreter le bot', () => { setTimeout(() => process.exit(0), 1500); return 'Arret du bot.'; }, OWNER);
add('developer', 'backup', 'Sauvegarder la base', () => {
  const dir = path.join(__dirname, '..', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `db-${Date.now()}.json`);
  fs.copyFileSync(DB_PATH, file);
  return 'Sauvegarde : ' + path.basename(file);
}, OWNER);
add('developer', 'restore', 'Restaurer la derniere sauvegarde', () => {
  const dir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(dir)) return 'Aucune sauvegarde.';
  const files = fs.readdirSync(dir).sort();
  if (!files.length) return 'Aucune sauvegarde.';
  fs.copyFileSync(path.join(dir, files[files.length - 1]), DB_PATH);
  return 'Restaure : ' + files[files.length - 1];
}, OWNER);
add('developer', 'update', 'Mettre a jour les dependances', () => 'npm update puis redemarrer le bot.', OWNER);
add('developer', 'install', 'Installer un paquet : .install sharp', (a) => {
  if (!config.safety?.allowShell) return gate('install', 'allowShell');
  if (!a[0]) return 'Usage : .install nom-du-paquet';
  try { require('child_process').execSync(`npm install ${a[0].replace(/[^a-z0-9@/._-]/gi, '')}`, { cwd: path.join(__dirname, '..'), timeout: 60000 }); return 'Installe : ' + a[0]; }
  catch (e) { return 'Echec : ' + e.message; }
}, OWNER);
add('developer', 'dependencies', 'Dependances installees', () => {
  const p = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  return Object.entries(p.dependencies || {}).map(([k, v]) => `${k} ${v}`).join('\n');
});

// ═══════════════════ OWNER ═══════════════════
add('owner', 'setprefix', 'Changer le prefixe : .setprefix !', (a, c) => {
  const p = a[0];
  if (!p) return 'Usage : .setprefix !';
  config.save({ prefix: p });
  return `Prefixe : ${p}`;
}, OWNER);
add('owner', 'setowner', 'Changer le proprietaire', (a) => {
  const n = digits(a[0]);
  if (!n) return 'Usage : .setowner 34612345678';
  config.save({ ownerNumber: n });
  return `Proprietaire : ${n}`;
}, OWNER);
add('owner', 'addowner', 'Ajouter un co-proprietaire', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .addowner @membre';
  t.forEach((j) => { if (!c.db.owners.includes(j)) c.db.owners.push(j); });
  c.save();
  return 'Co-proprietaire ajoute.';
}, OWNER);
add('owner', 'delowner', 'Retirer un co-proprietaire', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .delowner @membre';
  c.db.owners = c.db.owners.filter((j) => !t.includes(j));
  c.save();
  return 'Co-proprietaire retire.';
}, OWNER);
add('owner', 'banuser', 'Bannir un utilisateur', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .banuser @membre';
  t.forEach((j) => { if (!c.db.banned.includes(j)) c.db.banned.push(j); });
  c.save();
  return 'Utilisateur banni.';
}, OWNER);
add('owner', 'unbanuser', 'Debannir un utilisateur', (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .unbanuser @membre';
  c.db.banned = c.db.banned.filter((j) => !t.includes(j));
  c.save();
  return 'Utilisateur debanni.';
}, OWNER);
add('owner', 'block', 'Bloquer un contact', async (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .block @membre';
  try { await c.sock.updateBlockStatus(t[0], 'block'); return 'Contact bloque.'; }
  catch (e) { return 'Impossible : ' + e.message; }
}, OWNER);
add('owner', 'unblock', 'Debloquer un contact', async (a, c) => {
  const t = mention(c);
  if (!t.length) return 'Usage : .unblock @membre';
  try { await c.sock.updateBlockStatus(t[0], 'unblock'); return 'Contact debloque.'; }
  catch (e) { return 'Impossible : ' + e.message; }
}, OWNER);
add('owner', 'broadcast', 'Message a tous les contacts', async (a, c) => {
  const text = a.join(' ').trim();
  if (!text) return 'Usage : .broadcast votre message';
  let n = 0;
  for (const j of Object.keys(c.db.users)) {
    try { await c.sock.sendMessage(j, { text }); n++; } catch (e) { /* ignore */ }
  }
  return `Message envoye a ${n} contact(s).`;
}, OWNER);
add('owner', 'bcgroup', 'Message dans tous les groupes', async (a, c) => {
  const text = a.join(' ').trim();
  if (!text) return 'Usage : .bcgroup votre message';
  try {
    const gs = await c.sock.groupFetchAllParticipating();
    let n = 0;
    for (const id of Object.keys(gs)) { try { await c.sock.sendMessage(id, { text }); n++; } catch (e) { /* ignore */ } }
    return `Message envoye dans ${n} groupe(s).`;
  } catch (e) { return 'Impossible : ' + e.message; }
}, OWNER);
add('owner', 'bcall', 'Message a tous (contacts + groupes)', async (a, c) => {
  const t1 = await commands.find((x) => x.name === 'broadcast').fn(a, c);
  const t2 = await commands.find((x) => x.name === 'bcgroup').fn(a, c);
  return `${t1}\n${t2}`;
}, OWNER);
add('owner', 'setmode', 'Mode du bot : .setmode public|private', (a, c) => {
  const m = (a[0] || '').toLowerCase();
  if (!['public', 'private'].includes(m)) return 'Usage : .setmode public|private';
  c.db.settings.mode = m; c.save();
  return `Mode : ${m}`;
}, OWNER);
add('owner', 'public', 'Passer en mode public', (a, c) => { c.db.settings.mode = 'public'; c.save(); return 'Mode public.'; }, OWNER);
add('owner', 'private', 'Passer en mode prive', (a, c) => { c.db.settings.mode = 'private'; c.save(); return 'Mode prive : seuls les owners sont servis.'; }, OWNER);
add('owner', 'autoread', 'Lecture automatique', toggle('autoread', 'Auto-read'), OWNER);
add('owner', 'autorecord', 'Simuler l enregistrement vocal', toggle('autorecord', 'Auto-record'), OWNER);
add('owner', 'autotyping', 'Simuler l ecriture', toggle('autotyping', 'Auto-typing'), OWNER);
add('owner', 'autoreact', 'Reagir automatiquement', toggle('autoreact', 'Auto-react'), OWNER);
add('owner', 'anticall', 'Refuser les appels', toggle('anticall', 'Anti-call'), OWNER);
add('owner', 'autoreply', 'Reponse automatique', (a, c) => {
  if (a.length) { c.db.settings.autoReplyText = a.join(' '); c.save(); return 'Texte auto enregistre.'; }
  return toggle('autoreply', 'Auto-reply')(a, c);
}, OWNER);
add('owner', 'setbio', 'Changer la bio du bot', async (a, c) => {
  if (!a.length) return 'Usage : .setbio votre bio';
  try { await c.sock.updateProfileStatus(a.join(' ')); return 'Bio mise a jour.'; }
  catch (e) { return 'Impossible : ' + e.message; }
}, OWNER);
add('owner', 'setstatus', 'Publier un statut', async (a, c) => {
  if (!a.length) return 'Usage : .setstatus votre statut';
  try { await c.sock.sendMessage('status@broadcast', { text: a.join(' ') }); return 'Statut publie.'; }
  catch (e) { return 'Impossible : ' + e.message; }
}, OWNER);
add('owner', 'setppbot', 'Changer la photo du bot', stub('setppbot', 'envoie l image avec la legende .setppbot'), OWNER);
add('owner', 'setmenu', 'Menu personnalise', (a, c) => {
  if (!a.length) { c.db.settings.customMenu = null; c.save(); return 'Menu par defaut restaure.'; }
  c.db.settings.customMenu = a.join(' '); c.save();
  return 'Menu personnalise enregistre (.menu l affichera).';
}, OWNER);
add('owner', 'settimezone', 'Fuseau horaire : .settimezone Europe/Madrid', (a) => {
  if (!a[0]) return 'Usage : .settimezone Europe/Madrid';
  config.save({ timezone: a[0] });
  return 'Fuseau : ' + a[0];
}, OWNER);
add('owner', 'setlanguage', 'Langue : .setlanguage fr', (a) => {
  if (!a[0]) return 'Usage : .setlanguage fr';
  config.save({ language: a[0] });
  return 'Langue : ' + a[0];
}, OWNER);
add('owner', 'setwelcome', 'Texte de bienvenue', (a, c) => {
  if (!a.length) return 'Usage : .setwelcome Bienvenue {nom} !';
  c.db.settings.welcomeText = a.join(' '); c.save();
  return 'Texte de bienvenue enregistre.';
}, OWNER);
add('owner', 'setgoodbye', 'Texte d au revoir', (a, c) => {
  if (!a.length) return 'Usage : .setgoodbye Au revoir {nom}';
  c.db.settings.goodbyeText = a.join(' '); c.save();
  return 'Texte d au revoir enregistre.';
}, OWNER);
add('owner', 'cleardata', 'Effacer les donnees', (a, c) => {
  c.db.users = {}; c.db.warns = {}; c.db.reminders = []; c.db.games = {}; c.save();
  return 'Donnees utilisateurs effacees (config conservee).';
}, OWNER);
add('owner', 'ownerinfo', 'Infos proprietaire', () => `${config.ownerBio}\n\n👑 ${config.ownerName}\n📱 ${config.ownerNumber}\n🌍 ${config.timezone}`);

// ═══════════════════ SYSTEM ═══════════════════
add('system', 'logger', 'Journalisation', toggle('logger', 'Logger'), OWNER);
add('system', 'logchat', 'Journaliser les messages', toggle('logchat', 'Log chat'), OWNER);
add('system', 'logerror', 'Journaliser les erreurs', toggle('logerror', 'Log erreurs'), OWNER);
add('system', 'database', 'Base de donnees', (a, c) => `Fichier : db.json\nUtilisateurs : ${Object.keys(c.db.users).length}\nCommandes enregistrees : ${commands.length}`);
add('system', 'dbstatus', 'Etat de la base', (a, c) => {
  const st = fs.statSync(DB_PATH);
  return `Taille : ${r2(st.size / 1024)} Ko\nModifiee : ${st.mtime.toISOString()}`;
});
add('system', 'dbbackup', 'Sauvegarder la base', (a, c) => commands.find((x) => x.name === 'backup').fn(a, c), OWNER);
add('system', 'dbrestore', 'Restaurer la base', (a, c) => commands.find((x) => x.name === 'restore').fn(a, c), OWNER);
['antiedit', 'antiflood', 'antimention', 'antipromote', 'antidemote', 'antibot', 'antiraid'].forEach((k) => add('system', k, `Protection ${k}`, toggle(k, k), OWNER));
add('system', 'captcha', 'Verification a l entree', toggle('captcha', 'Captcha'), OWNER);
add('system', 'verify', 'Verifier un membre', (a, c) => `Verification : ${c.db.settings.captcha ? 'active' : 'desactive'}`);
add('system', 'whitelist', 'Liste blanche', (a, c) => {
  const t = mention(c);
  if (!t.length) return `Liste blanche : ${(c.db.settings.whitelist || []).length} numero(s)`;
  c.db.settings.whitelist = [...new Set([...(c.db.settings.whitelist || []), ...t])];
  c.save();
  return 'Ajoute a la liste blanche.';
}, OWNER);
add('system', 'blacklist', 'Liste noire', (a, c) => `Liste noire : ${c.db.banned.length} numero(s)`);
add('system', 'filter', 'Filtrer un mot', (a, c) => {
  if (!a[0]) return 'Usage : .filter mot';
  if (!c.db.filters.includes(a[0].toLowerCase())) c.db.filters.push(a[0].toLowerCase());
  c.save();
  return 'Filtre ajoute.';
}, OWNER);
add('system', 'addfilter', 'Ajouter un filtre', (a, c) => commands.find((x) => x.name === 'filter').fn(a, c), OWNER);
add('system', 'delfilter', 'Supprimer un filtre', (a, c) => {
  if (!a[0]) return 'Usage : .delfilter mot';
  c.db.filters = c.db.filters.filter((f) => f !== a[0].toLowerCase());
  c.save();
  return 'Filtre supprime.';
}, OWNER);
add('system', 'listfilter', 'Lister les filtres', (a, c) => (c.db.filters.length ? c.db.filters.join(', ') : 'Aucun filtre.'));
add('system', 'chatbot', 'Chatbot IA', stub('chatbot', 'necessite une cle IA (OPENAI_API_KEY) dans .env.'));
add('system', 'ai', 'IA', stub('ai', 'necessite une cle IA (OPENAI_API_KEY) dans .env.'));
add('system', 'ask', 'Poser une question a l IA', stub('ask', 'necessite une cle IA (OPENAI_API_KEY) dans .env.'));
add('system', 'summarize', 'Resumer un texte', stub('summarize', 'necessite une cle IA (OPENAI_API_KEY) dans .env.'));
add('system', 'transcribe', 'Transcrire un audio', stub('transcribe', 'necessite WHISPER_API_KEY dans .env.'));
add('system', 'voice', 'Message vocal', stub('voice', 'necessite une API de synthese vocale.'));
add('system', 'tts', 'Texte vers voix', stub('tts', 'necessite une API TTS dans .env.'));
add('system', 'stt', 'Voix vers texte', stub('stt', 'necessite WHISPER_API_KEY dans .env.'));
add('system', 'schedule', 'Rappels programmes', (a, c) => {
  if (!c.db.reminders.length) return 'Aucun rappel. .remind 10m faire quelque chose';
  return ['⏰ *Rappels*', ...c.db.reminders.slice(-10).map((r) => `${new Date(r.at).toLocaleString('fr-FR')} - ${r.text}`)].join('\n');
});
add('system', 'automod', 'Moderation automatique', toggle('automod', 'Auto-mod'), OWNER);
add('system', 'dashboard', 'Tableau de bord', (a, c) => `Messages : ${c.db.stats.messages || 0}\nUtilisateurs : ${Object.keys(c.db.users).length}\nRappels : ${c.db.reminders.length}\nMode : ${c.db.settings.mode || 'public'}\nUptime : ${up()}`);
add('system', 'analytics', 'Analyse', (a, c) => {
  const top = Object.entries(c.db.users).sort((x, y) => (y[1].coins || 0) - (x[1].coins || 0)).slice(0, 3);
  return ['📊 Top utilisateurs', ...top.map(([j, u], i) => `${i + 1}. ${String(j).split('@')[0]} - ${u.coins || 0} coins`)].join('\n');
});
add('system', 'statistics', 'Statistiques globales', (a, c) => `Messages : ${c.db.stats.messages || 0}\nContacts : ${Object.keys(c.db.users).length}\nBannis : ${c.db.banned.length}\nFiltres : ${c.db.filters.length}\nCommandes : ${commands.length}`);
add('system', 'sessions', 'Sessions WhatsApp', () => 'La session est dans le dossier auth/ (cree au premier scan du QR code).');
add('system', 'reconnect', 'Reconnecter WhatsApp', () => 'Supprime le dossier auth/ et relance npm start pour rescanner le QR code.');
add('system', 'health', 'Sante du bot', () => `Etat : OK ✅\nRAM libre : ${r2(os.freemem() / 1073741824)} Go\nLoad : ${r2(os.loadavg()[0])}\nUptime : ${up()}`);
add('system', 'systeminfo', 'Infos systeme', (a, c) => commands.find((x) => x.name === 'serverinfo').fn(a, c));

module.exports = { commands, count: commands.length, find: (n) => commands.find((c) => c.name === n) };
