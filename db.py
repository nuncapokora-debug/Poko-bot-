"""Stockage local (SQLite) : avertissements, rappels, réglages par serveur.

Aucune dépendance externe, le fichier base est créé au premier démarrage.
Les appels bloquants sont exécutés dans un thread pour ne jamais geler le bot.
"""
from __future__ import annotations

import asyncio
import sqlite3
import time

import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    moderator_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    channel_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    due_at INTEGER NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS guilds (
    guild_id INTEGER PRIMARY KEY,
    welcome_channel INTEGER,
    welcome_text TEXT,
    automod INTEGER NOT NULL DEFAULT 1
);
"""


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(config.DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn


def _init_sync() -> None:
    with _connect() as conn:
        conn.executescript(SCHEMA)


async def init() -> None:
    await asyncio.to_thread(_init_sync)


# --------------------------------------------------------------------------- avertissements
def _add_warning_sync(guild_id: int, user_id: int, moderator_id: int, reason: str) -> int:
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO warnings (guild_id, user_id, moderator_id, reason, created_at) VALUES (?,?,?,?,?)",
            (guild_id, user_id, moderator_id, reason, int(time.time())),
        )
        return int(cur.lastrowid)


def _list_warnings_sync(guild_id: int, user_id: int) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM warnings WHERE guild_id=? AND user_id=? ORDER BY id DESC",
            (guild_id, user_id),
        ).fetchall()
        return [dict(r) for r in rows]


def _clear_warnings_sync(guild_id: int, user_id: int) -> int:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM warnings WHERE guild_id=? AND user_id=?", (guild_id, user_id))
        return cur.rowcount


async def add_warning(guild_id: int, user_id: int, moderator_id: int, reason: str) -> int:
    return await asyncio.to_thread(_add_warning_sync, guild_id, user_id, moderator_id, reason)


async def list_warnings(guild_id: int, user_id: int) -> list[dict]:
    return await asyncio.to_thread(_list_warnings_sync, guild_id, user_id)


async def clear_warnings(guild_id: int, user_id: int) -> int:
    return await asyncio.to_thread(_clear_warnings_sync, guild_id, user_id)


# --------------------------------------------------------------------------- rappels
def _add_reminder_sync(user_id: int, channel_id: int, text: str, due_at: int) -> int:
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO reminders (user_id, channel_id, text, due_at) VALUES (?,?,?,?)",
            (user_id, channel_id, text, due_at),
        )
        return int(cur.lastrowid)


def _due_reminders_sync(now: int) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM reminders WHERE done=0 AND due_at<=? ORDER BY due_at LIMIT 20",
            (now,),
        ).fetchall()
        return [dict(r) for r in rows]


def _mark_done_sync(reminder_id: int) -> None:
    with _connect() as conn:
        conn.execute("UPDATE reminders SET done=1 WHERE id=?", (reminder_id,))


def _user_reminders_sync(user_id: int) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM reminders WHERE done=0 AND user_id=? ORDER BY due_at", (user_id,)
        ).fetchall()
        return [dict(r) for r in rows]


async def add_reminder(user_id: int, channel_id: int, text: str, due_at: int) -> int:
    return await asyncio.to_thread(_add_reminder_sync, user_id, channel_id, text, due_at)


async def due_reminders(now: int | None = None) -> list[dict]:
    return await asyncio.to_thread(_due_reminders_sync, now or int(time.time()))


async def mark_done(reminder_id: int) -> None:
    await asyncio.to_thread(_mark_done_sync, reminder_id)


async def user_reminders(user_id: int) -> list[dict]:
    return await asyncio.to_thread(_user_reminders_sync, user_id)


# --------------------------------------------------------------------------- réglages serveur
def _get_guild_sync(guild_id: int) -> dict:
    with _connect() as conn:
        row = conn.execute("SELECT * FROM guilds WHERE guild_id=?", (guild_id,)).fetchone()
        if row:
            return dict(row)
        conn.execute("INSERT INTO guilds (guild_id) VALUES (?)", (guild_id,))
        return {"guild_id": guild_id, "welcome_channel": None, "welcome_text": None, "automod": 1}


def _set_guild_sync(guild_id: int, field: str, value) -> None:
    if field not in ("welcome_channel", "welcome_text", "automod"):
        raise ValueError("champ inconnu")
    with _connect() as conn:
        conn.execute("INSERT OR IGNORE INTO guilds (guild_id) VALUES (?)", (guild_id,))
        conn.execute(f"UPDATE guilds SET {field}=? WHERE guild_id=?", (value, guild_id))


async def get_guild(guild_id: int) -> dict:
    return await asyncio.to_thread(_get_guild_sync, guild_id)


async def set_guild(guild_id: int, field: str, value) -> None:
    await asyncio.to_thread(_set_guild_sync, guild_id, field, value)
