# Mettre le bot sur GitHub

## Option 1 : en ligne de commande (le plus simple)
1. Creer un depot vide sur https://github.com/new
   - Nom : pokora-bot
   - Visibilite : Private (recommande, le dossier auth/ contient ta session WhatsApp)
   - Ne rien cocher (pas de README, pas de .gitignore)
2. Dans le dossier du bot :
   git init
   git add .
   git commit -m "Bot WhatsApp Pokora"
   git branch -M main
   git remote add origin https://github.com/TON-PSEUDO/pokora-bot.git
   git push -u origin main
3. Verifier sur GitHub que les 10 fichiers sont bien la.

## Option 2 : sans terminal
1. https://github.com/new -> creer le depot
2. Sur la page du depot : "Add file" > "Upload files"
3. Glisser les fichiers du dossier (pas le dossier lui-meme)
4. "Commit changes"

## A ne jamais envoyer sur GitHub
- auth/ : contient la session WhatsApp (deja dans .gitignore)
- .env : variables d'environnement (deja dans .gitignore)
- node_modules/ (deja dans .gitignore)

Le .gitignore fourni les exclut automatiquement. Si tu ajoutes le dossier auth/ un jour,
supprime-le du depot : git rm -r --cached auth

## Faire tourner le bot 24h/24
GitHub heberge le code, pas le bot. Pour qu'il reste en ligne, il faut une machine qui execute
npm start en permanence : un petit serveur (VPS), une machine chez toi, ou un hebergeur Node
(Railway, Render, Fly.io...). Sur ces hebergeurs :
- commande de build : npm install
- commande de demarrage : npm start
- le QR code s'affiche dans les logs au premier lancement, il faut le scanner une fois

## Mettre a jour le depot apres une modification
   git add .
   git commit -m "description du changement"
   git push
