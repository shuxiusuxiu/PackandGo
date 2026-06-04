"""Pure-DB tests for trip_service — no LLM required.

Runs against a temp sqlite file by overriding `app.config.DB_PATH` before
importing the service. Exercises the contract documented in
`.harness/protocols/be-trips-items.md`.
"""
from __future__ import annotations

import importlib
import os
import sys
import tempfile
from pathlib import Path

import pytest


@pytest.fixture()
def svc(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Spin up an isolated DB and import trip_service against it."""
    db_path = tmp_path / "test.db"
    img_dir = tmp_path / "images"
    img_dir.mkdir()

    # Wipe cached modules so config picks up the patched env.
    for name in list(sys.modules):
        if name.startswith("app."):
            del sys.modules[name]
    if "app" in sys.modules:
        del sys.modules["app"]

    monkeypatch.setenv("LLM_API_KEY", "test")
    # Patch config paths.
    config = importlib.import_module("app.config")
    monkeypatch.setattr(config, "DB_PATH", db_path)
    monkeypatch.setattr(config, "IMG_DIR", img_dir)

    db = importlib.import_module("app.db.database")
    monkeypatch.setattr(db, "DB_PATH", db_path)

    importlib.import_module("app.db").init_db()

    return importlib.import_module("app.services.trip_service")


@pytest.fixture()
def models():
    return importlib.import_module("app.models")


# --------------------------------------------------------------------------- #
# Trip CRUD
# --------------------------------------------------------------------------- #
def test_create_and_get_trip(svc, models):
    trip = svc.create_trip(models.TripCreate(
        destination="京都", start_date="2025-04-01", end_date="2025-04-05",
        purpose="旅游", art_style="anime",
    ))
    assert trip.destination == "京都"
    assert trip.image_status == "pending"
    assert trip.items == []

    same = svc.get_trip(trip.id)
    assert same.id == trip.id
    assert same.art_style == "anime"


def test_get_trip_404(svc):
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        svc.get_trip("nonexistent")
    assert exc.value.status_code == 404


def test_list_trips_newest_first(svc, models):
    import time
    a = svc.create_trip(models.TripCreate(destination="A"))
    # created_at is second-grained, so sleep before creating b to ensure
    # deterministic ordering (id is a UUID tiebreaker, not chronological).
    time.sleep(1.05)
    b = svc.create_trip(models.TripCreate(destination="B"))
    rows = svc.list_trips()
    ids = [t.id for t in rows]
    assert b.id in ids and a.id in ids
    # newest first
    assert ids.index(b.id) < ids.index(a.id)


def test_update_trip_touches_updated_at(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    original_updated = trip.updated_at
    # Add an item then update — datetime('now') is second-grained, so just
    # check the field doesn't get cleared and that the field actually changes.
    import time
    time.sleep(1.05)
    updated = svc.update_trip(trip.id, models.TripUpdate(notes="hi"))
    assert updated.notes == "hi"
    assert updated.updated_at != original_updated


def test_delete_trip_cascades_items(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    svc.add_item(trip.id, models.ItemCreate(name="X", source="user"))
    svc.delete_trip(trip.id)
    from fastapi import HTTPException
    with pytest.raises(HTTPException):
        svc.get_trip(trip.id)


# --------------------------------------------------------------------------- #
# Item CRUD
# --------------------------------------------------------------------------- #
def test_add_item_auto_sort(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    a = svc.add_item(trip.id, models.ItemCreate(name="A", source="user"))
    b = svc.add_item(trip.id, models.ItemCreate(name="B", source="user"))
    c = svc.add_item(trip.id, models.ItemCreate(name="C", source="user"))
    assert a.sort_order == 10
    assert b.sort_order == 20
    assert c.sort_order == 30


def test_add_item_explicit_sort(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    a = svc.add_item(
        trip.id, models.ItemCreate(name="A", source="user", sort_order=500)
    )
    assert a.sort_order == 500


def test_toggle_item(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    item = svc.add_item(trip.id, models.ItemCreate(name="X", source="user"))
    assert item.checked is False
    item = svc.toggle_item(trip.id, item.id)
    assert item.checked is True
    item = svc.toggle_item(trip.id, item.id)
    assert item.checked is False


def test_update_item_fields(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    item = svc.add_item(trip.id, models.ItemCreate(name="X", source="user"))
    out = svc.update_item(
        trip.id, item.id,
        models.ItemUpdate(name="Y", note="hi", quantity="3", checked=True),
    )
    assert out.name == "Y"
    assert out.note == "hi"
    assert out.quantity == "3"
    assert out.checked is True


def test_delete_item(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    item = svc.add_item(trip.id, models.ItemCreate(name="X", source="user"))
    svc.delete_item(trip.id, item.id)
    assert svc.list_items(trip.id) == []


def test_item_404(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        svc.toggle_item(trip.id, "missing")
    assert exc.value.status_code == 404


def test_replace_items_preserves_checked(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    a = svc.add_item(trip.id, models.ItemCreate(name="护照", source="ai"))
    svc.add_item(trip.id, models.ItemCreate(name="充电器", source="ai"))
    svc.toggle_item(trip.id, a.id)  # mark 护照 checked

    new_items = [
        models.ItemCreate(name="护照", source="ai"),     # should stay checked
        models.ItemCreate(name="充电器", source="ai"),   # should be unchecked
        models.ItemCreate(name="新物品", source="ai"),   # brand new
    ]
    rows = svc.replace_items(
        trip.id, new_items, preserve_checked_names={"护照"}
    )
    assert len(rows) == 3
    by_name = {r.name: r for r in rows}
    assert by_name["护照"].checked is True
    assert by_name["充电器"].checked is False
    assert by_name["新物品"].checked is False
    # sort_order monotonically increases
    assert [r.sort_order for r in rows] == [10, 20, 30]


def test_list_items_ordering(svc, models):
    trip = svc.create_trip(models.TripCreate(destination="A"))
    svc.add_item(
        trip.id, models.ItemCreate(name="A", source="user", sort_order=200)
    )
    svc.add_item(
        trip.id, models.ItemCreate(name="B", source="user", sort_order=100)
    )
    svc.add_item(
        trip.id, models.ItemCreate(name="C", source="user", sort_order=300)
    )
    rows = svc.list_items(trip.id)
    assert [r.name for r in rows] == ["B", "A", "C"]
