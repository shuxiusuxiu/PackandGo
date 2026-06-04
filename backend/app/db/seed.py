"""One-shot seed data — populates default memory items on first launch.

Idempotent: safe to call on every startup (relies on uniqueness of
(user_id, lower(name)) inside `memory_service.remember`).
"""
from __future__ import annotations

import logging

from .database import get_conn

log = logging.getLogger(__name__)

# (name, icon, category)
_DEFAULT_MEMORY: tuple[tuple[str, str, str], ...] = (
    ("身份证",  "🪪", "证件"),
    ("手机",    "📱", "电子"),
    ("钱包",    "👛", "财物"),
    ("充电器",  "🔌", "电子"),
    ("充电宝",  "🔋", "电子"),
    ("钥匙",    "🔑", "其他"),
)


def seed_defaults() -> None:
    """Insert default memory items if the table is empty.

    Done with a single transaction; we check the row-count first so that this
    is a true no-op on subsequent boots (preserves user edits to the seeded
    rows, e.g. if they toggle `auto_include` off).
    """
    with get_conn() as conn:
        n = conn.execute(
            "SELECT COUNT(*) AS c FROM memory_items WHERE user_id = 'default'"
        ).fetchone()["c"]
        if n > 0:
            return

    # Lazy import to keep this module dependency-free at import time.
    from ..models import MemoryItemCreate
    from ..services import memory_service

    log.info("Seeding %d default memory items …", len(_DEFAULT_MEMORY))
    for name, icon, category in _DEFAULT_MEMORY:
        memory_service.create_memory(
            MemoryItemCreate(
                name=name,
                icon=icon,
                category=category,
                auto_include=True,
            )
        )
