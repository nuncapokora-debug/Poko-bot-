"""Tous les modules du bot Pokora dans un seul fichier.

Cette version « un seul fichier » existe pour pouvoir envoyer le bot sur GitHub
depuis un téléphone : aucun sous-dossier, donc rien à glisser-déposer.
Chaque classe reste indépendante, tu peux modifier l'une sans toucher aux autres.
"""
from __future__ import annotations

import random
import re
import time
from collections import defaultdict, deque
from datetime import timedelta

import discord
from discord import app_commands
from discord.ext import commands, tasks

import config
import db

INVITE = re.compile(r"(discord\.gg/|discordapp\.com/invite/|discord\.com/invite/)", re.IGNORECASE)
DUREE = re.compile(r"^(\d+)\s*(s|m|h|j|d)$", re.IGNORECASE)
UNITES = {"s": 1, "m": 60, "h": 3600, "j": 86400, "d": 86400}
CHIFFRES = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"]
DEFAUT = "Bienvenue {user} sur **{server}** ! Tu es le membre n\u00b0{count}."

REPONSES_8BALL = [
    "Oui, clairement.",
    "Non, pas maintenant.",
    "C'est en bonne voie.",
    "Je ne parierais pas dessus.",
    "Demande-moi \u00e7a demain.",
    "Sans aucun doute.",
    "Aucune chance.",
    "\u00c7a d\u00e9pend de toi, surtout.",
]


def parse_duree(texte: str) -> int | None:
    """Convertit '10m', '2h', '1j' en secondes. None si invalide."""
    m = DUREE.match(texte.strip())
    if not m:
        return None
    valeur, unite = int(m.group(1)), m.group(2).lower()
    return valeur * UNITES[unite]


