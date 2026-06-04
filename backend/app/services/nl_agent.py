"""Natural-language agent for chat-style checklist CRUD.

Pipeline (see `.harness/protocols/be-memory-agent-images.md` §2):
  1. Load recent chat history for this trip
  2. Snapshot current items
  3. Ask the LLM (`llm_client.chat_json`) for `{reply, actions}`
  4. Execute each tool against `trip_service` / `memory_service`
  5. Persist user msg + assistant reply (with actions_json)
  6. Return ChatResponse (reply, actions, latest items)
"""
from __future__ import annotations

import json
import logging
import uuid
from typing import Any, Optional

from fastapi import HTTPException

from ..db import get_conn, row_to_dict
from ..models import (
    AgentAction,
    ChatMessage,
    ChatResponse,
    Item,
    ItemCreate,
    ItemUpdate,
)
from ..prompts.agent import (
    AGENT_SYSTEM_PROMPT,
    RETRY_SYSTEM_PROMPT,
    build_snapshot_message,
)
from . import llm_client, memory_service

log = logging.getLogger(__name__)


# --------------------------------------------------------------------------- #
# Chat history persistence
# --------------------------------------------------------------------------- #
def _load_history(trip_id: str, limit: int) -> list[ChatMessage]:
    """Return the most-recent `limit` messages in chronological order."""
    with get_conn() as conn:
        # rowid is auto-incremented & monotonic — guarantees deterministic
        # ordering even when two messages share a second-precision timestamp.
        rows = conn.execute(
            "SELECT id, role, content, actions_json, created_at "
            "FROM chat_messages WHERE trip_id = ? "
            "ORDER BY rowid DESC LIMIT ?",
            (trip_id, limit),
        ).fetchall()
    msgs: list[ChatMessage] = []
    for r in reversed(rows):
        d = row_to_dict(r) or {}
        actions_json = d.pop("actions_json", None)
        actions: list[AgentAction] = []
        if actions_json:
            try:
                actions = [AgentAction(**a) for a in json.loads(actions_json)]
            except Exception:
                actions = []
        msgs.append(ChatMessage(**d, actions=actions))
    return msgs


def _save_message(
    trip_id: str,
    role: str,
    content: str,
    actions: Optional[list[AgentAction]] = None,
) -> ChatMessage:
    mid = uuid.uuid4().hex
    actions_json = (
        json.dumps([a.model_dump() for a in actions], ensure_ascii=False)
        if actions
        else None
    )
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO chat_messages (id, trip_id, role, content, actions_json) "
            "VALUES (?, ?, ?, ?, ?)",
            (mid, trip_id, role, content, actions_json),
        )
        row = conn.execute(
            "SELECT id, role, content, created_at FROM chat_messages WHERE id = ?",
            (mid,),
        ).fetchone()
    d = row_to_dict(row) or {}
    return ChatMessage(**d, actions=actions or [])


def list_history(trip_id: str, limit: int = 50) -> list[ChatMessage]:
    """Public wrapper used by the GET /history endpoint."""
    return _load_history(trip_id, limit)


# --------------------------------------------------------------------------- #
# Item resolution helpers
# --------------------------------------------------------------------------- #
def _resolve_item(
    items: list[Item], identifier: str
) -> tuple[Optional[Item], list[Item]]:
    """Find the item matching `identifier` (id or name, case-insensitive).

    Returns (best, candidates). If exactly one candidate, best == candidates[0].
    If multiple, best is None (caller should ask for disambiguation).
    """
    ident = (identifier or "").strip()
    if not ident:
        return None, []

    # 1) exact id
    for it in items:
        if it.id == ident:
            return it, [it]

    needle = ident.lower()
    # 2) exact-name (case-insensitive) wins, even if a contains-match also matches
    exacts = [it for it in items if it.name.lower() == needle]
    if len(exacts) == 1:
        return exacts[0], exacts
    if len(exacts) > 1:
        return None, exacts

    # 3) contains-match
    contains = [
        it for it in items
        if needle in it.name.lower() or it.name.lower() in needle
    ]
    if len(contains) == 1:
        return contains[0], contains
    return None, contains


