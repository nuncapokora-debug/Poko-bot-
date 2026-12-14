# Pokora bot - bot WhatsApp

Bot Node.js base sur Baileys : commandes simples, notes et statistiques stockees en JSON.

## Ce qu'il faut pour le faire tourner
1. Node.js 18 ou plus recent (https://nodejs.org)
2. Un compte WhatsApp avec un telephone pour scanner le QR code
3. Un terminal (ou l'invite de commandes sous Windows)

## Fichiers du projet
- package.json : dependances et script de demarrage
- index.js : connexion WhatsApp, QR code, gestion des commandes
- discord.js : meme bot cote Discord (memes commandes, memes donnees dans db.json)
- config.js : charge config.json et permet de surcharger par variables d'environnement
- config.json : nom du bot, prefixe des commandes, numero du proprietaire
- db.json : donnees (contacts, notes, compteur de messages)
- .env.example : exemple de variables d'environnement (facultatif)
- .gitignore : fichiers a ne pas versionner (auth/, node_modules/, .env)
- start.sh / start.bat : lancement en un clic (Linux-macOS / Windows)

## Installation
1. Installer Node.js 18+
2. Dans le dossier du projet :
   npm install
3. Lancer :
   npm start   (ou start.sh / start.bat)
4. Scanner le QR code affiche dans le terminal :
   WhatsApp > Appareils connectes > Connecter un appareil

## Commandes du bot
- !ping : verifie que le bot repond
- !menu (ou !help) : liste les commandes
- !stats : nombre de messages et de contacts
- !save <texte> : enregistre une note
- !notes : affiche les 10 dernieres notes

## Version Discord (en plus de WhatsApp)
1. https://discord.com/developers/applications > New Application, donne-lui un nom
2. Onglet Bot > Reset Token, copie le token dans .env : DISCORD_TOKEN=...
3. Toujours dans Bot, active "MESSAGE CONTENT INTENT"
4. Onglet OAuth2 > URL Generator : scope "bot", permissions "Send Messages" et "Read Message History",
   ouvre l'URL generee et invite le bot sur ton serveur
5. Lance : npm run discord
6. Pour garder !stats et !notes prives : mode developpeur Discord (Parametres > Avance),
   clic droit sur ton pseudo > Copier l'identifiant, puis mets-le dans config.json > discord.ownerId

Le token Discord ne se met jamais dans le chat ni sur GitHub : uniquement dans .env (deja ignore par git).

## Personnalisation
Modifier config.json :
- botName : nom affiche dans le menu (actuellement "nuncapokora-debug")
- prefix : caractere de depart des commandes (par defaut !)
- ownerNumber : numero du proprietaire au format international, sans + ni espaces (actuellement 34678227828)
- ownerOnly : commandes reservees au proprietaire (actuellement stats et notes)
- discord.token : laisser vide, le token se met dans .env
- discord.ownerId : identifiant Discord du proprietaire

Le dossier auth/ est cree au premier lancement : il contient la session WhatsApp.
Ne le partagez pas et ne le versionnez pas.

## Problemes courants
- Le QR code ne s'affiche pas : verifier que Node.js est bien installe (node -v)
- Le bot se deconnecte : relancer npm start, la session dans auth/ est reutilisee
- Rien ne repond : les commandes doivent commencer par le prefixe (! par defaut)