class Core(commands.Cog):
    """Commandes générales."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self.started = time.time()

    @commands.hybrid_command(name="ping", description="Vérifie que le bot répond")
    async def ping(self, ctx: commands.Context) -> None:
        await ctx.reply(f"pong · {round(self.bot.latency * 1000)} ms", mention_author=False)

    @commands.hybrid_command(name="help", description="Liste les commandes disponibles")
    async def help_cmd(self, ctx: commands.Context) -> None:
        embed = discord.Embed(
            title=f"{config.BOT_NAME} · commandes",
            description="Tape `/` pour l'autocomplétion, ou utilise le préfixe `!`.",
            colour=0x5865F2,
        )
        embed.add_field(
            name="Général",
            value="`/ping` · `/help` · `/serverinfo` · `/userinfo` · `/uptime`",
            inline=False,
        )
        embed.add_field(
            name="Modération",
            value="`/purge` · `/warn` · `/warnings` · `/clearwarnings` · `/kick` · `/ban` · `/timeout`",
            inline=False,
        )
        embed.add_field(
            name="Utile",
            value="`/remind` · `/reminders` · `/poll` · `/say` · `/roll` · `/8ball`",
            inline=False,
        )
        embed.add_field(
            name="Accueil",
            value="`/welcome channel` · `/welcome message` · `/automod`",
            inline=False,
        )
        embed.set_footer(text="Anti-spam et filtre d'invitations actifs automatiquement")
        await ctx.reply(embed=embed, mention_author=False)

    @commands.hybrid_command(name="uptime", description="Depuis combien de temps le bot tourne")
    async def uptime(self, ctx: commands.Context) -> None:
        secondes = int(time.time() - self.started)
        j, reste = divmod(secondes, 86400)
        h, reste = divmod(reste, 3600)
        m, s = divmod(reste, 60)
        await ctx.reply(f"En ligne depuis {j}j {h}h {m}m {s}s", mention_author=False)

    @commands.hybrid_command(name="serverinfo", description="Informations sur ce serveur")
    @commands.guild_only()
    async def serverinfo(self, ctx: commands.Context) -> None:
        g = ctx.guild
        embed = discord.Embed(title=g.name, colour=0x5865F2)
        if g.icon:
            embed.set_thumbnail(url=g.icon.url)
        embed.add_field(name="Membres", value=f"{g.member_count}")
        embed.add_field(name="Salons", value=f"{len(g.channels)}")
        embed.add_field(name="Rôles", value=f"{len(g.roles)}")
        embed.add_field(name="Créé le", value=discord.utils.format_dt(g.created_at, "D"))
        embed.add_field(name="Propriétaire", value=f"<@{g.owner_id}>")
        embed.set_footer(text=f"ID {g.id}")
        await ctx.reply(embed=embed, mention_author=False)

    @commands.hybrid_command(name="userinfo", description="Informations sur un membre")
    @app_commands.describe(membre="Le membre à inspecter (toi par défaut)")
    async def userinfo(self, ctx: commands.Context, membre: discord.Member | None = None) -> None:
        m = membre or ctx.author
        embed = discord.Embed(title=str(m), colour=0x5865F2)
        embed.set_thumbnail(url=m.display_avatar.url)
        embed.add_field(name="ID", value=f"{m.id}")
        embed.add_field(name="Compte créé", value=discord.utils.format_dt(m.created_at, "D"))
        if isinstance(m, discord.Member):
            embed.add_field(name="A rejoint", value=discord.utils.format_dt(m.joined_at, "D") if m.joined_at else "inconnu")
            top = [r.mention for r in reversed(m.roles) if r.name != "@everyone"][:5]
            embed.add_field(name="Rôles", value=", ".join(top) or "aucun", inline=False)
        await ctx.reply(embed=embed, mention_author=False)

    @commands.hybrid_command(name="avatar", description="Affiche l'avatar d'un membre")
    async def avatar(self, ctx: commands.Context, membre: discord.Member | None = None) -> None:
        m = membre or ctx.author
        await ctx.reply(m.display_avatar.url, mention_author=False)

class Moderation(commands.Cog):
    """Outils de modération et protections automatiques."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self.history: dict[tuple[int, int], deque[float]] = defaultdict(lambda: deque(maxlen=10))
        self.last_text: dict[tuple[int, int], tuple[str, float]] = {}

    # ------------------------------------------------------------------ purge
    @commands.hybrid_command(name="purge", description="Supprime les N derniers messages du salon")
    @app_commands.describe(nombre="Nombre de messages à supprimer (1 à 100)")
    @commands.has_permissions(manage_messages=True)
    @commands.bot_has_permissions(manage_messages=True)
    @commands.guild_only()
    async def purge(self, ctx: commands.Context, nombre: int = 10) -> None:
        nombre = max(1, min(nombre, 100))
        await ctx.defer(ephemeral=True)
        supprimes = await ctx.channel.purge(limit=nombre + 1)
        await ctx.followup.send(f"{len(supprimes) - 1} message(s) supprimé(s).", ephemeral=True)

    # ------------------------------------------------------------------ avertissements
    @commands.hybrid_command(name="warn", description="Avertit un membre")
    @app_commands.describe(membre="Le membre", raison="La raison de l'avertissement")
    @commands.has_permissions(moderate_members=True)
    @commands.guild_only()
    async def warn(self, ctx: commands.Context, membre: discord.Member, *, raison: str = "non précisée") -> None:
        total = await db.add_warning(ctx.guild.id, membre.id, ctx.author.id, raison)
        await ctx.reply(f"{membre.mention} a reçu un avertissement ({total} au total). Raison : {raison}", mention_author=False)
        try:
            await membre.send(f"Tu as reçu un avertissement sur **{ctx.guild.name}** : {raison}")
        except discord.Forbidden:
            pass

    @commands.hybrid_command(name="warnings", description="Liste les avertissements d'un membre")
    @commands.guild_only()
    async def warnings(self, ctx: commands.Context, membre: discord.Member) -> None:
        lignes = await db.list_warnings(ctx.guild.id, membre.id)
        if not lignes:
            await ctx.reply(f"{membre.mention} n'a aucun avertissement.", mention_author=False)
            return
        embed = discord.Embed(title=f"Avertissements de {membre}", colour=0xE67E22)
        for w in lignes[:10]:
            embed.add_field(
                name=f"#{w['id']} · <t:{w['created_at']}:d>",
                value=f"{w['reason']} — par <@{w['moderator_id']}>",
                inline=False,
            )
        embed.set_footer(text=f"Total : {len(lignes)}")
        await ctx.reply(embed=embed, mention_author=False)

    @commands.hybrid_command(name="clearwarnings", description="Efface les avertissements d'un membre")
    @commands.has_permissions(administrator=True)
    @commands.guild_only()
    async def clearwarnings(self, ctx: commands.Context, membre: discord.Member) -> None:
        n = await db.clear_warnings(ctx.guild.id, membre.id)
        await ctx.reply(f"{n} avertissement(s) effacé(s) pour {membre.mention}.", mention_author=False)

    # ------------------------------------------------------------------ sanctions
    @commands.hybrid_command(name="kick", description="Exclut un membre du serveur")
    @commands.has_permissions(kick_members=True)
    @commands.bot_has_permissions(kick_members=True)
    @commands.guild_only()
    async def kick(self, ctx: commands.Context, membre: discord.Member, *, raison: str = "non précisée") -> None:
        await membre.kick(reason=f"{ctx.author} : {raison}")
        await ctx.reply(f"{membre} exclu. Raison : {raison}", mention_author=False)

    @commands.hybrid_command(name="ban", description="Bannit un membre du serveur")
    @commands.has_permissions(ban_members=True)
    @commands.bot_has_permissions(ban_members=True)
    @commands.guild_only()
    async def ban(self, ctx: commands.Context, membre: discord.Member, *, raison: str = "non précisée") -> None:
        await membre.ban(reason=f"{ctx.author} : {raison}", delete_message_days=0)
        await ctx.reply(f"{membre} banni. Raison : {raison}", mention_author=False)

    @commands.hybrid_command(name="timeout", description="Rend un membre muet pendant N minutes")
    @app_commands.describe(minutes="Durée en minutes (1 à 10080)")
    @commands.has_permissions(moderate_members=True)
    @commands.bot_has_permissions(moderate_members=True)
    @commands.guild_only()
    async def timeout(self, ctx: commands.Context, membre: discord.Member, minutes: int = 10, *, raison: str = "non précisée") -> None:
        minutes = max(1, min(minutes, 10080))
        await membre.timeout(timedelta(minutes=minutes), reason=f"{ctx.author} : {raison}")
        await ctx.reply(f"{membre} muet pendant {minutes} minute(s). Raison : {raison}", mention_author=False)

    # ------------------------------------------------------------------ protections automatiques
    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or not message.guild:
            return
        if message.author.guild_permissions.manage_messages:
            return

        reglages = await db.get_guild(message.guild.id)
        if not reglages.get("automod", 1):
            return

        # 1. invitations Discord
        if INVITE.search(message.content or ""):
            try:
                await message.delete()
                await message.channel.send(
                    f"{message.author.mention}, les invitations ne sont pas autorisées ici.",
                    delete_after=8,
                )
            except discord.Forbidden:
                pass
            return

        # 2. messages identiques répétés
        cle = (message.guild.id, message.author.id)
        texte = (message.content or "").strip().lower()
        maintenant = time.time()
        precedent = self.last_text.get(cle)
        if texte and precedent and precedent[0] == texte and maintenant - precedent[1] < 15:
            try:
                await message.delete()
                await message.author.timeout(timedelta(minutes=1), reason="Spam : message répété")
                await message.channel.send(
                    f"{message.author.mention} a été rendu muet 1 minute pour spam.", delete_after=8
                )
            except discord.Forbidden:
                pass
            return
        self.last_text[cle] = (texte, maintenant)

        # 3. flood : trop de messages dans la fenêtre
        horodatages = self.history[cle]
        horodatages.append(maintenant)
        recents = [t for t in horodatages if maintenant - t <= config.SPAM_WINDOW]
        if len(recents) >= config.SPAM_MAX_MESSAGES:
            horodatages.clear()
            try:
                await message.author.timeout(
                    timedelta(minutes=config.SPAM_TIMEOUT_MINUTES), reason="Flood détecté"
                )
                await message.channel.send(
                    f"{message.author.mention} a été rendu muet {config.SPAM_TIMEOUT_MINUTES} minute(s) pour flood.",
                    delete_after=8,
                )
            except discord.Forbidden:
                pass

