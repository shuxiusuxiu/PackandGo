"""Thin SQLite wrapper.

We intentionally avoid an ORM here — the schema is small enough that raw SQL
with `sqlite3.Row` is more readable for this project, and it keeps the
collaboration surface narrow (one DB module, no model entanglement).
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from ..config import DB_PATH

_SCHEMA_FILE = Path(__file__).with_name("schema.sql")


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    """Create all tables if they do not exist yet."""
    sql = _SCHEMA_FILE.read_text(encoding="utf-8")
    with _connect() as conn:
        conn.executescript(sql)
        conn.commit()


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = _connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def row_to_dict(row: sqlite3.Row | None) -> dict | None:
    if row is None:
        return None
    return {k: row[k] for k in row.keys()}