# --------------------------------------------------------------------------- #
# Tool dispatch
# --------------------------------------------------------------------------- #
def _execute_action(
    trip_id: str,
    tool: str,
    args: dict[str, Any],
    items_snapshot: list[Item],
    notes: list[str],
) -> tuple[AgentAction, list[Item]]:
    """Execute one tool call, return the (action, refreshed snapshot)."""
    from . import trip_service  # lazy import: owned by another teammate

    result_msg = ""

    try:
        if tool == "add_item":
            name = (args.get("name") or "").strip()
            if not name:
                result_msg = "缺少 name"
            else:
                # don't duplicate
                existing, _ = _resolve_item(items_snapshot, name)
                if existing is not None and existing.name.lower() == name.lower():
                    # bump quantity if provided, else no-op
                    qty = args.get("quantity")
                    if qty:
                        trip_service.update_item(
                            trip_id, existing.id, ItemUpdate(quantity=str(qty))
                        )
                        result_msg = f"更新数量：{name} → {qty}"
                    else:
                        result_msg = f"已存在：{name}（跳过）"
                else:
                    payload = ItemCreate(
                        name=name,
                        category=args.get("category") or "其他",
                        icon=args.get("icon"),
                        note=args.get("note"),
                        quantity=(str(args["quantity"]) if args.get("quantity") else None),
                        source="user",
                    )
                    trip_service.add_item(trip_id, payload)
                    result_msg = f"已添加：{name}"

        elif tool == "update_item":
            ident = args.get("item_id_or_name") or args.get("name_or_id") or args.get("id") or args.get("name")
            item, candidates = _resolve_item(items_snapshot, ident or "")
            if item is None:
                if len(candidates) > 1:
                    notes.append(
                        f"`{ident}` 对应多项（{', '.join(c.name for c in candidates)}），请说得更具体一些。"
                    )
                else:
                    notes.append(f"没找到 `{ident}`，要不要换个名字？")
                result_msg = f"未匹配：{ident}"
            else:
                patch = ItemUpdate(
                    name=args.get("name") if args.get("name") and args.get("name") != ident else None,
                    category=args.get("category"),
                    icon=args.get("icon"),
                    note=args.get("note"),
                    quantity=(str(args["quantity"]) if args.get("quantity") else None),
                )
                trip_service.update_item(trip_id, item.id, patch)
                result_msg = f"已更新：{item.name}"

        elif tool == "remove_item":
            ident = args.get("item_id_or_name") or args.get("name") or args.get("id")
            item, candidates = _resolve_item(items_snapshot, ident or "")
            if item is None:
                if len(candidates) > 1:
                    notes.append(
                        f"`{ident}` 对应多项（{', '.join(c.name for c in candidates)}），请说得更具体一些。"
                    )
                else:
                    notes.append(f"没找到 `{ident}`，没法删除。")
                result_msg = f"未匹配：{ident}"
            else:
                trip_service.delete_item(trip_id, item.id)
                result_msg = f"已删除：{item.name}"

        elif tool in ("check_item", "uncheck_item"):
            ident = args.get("item_id_or_name") or args.get("name") or args.get("id")
            item, candidates = _resolve_item(items_snapshot, ident or "")
            if item is None:
                if len(candidates) > 1:
                    notes.append(
                        f"`{ident}` 对应多项，请说得更具体一些。"
                    )
                else:
                    notes.append(f"没找到 `{ident}`。")
                result_msg = f"未匹配：{ident}"
            else:
                want = tool == "check_item"
                if item.checked != want:
                    trip_service.update_item(
                        trip_id, item.id, ItemUpdate(checked=want)
                    )
                result_msg = f"{'✓' if want else '○'} {item.name}"

        elif tool == "save_to_memory":
            name = (args.get("name") or "").strip()
            if not name:
                result_msg = "缺少 name"
            else:
                memory_service.remember(
                    name,
                    category=args.get("category") or "其他",
                    icon=args.get("icon"),
                    note=args.get("note"),
                    auto_include=bool(args.get("auto_include", True)),
                )
                result_msg = f"已记到记忆里：{name}"

        elif tool == "remove_from_memory":
            name = (args.get("name") or "").strip()
            removed = memory_service.forget(name) if name else False
            result_msg = (
                f"已从记忆里删除：{name}" if removed else f"记忆里没有：{name}"
            )

        elif tool == "no_op":
            result_msg = "（仅对话）"

        else:
            result_msg = f"未知工具：{tool}"
            notes.append(f"我还不会处理 `{tool}` 这个操作。")

    except HTTPException as e:
        log.warning("tool %s failed: %s", tool, e.detail)
        result_msg = f"错误：{e.detail}"
        notes.append(f"执行 `{tool}` 时出错：{e.detail}")
    except Exception as e:  # noqa: BLE001
        log.exception("tool %s crashed", tool)
        result_msg = f"错误：{e}"
        notes.append(f"执行 `{tool}` 时出错。")

    # refresh snapshot after every mutation so subsequent actions see new state
    fresh = trip_service.list_items(trip_id)
    return AgentAction(tool=tool, args=args, result=result_msg), fresh