class Fun(commands.Cog):
    """Sondages et petites commandes."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @app_commands.command(name="poll", description="Crée un sondage avec jusqu'à 5 options")
    @app_commands.describe(
        question="La question posée",
        option1="Option 1",
        option2="Option 2 (facultatif)",
        option3="Option 3 (facultatif)",
        option4="Option 4 (facultatif)",
        option5="Option 5 (facultatif)",
    )
    async def poll(
        self,
        interaction: discord.Interaction,
        question: str,
        option1: str,
        option2: str | None = None,
        option3: str | None = None,
        option4: str | None = None,
        option5: str | None = None,
    ) -> None:
        options = [o for o in (option1, option2, option3, option4, option5) if o]
        embed = discord.Embed(title=f"📊 {question}", colour=0x5865F2)
        for i, opt in enumerate(options):
            embed.add_field(name=f"{CHIFFRES[i]} {opt}", value="\u200b", inline=False)
        embed.set_footer(text=f"Sondage de {interaction.user.display_name}")
        await interaction.response.send_message(embed=embed)
        message = await interaction.original_response()
        for i in range(len(options)):
            await message.add_reaction(CHIFFRES[i])

    @commands.hybrid_command(name="say", description="Fait dire un message au bot")
    @commands.has_permissions(manage_messages=True)
    async def say(self, ctx: commands.Context, *, texte: str) -> None:
        try:
            await ctx.message.delete()
        except (discord.Forbidden, discord.NotFound):
            pass
        await ctx.send(texte)

    @commands.hybrid_command(name="roll", description="Lance un dé (1d6 par défaut)")
    @app_commands.describe(faces="Nombre de faces du dé")
    async def roll(self, ctx: commands.Context, faces: int = 6) -> None:
        faces = max(2, min(faces, 1000))
        await ctx.reply(f"🎲 {random.randint(1, faces)} (dé à {faces} faces)", mention_author=False)

    @commands.hybrid_command(name="8ball", description="Pose une question à la boule magique")
    async def huit_ball(self, ctx: commands.Context, *, question: str) -> None:
        await ctx.reply(f"🎱 {random.choice(REPONSES_8BALL)}", mention_author=False)

class Reminders(commands.Cog):
    """Rappels persistants, conservés même si le bot redémarre."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        self.verifier.start()

    def cog_unload(self) -> None:
        self.verifier.cancel()

    @tasks.loop(seconds=20)
    async def verifier(self) -> None:
        for r in await db.due_reminders():
            salon = self.bot.get_channel(r["channel_id"])
            texte = f"<@{r['user_id']}> rappel : {r['text']}"
            envoye = False
            if salon:
                try:
                    await salon.send(texte)
                    envoye = True
                except discord.Forbidden:
                    envoye = False
            if not envoye:
                try:
                    user = self.bot.get_user(r["user_id"]) or await self.bot.fetch_user(r["user_id"])
                    await user.send(texte)
                except Exception:
                    pass
            await db.mark_done(r["id"])

    @verifier.before_loop
    async def avant(self) -> None:
        await self.bot.wait_until_ready()

    @commands.hybrid_command(name="remind", description="Programme un rappel (ex : 10m boire de l'eau)")
    @app_commands.describe(duree="Durée : 30s, 10m, 2h, 1j", texte="Ce que je dois te rappeler")
    async def remind(self, ctx: commands.Context, duree: str, *, texte: str) -> None:
        secondes = parse_duree(duree)
        if not secondes:
            await ctx.reply("Durée invalide. Exemples : `30s`, `10m`, `2h`, `1j`.", mention_author=False)
            return
        if secondes > 365 * 86400:
            await ctx.reply("Un an maximum, c'est déjà pas mal.", mention_author=False)
            return
        due = int(time.time()) + secondes
        await db.add_reminder(ctx.author.id, ctx.channel.id, texte, due)
        moment = discord.utils.format_dt(discord.utils.utcnow() + timedelta(seconds=secondes), "R")
        await ctx.reply(f"C'est noté, je te rappelle {moment} : {texte}", mention_author=False)

    @commands.hybrid_command(name="reminders", description="Liste tes rappels en attente")
    async def reminders(self, ctx: commands.Context) -> None:
        lignes = await db.user_reminders(ctx.author.id)
        if not lignes:
            await ctx.reply("Aucun rappel en attente.", mention_author=False)
            return
        embed = discord.Embed(title="Tes rappels", colour=0x5865F2)
        for r in lignes[:10]:
            embed.add_field(name=f"<t:{r['due_at']}:R>", value=r["text"], inline=False)
        await ctx.reply(embed=embed, mention_author=False)

