"""Point d'entrée du bot Pokora.

Lancement local  : python bot.py
Serveur (Docker) : docker compose up -d --build
"""
from __future__ import annotations

import asyncio
import logging
import os

import discord
from discord.ext import commands
from dotenv import load_dotenv

import config
import db

load_dotenv()

TOKEN = os.getenv("DISCORD_TOKEN", "").strip()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("pokora")

intents = discord.Intents.default()
intents.message_content = True
intents.members = True


class PokoraBot(commands.Bot):
    def __init__(self) -> None:
        super().__init__(command_prefix=config.PREFIX, intents=intents, help_command=None)

    async def setup_hook(self) -> None:
        await db.init()

        for cog in config.COGS:
            try:
                await self.load_extension(cog)
                log.info("Module chargé : %s", cog)
            except Exception:
                log.exception("Impossible de charger %s", cog)

        if config.GUILD_ID:
            guild = discord.Object(id=int(config.GUILD_ID))
            self.tree.copy_global_to(guild=guild)
            await self.tree.sync(guild=guild)
            log.info("Commandes synchronisées sur le serveur %s", config.GUILD_ID)
        else:
            await self.tree.sync()
            log.info("Commandes synchronisées globalement")

    async def on_ready(self) -> None:
        log.info("%s connecté en tant que %s (id %s)", config.BOT_NAME, self.user, self.user and self.user.id)
        await self.change_presence(
            activity=discord.Activity(
                type=discord.ActivityType.watching,
                name=f"{len(self.guilds)} serveur(s) · {config.PREFIX}help",
            )
        )


bot = PokoraBot()


@bot.event
async def on_command_error(ctx: commands.Context, error: Exception) -> None:
    if isinstance(error, commands.CommandNotFound):
        return
    if isinstance(error, commands.MissingRequiredArgument):
        await ctx.reply(f"Il manque un argument. Essaie `{config.PREFIX}help`.", mention_author=False)
        return
    if isinstance(error, commands.MissingPermissions):
        await ctx.reply("Tu n'as pas la permission pour cette commande.", mention_author=False)
        return
    if isinstance(error, commands.BotMissingPermissions):
        await ctx.reply("Il me manque une permission pour faire ça.", mention_author=False)
        return
    log.exception("Erreur de commande", exc_info=error)
    await ctx.reply("Une erreur est survenue, c'est noté dans mes logs.", mention_author=False)


@bot.event
async def on_app_command_error(interaction: discord.Interaction, error: Exception) -> None:
    log.exception("Erreur de slash command", exc_info=error)
    msg = "Une erreur est survenue."
    try:
        if interaction.response.is_done():
            await interaction.followup.send(msg, ephemeral=True)
        else:
            await interaction.response.send_message(msg, ephemeral=True)
    except Exception:
        log.exception("Impossible de répondre à l'interaction")


def main() -> None:
    if not TOKEN:
        raise SystemExit("DISCORD_TOKEN manquant : copie .env.example en .env et remplis le jeton.")
    bot.run(TOKEN, log_handler=None)


if __name__ == "__main__":
    main()
