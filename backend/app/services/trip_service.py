"""Pure-Python DB layer for trips and checklist items.

All functions are **sync** — they open a short-lived sqlite connection via
`get_conn()`. Async route handlers can call them safely since SQLite ops
finish in microseconds for our workload.

No business logic lives here; the LLM-driven generation is in
`checklist_gen.py` and the natural-language agent in `nl_agent.py`.
"""
from __future__ import annotations

import sqlite3
import uuid
from typing import Iterable

from fastapi import HTTPException

from ..db import get_conn
from ..models import Item, ItemCreate, ItemUpdate, Trip, TripCreate, TripUpdate


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _new_id() -> str:
    return uuid.uuid4().hex


def _row_to_item(row: sqlite3.Row) -> Item:
    return Item(
        id=row["id"],
        trip_id=row["trip_id"],
        name=row["name"],
        category=row["category"] or "其他",
        icon=row["icon"],
        note=row["note"],
        quantity=row["quantity"],
        checked=bool(row["checked"]),
        sort_order=int(row["sort_order"]),
        source=row["source"] or "ai",
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _row_to_trip(row: sqlite3.Row, items: list[Item] | None = None) -> Trip:
    return Trip(
        id=row["id"],
        destination=row["destination"],
        start_date=row["start_date"],
        end_date=row["end_date"],
        purpose=row["purpose"],
        notes=row["notes"],
        art_style=row["art_style"] or "clay",
        image_url=row["image_url"],
        image_status=row["image_status"] or "pending",
        items=items or [],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _fetch_trip_row(conn: sqlite3.Connection, trip_id: str) -> sqlite3.Row:
    row = conn.execute(
        "SELECT * FROM trips WHERE id = ?", (trip_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"trip {trip_id} not found")
    return row


def _fetch_item_row(
    conn: sqlite3.Connection, trip_id: str, item_id: str
) -> sqlite3.Row:
    row = conn.execute(
        "SELECT * FROM items WHERE id = ? AND trip_id = ?",
        (item_id, trip_id),
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=404,
            detail=f"item {item_id} not found in trip {trip_id}",
        )
    return row


def _fetch_items(conn: sqlite3.Connection, trip_id: str) -> list[Item]:
    rows = conn.execute(
        "SELECT * FROM items WHERE trip_id = ? "
        "ORDER BY sort_order ASC, created_at ASC, id ASC",
        (trip_id,),
    ).fetchall()
    return [_row_to_item(r) for r in rows]


def _next_sort_order(conn: sqlite3.Connection, trip_id: str) -> int:
    row = conn.execute(
        "SELECT COALESCE(MAX(sort_order), 0) AS m FROM items WHERE trip_id = ?",
        (trip_id,),
    ).fetchone()
    return int(row["m"]) + 10


# --------------------------------------------------------------------------- #
# Trips
# --------------------------------------------------------------------------- #
def create_trip(payload: TripCreate) -> Trip:
    trip_id = _new_id()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO trips (
                id, destination, start_date, end_date, purpose, notes, art_style
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                trip_id,
                payload.destination,
                payload.start_date,
                payload.end_date,
                payload.purpose,
                payload.notes,
                payload.art_style,
            ),
        )
        row = _fetch_trip_row(conn, trip_id)
        return _row_to_trip(row, items=[])


def get_trip(trip_id: str) -> Trip:
    with get_conn() as conn:
        row = _fetch_trip_row(conn, trip_id)
        items = _fetch_items(conn, trip_id)
        return _row_to_trip(row, items=items)


def list_trips() -> list[Trip]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM trips ORDER BY datetime(created_at) DESC, id DESC"
        ).fetchall()
        trips: list[Trip] = []
        for r in rows:
            items = _fetch_items(conn, r["id"])
            trips.append(_row_to_trip(r, items=items))
        return trips


def update_trip(trip_id: str, patch: TripUpdate) -> Trip:
    fields = patch.model_dump(exclude_unset=True)
    with get_conn() as conn:
        _fetch_trip_row(conn, trip_id)  # 404 guard
        if fields:
            sets = ", ".join(f"{k} = ?" for k in fields)
            params: list[object] = list(fields.values())
            params.append(trip_id)
            conn.execute(
                f"UPDATE trips SET {sets}, updated_at = datetime('now') "
                f"WHERE id = ?",
                params,
            )
        row = _fetch_trip_row(conn, trip_id)
        items = _fetch_items(conn, trip_id)
        return _row_to_trip(row, items=items)


def update_trip_image(
    trip_id: str,
    *,
    image_url: str | None = None,
    image_status: str | None = None,
) -> None:
    """Convenience hook used by the image-generation pipeline.

    Kept here so that `image_service` (owned by another teammate) does not
    have to know our SQL — they can import this single helper. Either field
    may be omitted; only provided values are written.
    """
    sets: list[str] = []
    params: list[object] = []
    if image_url is not None:
        sets.append("image_url = ?")
        params.append(image_url)
    if image_status is not None:
        sets.append("image_status = ?")
        params.append(image_status)
    if not sets:
        return
    sets.append("updated_at = datetime('now')")
    params.append(trip_id)
    with get_conn() as conn:
        conn.execute(
            f"UPDATE trips SET {', '.join(sets)} WHERE id = ?", params
        )


def delete_trip(trip_id: str) -> None:
    with get_conn() as conn:
        _fetch_trip_row(conn, trip_id)  # 404 guard
        # `ON DELETE CASCADE` is declared, but it requires foreign-keys to be
        # on for the connection that executes the DELETE — `_connect` does set
        # the pragma, so this is safe. We also delete items explicitly as a
        # belt-and-braces safety net.
        conn.execute("DELETE FROM items WHERE trip_id = ?", (trip_id,))
        conn.execute("DELETE FROM trips WHERE id = ?", (trip_id,))


# --------------------------------------------------------------------------- #
# Items
# --------------------------------------------------------------------------- #
def _insert_item(
    conn: sqlite3.Connection,
    trip_id: str,
    payload: ItemCreate,
    *,
    sort_order: int | None = None,
    checked: bool = False,
) -> Item:
    item_id = _new_id()
    order = sort_order if sort_order is not None else (
        payload.sort_order
        if payload.sort_order is not None
        else _next_sort_order(conn, trip_id)
    )
    conn.execute(
        """
        INSERT INTO items (
            id, trip_id, name, category, icon, note, quantity,
            checked, sort_order, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item_id,
            trip_id,
            payload.name,
            payload.category or "其他",
            payload.icon,
            payload.note,
            payload.quantity,
            1 if checked else 0,
            order,
            payload.source or "ai",
        ),
    )
    row = _fetch_item_row(conn, trip_id, item_id)
    return _row_to_item(row)


def add_item(trip_id: str, payload: ItemCreate) -> Item:
    with get_conn() as conn:
        _fetch_trip_row(conn, trip_id)  # 404 guard
        return _insert_item(conn, trip_id, payload)


def update_item(trip_id: str, item_id: str, patch: ItemUpdate) -> Item:
    fields = patch.model_dump(exclude_unset=True)
    with get_conn() as conn:
        _fetch_item_row(conn, trip_id, item_id)  # 404 guard

        if "checked" in fields:
            fields["checked"] = 1 if fields["checked"] else 0

        if fields:
            sets = ", ".join(f"{k} = ?" for k in fields)
            params: list[object] = list(fields.values())
            params.extend([item_id, trip_id])
            conn.execute(
                f"UPDATE items SET {sets}, updated_at = datetime('now') "
                f"WHERE id = ? AND trip_id = ?",
                params,
            )
        row = _fetch_item_row(conn, trip_id, item_id)
        return _row_to_item(row)


def delete_item(trip_id: str, item_id: str) -> None:
    with get_conn() as conn:
        _fetch_item_row(conn, trip_id, item_id)  # 404 guard
        conn.execute(
            "DELETE FROM items WHERE id = ? AND trip_id = ?",
            (item_id, trip_id),
        )


def toggle_item(trip_id: str, item_id: str) -> Item:
    with get_conn() as conn:
        row = _fetch_item_row(conn, trip_id, item_id)
        new_val = 0 if row["checked"] else 1
        conn.execute(
            "UPDATE items SET checked = ?, updated_at = datetime('now') "
            "WHERE id = ? AND trip_id = ?",
            (new_val, item_id, trip_id),
        )
        row = _fetch_item_row(conn, trip_id, item_id)
        return _row_to_item(row)


def list_items(trip_id: str) -> list[Item]:
    with get_conn() as conn:
        _fetch_trip_row(conn, trip_id)  # 404 guard
        return _fetch_items(conn, trip_id)


def replace_items(
    trip_id: str,
    items: Iterable[ItemCreate],
    *,
    preserve_checked_names: set[str] | None = None,
) -> list[Item]:
    """Wipe existing items for a trip and insert the provided list.

    `preserve_checked_names` is a lower-cased set of names whose `checked`
    state should be carried over from the previous list — useful when the
    user regenerates the AI checklist mid-trip and we don't want them to
    lose their packing progress.
    """
    preserve = preserve_checked_names or set()
    with get_conn() as conn:
        _fetch_trip_row(conn, trip_id)  # 404 guard
        conn.execute("DELETE FROM items WHERE trip_id = ?", (trip_id,))
        results: list[Item] = []
        order = 10
        for payload in items:
            order_for_this = (
                payload.sort_order if payload.sort_order is not None else order
            )
            keep_checked = payload.name.strip().lower() in preserve
            inserted = _insert_item(
                conn,
                trip_id,
                payload,
                sort_order=order_for_this,
                checked=keep_checked,
            )
            results.append(inserted)
            order = order_for_this + 10
        # Touch the trip so the UI sees a fresh updated_at.
        conn.execute(
            "UPDATE trips SET updated_at = datetime('now') WHERE id = ?",
            (trip_id,),
        )
        return results
