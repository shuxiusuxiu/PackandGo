"""Unit tests for the natural-language agent.

We don't hit the real LLM here — instead we stub `llm_client.chat_json` so the
tests are deterministic and fast. A live-API test exists separately as
`test_live_apis.py` (gated by `LIVE_API=1`).

These tests depend on `app.services.trip_service`, which is owned by the
other backend teammate. When it's not yet present in this worktree we skip
the whole module so the suite stays green in isolation.
"""
from __future__ import annotations

import json
from typing import Any

import pytest

pytest.importorskip(
    "app.services.trip_service",
    reason="trip_service is owned by another teammate; merge first to run",
)


@pytest.fixture
def seeded_trip(tmp_data_dir):
    """Create one trip with two starter items and return its id."""
    from app.models import ItemCreate, TripCreate
    from app.services import trip_service

    trip = trip_service.create_trip(TripCreate(destination="东京", purpose="旅游"))
    trip_service.add_item(trip.id, ItemCreate(name="身份证", category="证件", icon="🪪"))
    trip_service.add_item(trip.id, ItemCreate(name="充电器", category="电子", icon="🔌"))
    return trip.id


@pytest.fixture
def stub_llm(monkeypatch):
    """Returns a setter: stub_llm({...}) installs that plan as the next reply."""
    from app.services import nl_agent

    state: dict[str, Any] = {"plan": {"reply": "", "actions": []}}

    async def fake_chat_json(messages, **kw):
        return state["plan"]

    monkeypatch.setattr(nl_agent.llm_client, "chat_json", fake_chat_json)

    def setter(plan: dict[str, Any]) -> None:
        state["plan"] = plan

    return setter


@pytest.mark.asyncio
async def test_add_two_items(seeded_trip, stub_llm):
    from app.services import nl_agent, trip_service

    stub_llm({
        "reply": "好嘞，加上啦 ☂️🕶️",
        "actions": [
            {"tool": "add_item", "args": {"name": "雨伞", "category": "其他", "icon": "☂️"}},
            {"tool": "add_item", "args": {"name": "墨镜", "category": "其他", "icon": "🕶️"}},
        ],
    })
    resp = await nl_agent.handle_chat(seeded_trip, "加把雨伞和墨镜")
    assert resp.reply.role == "assistant"
    assert resp.reply.content.strip() != ""
    assert len(resp.actions) == 2
    assert {a.tool for a in resp.actions} == {"add_item"}
    names = {i.name for i in resp.items}
    assert {"雨伞", "墨镜"}.issubset(names)
    # history persisted (user + assistant)
    hist = nl_agent.list_history(seeded_trip)
    assert len(hist) == 2
    assert hist[0].role == "user"
    assert hist[1].role == "assistant"
    assert len(hist[1].actions) == 2


@pytest.mark.asyncio
async def test_check_and_remove_by_name(seeded_trip, stub_llm):
    from app.services import nl_agent

    stub_llm({
        "reply": "ok",
        "actions": [
            {"tool": "check_item", "args": {"item_id_or_name": "充电器"}},
            {"tool": "remove_item", "args": {"item_id_or_name": "身份证"}},
        ],
    })
    resp = await nl_agent.handle_chat(seeded_trip, "充电器我装好了，身份证去掉")
    names = {i.name: i.checked for i in resp.items}
    assert "身份证" not in names
    assert names["充电器"] is True


@pytest.mark.asyncio
async def test_unknown_item_does_not_raise(seeded_trip, stub_llm):
    from app.services import nl_agent

    stub_llm({
        "reply": "好的",
        "actions": [{"tool": "remove_item", "args": {"item_id_or_name": "潜水镜"}}],
    })
    resp = await nl_agent.handle_chat(seeded_trip, "把潜水镜去掉")
    # graceful note appended
    assert "潜水镜" in resp.reply.content
    assert resp.actions[0].result.startswith("未匹配")


@pytest.mark.asyncio
async def test_save_to_memory(seeded_trip, stub_llm):
    from app.services import memory_service, nl_agent

    stub_llm({
        "reply": "记下了 👂",
        "actions": [
            {"tool": "save_to_memory",
             "args": {"name": "耳塞", "icon": "🎧", "auto_include": True}},
        ],
    })
    await nl_agent.handle_chat(seeded_trip, "以后每次都帮我带耳塞")
    assert "耳塞" in {m.name for m in memory_service.list_memory()}


@pytest.mark.asyncio
async def test_duplicate_add_no_op(seeded_trip, stub_llm):
    from app.services import nl_agent

    stub_llm({
        "reply": "",
        "actions": [
            {"tool": "add_item", "args": {"name": "充电器", "category": "电子"}},
        ],
    })
    resp = await nl_agent.handle_chat(seeded_trip, "加个充电器")
    # still only one 充电器
    assert sum(1 for i in resp.items if i.name == "充电器") == 1
    assert "已存在" in resp.actions[0].result


@pytest.mark.asyncio
async def test_no_op(seeded_trip, stub_llm):
    from app.services import nl_agent

    stub_llm({"reply": "好的！", "actions": [{"tool": "no_op", "args": {}}]})
    resp = await nl_agent.handle_chat(seeded_trip, "你好")
    assert resp.reply.content == "好的！"
    assert resp.actions[0].tool == "no_op"


@pytest.mark.asyncio
async def test_empty_message_400(seeded_trip, stub_llm):
    from fastapi import HTTPException
    from app.services import nl_agent

    with pytest.raises(HTTPException) as ei:
        await nl_agent.handle_chat(seeded_trip, "   ")
    assert ei.value.status_code == 400


@pytest.mark.asyncio
async def test_404_on_missing_trip(stub_llm, tmp_data_dir):
    from fastapi import HTTPException
    from app.services import nl_agent

    with pytest.raises(HTTPException) as ei:
        await nl_agent.handle_chat("not-a-real-id", "hi")
    assert ei.value.status_code == 404


def test_resolve_item_exact_then_contains():
    from app.models import Item
    from app.services.nl_agent import _resolve_item

    def mk(name):
        return Item(
            id=name, trip_id="t", name=name, category="其他",
            created_at="x", updated_at="x",
        )

    items = [mk("雨伞"), mk("折叠雨伞")]
    # exact wins
    found, cands = _resolve_item(items, "雨伞")
    assert found and found.name == "雨伞"
    # ambiguous contains → None + candidates list
    found, cands = _resolve_item(items, "雨")
    assert found is None and len(cands) == 2
