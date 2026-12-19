# Pokora bot — version GitHub (un seul fichier de code)

Bot Discord complet, en 10 fichiers tous à la racine : rien à glisser-déposer en dossier, donc l'envoi sur GitHub fonctionne depuis un téléphone.

## Les 10 fichiers, dans l'ordre

1. `README.md` — cette notice
2. `.env.example` — à copier en `.env`, c'est là que va le jeton
3. `requirements.txt` — dépendances
4. `config.py` — réglages (nom, préfixe, anti-spam)
5. `db.py` — base SQLite (avertissements, rappels, réglages)
6. `cogs_all.py` — les 5 modules du bot réunis : général, modération, rappels, jeux, accueil
7. `bot.py` — point d'entrée, chargement, gestion des erreurs
8. `.gitignore` — protège `.env` et la base
9. `Dockerfile` — image de production
10. `docker-compose.yml` — lancement en une commande

`bot.service` est un bonus : utile seulement sur un VPS sans Docker.

## Envoyer sur GitHub depuis le téléphone

1. Sur github.com, touche *+* en haut à droite, puis *New repository*.
2. Nom : `pokora-bot`. Choisis *Public*. Ne coche rien d'autre, puis *Create repository*.
3. Sur la page du dépôt vide, touche le lien *uploading an existing file*.
4. Touche *choose your files*, va dans le dossier décompressé, sélectionne les 10 fichiers d'un coup, puis *Open*.
5. Descends et touche *Commit changes*.

Attention : GitHub ne décompresse pas les zip. Si tu envoies `pokora-bot.zip` tel quel, il sera stocké comme un simple fichier et ton code ne sera pas lisible ni utilisable. Il faut envoyer les fichiers un par un, décompressés.

Ne coche pas *GitHub Pages* pour ce dépôt : Pages sert à publier un site, pas à faire tourner un bot. Le bot a besoin d'un serveur qui exécute Python.

## Lancer le bot

En local, sur un ordinateur ou un serveur :

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env      # colle DISCORD_TOKEN et GUILD_ID
python bot.py
```

Dans le portail Discord (discord.com/developers) : active **MESSAGE CONTENT INTENT** et **SERVER MEMBERS INTENT**, et invite le bot avec les permissions *Send Messages*, *Read Message History*, *Manage Messages*, *Moderate Members*, *Kick Members*, *Ban Members*.

## Ce que fait le bot

1. Général : `/ping` `/help` `/uptime` `/serverinfo` `/userinfo` `/avatar`
2. Modération : `/purge` `/warn` `/warnings` `/clearwarnings` `/kick` `/ban` `/timeout`
3. Rappels : `/remind 10m texte` et `/reminders`, conservés après redémarrage
4. Jeux : `/poll` `/say` `/roll` `/8ball`
5. Accueil : `/welcome channel` `/welcome message` `/automod`
6. Protections automatiques : invitations supprimées, muet en cas de flood ou de message répété, jamais appliqué aux modérateurs.

## Héberger pour qu'il tourne 24 h/24

Avec Docker sur un VPS (4-5 €/mois) :

```bash
git clone https://github.com/TON-COMPTE/pokora-bot.git && cd pokora-bot
cp .env.example .env && nano .env
mkdir -p data
sudo docker compose up -d --build
sudo docker compose logs -f
```

Railway, Render ou Fly.io fonctionnent aussi : ils lisent le `Dockerfile`. Le plan gratuit met le service en veille, donc le bot se déconnecte ; prends une petite instance payante pour un bot permanent.

## Modifier le code

Tout est dans `cogs_all.py`, une classe par module. Pour ajouter une commande, copie un bloc `@commands.hybrid_command` dans la classe correspondante. Ne mets jamais de `time.sleep` ni d'appel réseau bloquant : tout doit être en `await`, sinon le bot gèle.

## Sauvegarde

`pokora.db` contient les avertissements, les rappels et les réglages. Copie ce fichier pour sauvegarder.
