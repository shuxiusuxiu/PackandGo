"""Long-term memory of items the user reliably brings on every trip.

All persistence is plain SQL via `app.db.database.get_conn()`.
Public surface:

    list_memory()                                  -> list[MemoryItem]
    list_auto_include_items()                      -> list[MemoryItem]
    create_memory(payload)                         -> MemoryItem
    update_memory(memory_id, patch)                -> MemoryItem
    delete_memory(memory_id)                       -> None
    remember(name, *, category, icon, note, ai)    -> MemoryItem   (upsert)
"""
from __future__ import annotations

import uuid
from typing import Iterable, Optional

from fastapi import HTTPException

from ..db import get_conn, row_to_dict
from ..models import MemoryItem, MemoryItemCreate, MemoryItemUpdate

_USER_ID = "default"

# Columns we read back as a MemoryItem.
_COLS = (
    "id, user_id, name, category, icon, note, "
    "auto_include, frequency, created_at, updated_at"
)


# --------------------------------------------------------------------------- #
# Internal helpers
# --------------------------------------------------------------------------- #
def _row_to_model(row) -> MemoryItem:
    d = row_to_dict(row) or {}
    d["auto_include"] = bool(d.get("auto_include", 0))
    # drop user_id — not exposed in the model
    d.pop("user_id", None)
    return MemoryItem(**d)


def _find_by_name(conn, name: str):
    return conn.execute(
        f"SELECT {_COLS} FROM memory_items "
        "WHERE user_id = ? AND lower(name) = lower(?) LIMIT 1",
        (_USER_ID, name.strip()),
    ).fetchone()


def _find_by_id(conn, memory_id: str):
    return conn.execute(
        f"SELECT {_COLS} FROM memory_items WHERE id = ? LIMIT 1",
        (memory_id,),
    ).fetchone()


# --------------------------------------------------------------------------- #
# Public API
# --------------------------------------------------------------------------- #
def list_memory() -> list[MemoryItem]:
    """Return every memory item belonging to the default user."""
    with get_conn() as conn:
        rows = conn.execute(
            f"SELECT {_COLS} FROM memory_items "
            "WHERE user_id = ? ORDER BY auto_include DESC, frequency DESC, name ASC",
            (_USER_ID,),
        ).fetchall()
    return [_row_to_model(r) for r in rows]


def list_auto_include_items() -> list[MemoryItem]:
    """Items the user wants on every newly generated trip (used by checklist_gen)."""
    with get_conn() as conn:
        rows = conn.execute(
            f"SELECT {_COLS} FROM memory_items "
            "WHERE user_id = ? AND auto_include = 1 "
            "ORDER BY frequency DESC, name ASC",
            (_USER_ID,),
        ).fetchall()
    return [_row_to_model(r) for r in rows]


def create_memory(payload: MemoryItemCreate) -> MemoryItem:
    """Idempotent create. If `name` already exists for this user we update
    metadata in-place and bump the frequency counter — this prevents the
    `UNIQUE(user_id, name)` index from raising on duplicate adds."""
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="name must not be empty")

    with get_conn() as conn:
        existing = _find_by_name(conn, name)
        if existing is not None:
            mem_id = existing["id"]
            conn.execute(
                """UPDATE memory_items
                   SET category    = ?,
                       icon        = COALESCE(?, icon),
                       note        = COALESCE(?, note),
                       auto_include= ?,
                       frequency   = frequency + 1,
                       updated_at  = datetime('now')
                   WHERE id = ?""",
                (
                    payload.category,
                    payload.icon,
                    payload.note,
                    1 if payload.auto_include else 0,
                    mem_id,
                ),
            )
        else:
            mem_id = uuid.uuid4().hex
            conn.execute(
                """INSERT INTO memory_items
                   (id, user_id, name, category, icon, note, auto_include, frequency)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
                (
                    mem_id,
                    _USER_ID,
                    name,
                    payload.category,
                    payload.icon,
                    payload.note,
                    1 if payload.auto_include else 0,
                ),
            )
        row = _find_by_id(conn, mem_id)
    return _row_to_model(row)


def update_memory(memory_id: str, patch: MemoryItemUpdate) -> MemoryItem:
    fields: list[str] = []
    values: list = []
    for col in ("name", "category", "icon", "note"):
        v = getattr(patch, col)
        if v is not None:
            fields.append(f"{col} = ?")
            values.append(v.strip() if isinstance(v, str) else v)
    if patch.auto_include is not None:
        fields.append("auto_include = ?")
        values.append(1 if patch.auto_include else 0)

    with get_conn() as conn:
        if _find_by_id(conn, memory_id) is None:
            raise HTTPException(status_code=404, detail="memory item not found")
        if fields:
            fields.append("updated_at = datetime('now')")
            values.append(memory_id)
            try:
                conn.execute(
                    f"UPDATE memory_items SET {', '.join(fields)} WHERE id = ?",
                    values,
                )
            except Exception as e:  # most likely UNIQUE constraint on rename
                raise HTTPException(status_code=409, detail=str(e)) from e
        row = _find_by_id(conn, memory_id)
    return _row_to_model(row)


def delete_memory(memory_id: str) -> None:
    with get_conn() as conn:
        if _find_by_id(conn, memory_id) is None:
            raise HTTPException(status_code=404, detail="memory item not found")
        conn.execute("DELETE FROM memory_items WHERE id = ?", (memory_id,))


def remember(
    name: str,
    *,
    category: str = "其他",
    icon: Optional[str] = None,
    note: Optional[str] = None,
    auto_include: bool = True,
) -> MemoryItem:
    """Upsert by (user_id, lower(name)); increments `frequency` on every call."""
    return create_memory(
        MemoryItemCreate(
            name=name,
            category=category,
            icon=icon,
            note=note,
            auto_include=auto_include,
        )
    )


def forget(name: str) -> bool:
    """Delete by name (case-insensitive). Returns True if a row was removed."""
    with get_conn() as conn:
        row = _find_by_name(conn, name)
        if row is None:
            return False
        conn.execute("DELETE FROM memory_items WHERE id = ?", (row["id"],))
        return True


def names() -> Iterable[str]:
    """Convenience for tests / debugging."""
    return [m.name for m in list_memory()]
