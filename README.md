# POKORA BOT

Bot WhatsApp complet : 295 commandes reparties en 10 categories, exactement celles du menu
demande (GENERAL, ADMIN, DOWNLOAD, STICKERS, GAMES, UTILITIES, FUN, DEVELOPER, OWNER, SYSTEM).

Proprietaire : POKORA NUNCA - 34678227828
Prefixe : .

## Installation
1. Node.js 18 ou plus (https://nodejs.org)
2. Dans ce dossier : npm install
3. Lancer : npm start   (ou start.sh / start.bat)
4. Scanner le QR code affiche : WhatsApp > Appareils connectes > Connecter un appareil

## Fichiers
- index.js             : connexion WhatsApp + branchement des evenements + rappels
- events/connection.js : QR code, connexion, reconnexion
- events/messages.js   : messages entrants, mentions, reponses
- lib/commands.js      : aiguillage, droits, bannissement, mode prive, filtres
- lib/registry.js      : les 295 commandes (toute la logique)
- lib/menu.js          : le menu affiche par .menu
- lib/db.js            : lecture/ecriture de db.json
- config.json          : nom, prefixe, proprietaire, bio, timezone, securite
- db.json              : utilisateurs, coins, warns, bannis, filtres, rappels, reglages

## Ce qui marche directement (sans cle API)
- GENERAL : menu, ping, alive, uptime, owner (ta bio), botinfo, profile, commands, allmenu...
- ADMIN (groupes) : kick, add, promote, demote, mute, unmute, open, close, lock, unlock,
  setname, setdesc, resetlink, tagall, hidetag, everyone, revoke, delete, poll, groupinfo, adminlist
- GAMES : tictactoe, quiz, riddle, answer, math, guess, dice, coinflip, slot, gamble, duel,
  fight, marry, ship, truth, dare, hangman, wordchain, rockpaper, daily, weekly, score, rank, leaderboard
- UTILITIES : calc, weather (Open-Meteo), time, date, currency (Frankfurter), qr, shorten, encode,
  decode, base64, password, random, uuid, remind, timer, stopwatch, calendar, wikipedia,
  dictionary, search, google, news, country, ipinfo, textmaker
- FUN : joke, quote, fact, compliment, roast, flirt, love, cat, dog, fox, horoscope, poetry...
- SYSTEM : database, dbstatus, dbbackup, dbrestore, filters, schedule, dashboard, analytics,
  statistics, health, systeminfo, protections (toggles)
- OWNER : setprefix, setowner, addowner, delowner, banuser, block, broadcast, bcgroup, bcall,
  setmode, public, private, autoread, autotyping, setbio, setstatus, setmenu, settimezone...

## Ce qui demande une cle ou un outil
- DOWNLOAD (play, song, video, youtube, tiktok, instagram...) : yt-dlp + une API (RAPIDAPI_KEY)
- STICKERS (tous) : sharp (npm i sharp) pour convertir les images
- IA : chatbot, ai, ask, summarize (OPENAI_API_KEY), transcribe, stt (WHISPER_API_KEY)
- translate (DEEPL_KEY), screenshot (SCREENSHOT_KEY), gif (GIPHY_API_KEY), lyrics (GENIUS_TOKEN)
Ces commandes repondent quoi installer, sans planter le bot.

## Securite
.eval, .exec, .shell, .terminal et .install sont desactives par defaut.
Pour les activer (deconseille en production), dans config.json :
  "safety": { "allowEval": true, "allowShell": true }
Toutes les commandes DEVELOPER, OWNER et la plupart de SYSTEM sont reservees au proprietaire.

## Proprietaire
config.json > ownerNumber (34678227828). Les co-proprietaires s'ajoutent avec .addowner @membre.
Mode prive : .private (seuls les owners sont servis), .public pour revenir.

## Donnees
Tout est dans db.json (utilisateurs, coins, warns, bannis, filtres, rappels).
Sauvegarder ce fichier = sauvegarder le bot. .backup et .restore gerent un dossier backups/.

## Ajouter une commande
Dans lib/registry.js :
  add('general', 'meteo', 'Meteo du jour', () => 'Il fait beau.');
Le total affiche dans .menu et .commands se met a jour tout seul.