# --------------------------------------------------------------------------- #
# LLM call
# --------------------------------------------------------------------------- #
def _history_for_llm(history: list[ChatMessage]) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    for m in history:
        out.append({"role": m.role, "content": m.content})
    return out


async def _request_plan(
    history: list[ChatMessage],
    items: list[Item],
    user_message: str,
) -> dict[str, Any]:
    snapshot_msg = build_snapshot_message(
        [
            {
                "id": it.id,
                "name": it.name,
                "category": it.category,
                "icon": it.icon,
                "checked": it.checked,
            }
            for it in items
        ]
    )

    messages = [
        {"role": "system", "content": AGENT_SYSTEM_PROMPT},
        {"role": "system", "content": snapshot_msg},
        *_history_for_llm(history),
        {"role": "user", "content": user_message},
    ]
    try:
        raw = await llm_client.chat_json(messages, temperature=0.3)
    except llm_client.LLMError as e:
        log.warning("first agent call failed (%s) — retrying with stricter prompt", e)
        messages_retry = [
            {"role": "system", "content": AGENT_SYSTEM_PROMPT},
            {"role": "system", "content": snapshot_msg},
            *_history_for_llm(history),
            {"role": "user", "content": user_message},
            {"role": "system", "content": RETRY_SYSTEM_PROMPT},
        ]
        raw = await llm_client.chat_json(messages_retry, temperature=0.1)

    if not isinstance(raw, dict):
        raise llm_client.LLMError(f"agent did not return a JSON object: {raw!r}")
    return raw


# --------------------------------------------------------------------------- #
# Public entry-point
# --------------------------------------------------------------------------- #
async def handle_chat(
    trip_id: str,
    user_message: str,
    history_limit: int = 8,
) -> ChatResponse:
    user_message = (user_message or "").strip()
    if not user_message:
        raise HTTPException(status_code=400, detail="message must not be empty")

    from . import trip_service  # lazy import — sibling teammate's module

    # Verify trip exists (raises 404 if not)
    trip_service.get_trip(trip_id)

    history = _load_history(trip_id, history_limit)
    items = trip_service.list_items(trip_id)

    plan = await _request_plan(history, items, user_message)

    reply_text = str(plan.get("reply") or "").strip() or "好的。"
    raw_actions = plan.get("actions") or []
    if not isinstance(raw_actions, list):
        raw_actions = []

    executed: list[AgentAction] = []
    notes: list[str] = []
    snapshot = items
    for entry in raw_actions:
        if not isinstance(entry, dict):
            continue
        tool = str(entry.get("tool") or "no_op")
        args = entry.get("args") or {}
        if not isinstance(args, dict):
            args = {}
        action, snapshot = _execute_action(trip_id, tool, args, snapshot, notes)
        executed.append(action)

    if notes:
        reply_text = reply_text + "\n\n" + "\n".join(notes)

    # Persist user + assistant
    _save_message(trip_id, "user", user_message)
    reply_msg = _save_message(trip_id, "assistant", reply_text, executed)

    final_items = trip_service.list_items(trip_id)
    return ChatResponse(reply=reply_msg, actions=executed, items=final_items)
