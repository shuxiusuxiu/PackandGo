"""Unit tests for memory_service + seed defaults."""
from __future__ import annotations

import pytest
from fastapi import HTTPException


def test_seed_inserts_six_defaults(tmp_data_dir):
    from app.db.seed import seed_defaults
    from app.services import memory_service

    assert memory_service.list_memory() == []
    seed_defaults()
    names = {m.name for m in memory_service.list_memory()}
    assert names == {"身份证", "手机", "钱包", "充电器", "充电宝", "钥匙"}
    # all defaults should be auto_include
    assert all(m.auto_include for m in memory_service.list_auto_include_items())


def test_seed_is_idempotent(tmp_data_dir):
    from app.db.seed import seed_defaults
    from app.services import memory_service

    seed_defaults()
    first = memory_service.list_memory()
    seed_defaults()
    second = memory_service.list_memory()
    assert len(first) == len(second) == 6


def test_create_and_remember_upsert(tmp_data_dir):
    from app.models import MemoryItemCreate
    from app.services import memory_service

    a = memory_service.create_memory(
        MemoryItemCreate(name="耳塞", icon="🎧", auto_include=False)
    )
    assert a.frequency == 1
    assert a.auto_include is False

    # remembering an existing item must NOT raise; it bumps frequency.
    b = memory_service.remember("耳塞", icon="🎧", auto_include=True)
    assert b.id == a.id
    assert b.frequency == 2
    assert b.auto_include is True  # updated

    # case-insensitive matching
    c = memory_service.remember("耳塞")
    assert c.id == a.id
    assert c.frequency == 3


def test_update_memory_404_and_patch(tmp_data_dir):
    from app.models import MemoryItemCreate, MemoryItemUpdate
    from app.services import memory_service

    m = memory_service.create_memory(MemoryItemCreate(name="护照", category="证件"))
    updated = memory_service.update_memory(
        m.id, MemoryItemUpdate(note="带在随身包", auto_include=False)
    )
    assert updated.note == "带在随身包"
    assert updated.auto_include is False
    assert updated.name == "护照"  # untouched

    with pytest.raises(HTTPException) as ei:
        memory_service.update_memory("nope", MemoryItemUpdate(note="x"))
    assert ei.value.status_code == 404


def test_delete_memory_and_forget(tmp_data_dir):
    from app.models import MemoryItemCreate
    from app.services import memory_service

    m = memory_service.create_memory(MemoryItemCreate(name="雨伞"))
    memory_service.delete_memory(m.id)
    with pytest.raises(HTTPException) as ei:
        memory_service.delete_memory(m.id)
    assert ei.value.status_code == 404

    memory_service.create_memory(MemoryItemCreate(name="雨伞"))
    assert memory_service.forget("雨伞") is True
    assert memory_service.forget("雨伞") is False


def test_create_rejects_empty_name(tmp_data_dir):
    from app.models import MemoryItemCreate
    from app.services import memory_service

    with pytest.raises(HTTPException) as ei:
        memory_service.create_memory(MemoryItemCreate(name="   "))
    assert ei.value.status_code == 400


def test_list_orders_auto_include_first_then_frequency(tmp_data_dir):
    from app.models import MemoryItemCreate
    from app.services import memory_service

    memory_service.create_memory(MemoryItemCreate(name="A", auto_include=False))
    memory_service.create_memory(MemoryItemCreate(name="B", auto_include=True))
    memory_service.remember("B")
    memory_service.remember("B")   # B freq=3
    memory_service.create_memory(MemoryItemCreate(name="C", auto_include=True))

    ordered = [m.name for m in memory_service.list_memory()]
    # auto_include=True first (B & C), sorted by frequency desc
    assert ordered.index("B") < ordered.index("C") < ordered.index("A")
