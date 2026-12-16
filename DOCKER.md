# Lancer POKORA BOT avec Docker

## 1. Construire l image
  docker build -t pokora-bot .

## 2. Demarrer le bot
Avec docker compose (recommande, garde les donnees) :
  docker compose up -d
  docker compose logs -f        <- le QR code s affiche ici

Sans compose :
  docker run -d --name pokora-bot \
    -v "$PWD/auth:/app/auth" \
    -v "$PWD/db.json:/app/db.json" \
    -v "$PWD/config.json:/app/config.json" \
    --restart unless-stopped \
    pokora-bot

## 3. Scanner le QR code
  docker logs -f pokora-bot
WhatsApp > Appareils connectes > Connecter un appareil.

## 4. Commandes utiles
  docker compose restart        redemarrer
  docker compose down           arreter
  docker compose logs -f        suivre les logs
  docker compose up -d --build  reconstruire apres modification du code

## Donnees et sauvegardes
- auth/     : session WhatsApp (a sauvegarder, sinon rescanner)
- db.json   : utilisateurs, coins, warns, bannis, rappels
- config.json : nom, prefixe, proprietaire

Le bot expose aussi .backup / .restore (dossier backups/).

## Notes
- Aucun port n est ouvert : le bot se connecte a WhatsApp en sortie, rien a publier.
- Image de base : node:20-slim (Baileys et qrcode sont en JS pur, pas de compilation).
- Les commandes qui demandent sharp ou yt-dlp necessitent une image plus complete :
  ajouter dans le Dockerfile :  RUN apt-get update && apt-get install -y ffmpeg python3 && npm i sharp
- .env n est pas copie dans l image (voir .dockerignore) : passe les cles par docker compose ou --env-file.