class Welcome(commands.Cog):
    """Accueil des nouveaux membres."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @commands.hybrid_group(name="welcome", description="Réglages du message de bienvenue", invoke_without_command=True)
    @commands.has_permissions(manage_guild=True)
    async def welcome(self, ctx: commands.Context) -> None:
        reglages = await db.get_guild(ctx.guild.id)
        salon = f"<#{reglages['welcome_channel']}>" if reglages["welcome_channel"] else "non défini"
        await ctx.reply(
            f"Salon de bienvenue : {salon}\nMessage : {reglages['welcome_text'] or DEFAUT}",
            mention_author=False,
        )

    @welcome.command(name="channel", description="Choisit le salon de bienvenue")
    @commands.has_permissions(manage_guild=True)
    async def channel(self, ctx: commands.Context, salon: discord.TextChannel) -> None:
        await db.set_guild(ctx.guild.id, "welcome_channel", salon.id)
        await ctx.reply(f"Les nouveaux membres seront accueillis dans {salon.mention}.", mention_author=False)

    @welcome.command(name="message", description="Définit le message de bienvenue")
    @commands.has_permissions(manage_guild=True)
    async def message(self, ctx: commands.Context, *, texte: str) -> None:
        await db.set_guild(ctx.guild.id, "welcome_text", texte)
        await ctx.reply("Message de bienvenue enregistré. Variables : {user} {server} {count}", mention_author=False)

    @commands.hybrid_command(name="automod", description="Active ou désactive l'auto-modération")
    @app_commands.describe(etat="on ou off")
    @commands.has_permissions(manage_guild=True)
    async def automod(self, ctx: commands.Context, etat: str = "on") -> None:
        valeur = 1 if etat.lower() in ("on", "oui", "true", "1") else 0
        await db.set_guild(ctx.guild.id, "automod", valeur)
        await ctx.reply(f"Auto-modération {'activée' if valeur else 'désactivée'}.", mention_author=False)

    @commands.Cog.listener()
    async def on_member_join(self, member: discord.Member) -> None:
        reglages = await db.get_guild(member.guild.id)
        if not reglages["welcome_channel"]:
            return
        salon = member.guild.get_channel(reglages["welcome_channel"])
        if not salon:
            return
        modele = reglages["welcome_text"] or DEFAUT
        texte = (
            modele.replace("{user}", member.mention)
            .replace("{server}", member.guild.name)
            .replace("{count}", str(member.guild.member_count))
        )
        try:
            await salon.send(texte)
        except discord.Forbidden:
            pass

async def setup(bot: commands.Bot) -> None:
    """Charge les cinq modules d'un coup."""
    await bot.add_cog(Core(bot))
    await bot.add_cog(Moderation(bot))
    await bot.add_cog(Fun(bot))
    await bot.add_cog(Reminders(bot))
    await bot.add_cog(Welcome(bot))
