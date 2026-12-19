"""Configuration centrale, lue depuis l'environnement."""
import os

BOT_NAME = os.getenv("BOT_NAME", "Pokora")
PREFIX = os.getenv("COMMAND_PREFIX", "!")
GUILD_ID = os.getenv("GUILD_ID", "").strip()
DB_PATH = os.getenv("DB_PATH", "pokora.db")

# Anti-spam
SPAM_WINDOW = int(os.getenv("SPAM_WINDOW", "10"))          # secondes
SPAM_MAX_MESSAGES = int(os.getenv("SPAM_MAX_MESSAGES", "5"))
SPAM_TIMEOUT_MINUTES = int(os.getenv("SPAM_TIMEOUT_MINUTES", "2"))

# Modules chargés au démarrage
COGS = ["cogs_all"]
