"""Unit tests for the checklist generator (LLM is mocked)."""
from __future__ import annotations

import importlib
import sys
from pathlib import Path

import pytest


@pytest.fixture()
def env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "test.db"
    img_dir = tmp_path / "images"
    img_dir.mkdir()

    for name in list(sys.modules):
        if name.startswith("app."):
            del sys.modules[name]
    if "app" in sys.modules:
        del sys.modules["app"]

    monkeypatch.setenv("LLM_API_KEY", "test")
    config = importlib.import_module("app.config")
    monkeypatch.setattr(config, "DB_PATH", db_path)
    monkeypatch.setattr(config, "IMG_DIR", img_dir)
    db = importlib.import_module("app.db.database")
    monkeypatch.setattr(db, "DB_PATH", db_path)
    importlib.import_module("app.db").init_db()

    return importlib.import_module


@pytest.mark.asyncio
async def test_generate_checklist_dedup_and_sort(env, monkeypatch):
    models = env("app.models")
    gen = env("app.services.checklist_gen")
    llm = env("app.services.llm_client")

    fake_response = {
        "items": [
            {"name": "充电宝", "category": "电子", "icon": "🔋",
             "note": None, "quantity": None},
            {"name": "T恤", "category": "衣物", "icon": "👕",
             "note": None, "quantity": "3件"},
            {"name": "牙刷", "category": "洗漱", "icon": "🪥",
             "note": None, "quantity": None},
            {"name": "身份证", "category": "证件", "icon": "🪪",
             "note": None, "quantity": None},
            # Garbage entries that should be filtered:
            {"name": "", "category": "证件", "icon": "🪪"},
            {"category": "证件"},
            "not a dict",
            # An invalid category — should fall back gracefully.
            {"name": "雨伞", "category": "雨具", "icon": "☂️"},
        ]
    }

    async def fake_chat_json(messages, **kwargs):
        return fake_response

    monkeypatch.setattr(llm, "chat_json", fake_chat_json)

    trip = models.Trip(
        id="t1", destination="东京",
        start_date="2025-11-10", end_date="2025-11-14",
        purpose="旅游", notes=None, art_style="clay",
        image_status="pending", items=[],
        created_at="2025-01-01 00:00:00", updated_at="2025-01-01 00:00:00",
    )
    items = await gen.generate_checklist(trip, include_memory=False)
    names = [i.name for i in items]

    assert "身份证" in names
    assert "充电宝" in names
    assert "T恤" in names
    assert "牙刷" in names
    assert "雨伞" in names
    # 7 valid - 0 dups = 5
    assert len(items) == 5
    # Sorted by category rank: 证件 → 电子 → 衣物 → 洗漱 → 其他 (雨伞 fallback)
    assert names[0] == "身份证"
    assert names[1] == "充电宝"
    assert names[2] == "T恤"
    assert names[3] == "牙刷"
    assert names[4] == "雨伞"
    assert items[-1].category == "其他"
    # sort_order assigned 10, 20, ...
    assert [i.sort_order for i in items] == [10, 20, 30, 40, 50]
    # source labelled
    assert all(i.source == "ai" for i in items)


@pytest.mark.asyncio
async def test_generate_checklist_memory_wins(env, monkeypatch):
    models = env("app.models")
    gen = env("app.services.checklist_gen")
    llm = env("app.services.llm_client")

    async def fake_chat_json(messages, **kwargs):
        return {"items": [
            {"name": "身份证", "category": "证件", "icon": "🪪"},
            {"name": "T恤", "category": "衣物", "icon": "👕"},
        ]}
    monkeypatch.setattr(llm, "chat_json", fake_chat_json)

    # Simulate memory_service injecting an auto-include 身份证.
    fake_mem = type("M", (), {})()
    def fake_list_auto():
        return [
            models.MemoryItem(
                id="m1", name="身份证", category="证件", icon="🪪",
                note="memory note", auto_include=True, frequency=5,
                created_at="x", updated_at="x",
            )
        ]
    fake_mem.list_auto_include_items = fake_list_auto
    monkeypatch.setitem(sys.modules, "app.services.memory_service", fake_mem)

    trip = models.Trip(
        id="t1", destination="东京", purpose="旅游", art_style="clay",
        image_status="pending", items=[],
        created_at="x", updated_at="x",
    )
    items = await gen.generate_checklist(trip, include_memory=True)
    by_name = {i.name: i for i in items}
    assert "身份证" in by_name
    assert "T恤" in by_name
    # memory wins → source should be 'memory', and note carried over
    assert by_name["身份证"].source == "memory"
    assert by_name["身份证"].note == "memory note"
    assert by_name["T恤"].source == "ai"
    # No dupes
    assert len(items) == 2
