"""LLM-driven generator for the per-trip checklist.

Produces a list of `ItemCreate`s ready to be passed to
`trip_service.replace_items`. Persistence is the caller's job so this module
stays easy to unit-test in isolation.
"""
from __future__ import annotations

import logging
from typing import Any

from ..models import ItemCreate, Trip
from ..prompts.checklist import CATEGORIES, build_messages
from . import llm_client

log = logging.getLogger(__name__)

_DEFAULT_ICON_BY_CATEGORY: dict[str, str] = {
    "证件": "🪪",
    "电子": "🔌",
    "衣物": "👕",
    "洗漱": "🧴",
    "药品": "💊",
    "财物": "💳",
    "其他": "🎒",
}

# Implicit ordering used when the model returns items out of order.
_CATEGORY_RANK: dict[str, int] = {c: i for i, c in enumerate(CATEGORIES)}


def _coerce_item(raw: Any) -> ItemCreate | None:
    """Normalise one model-emitted entry into a clean `ItemCreate` (AI source).

    Returns `None` when the entry is unsalvageable.
    """
    if not isinstance(raw, dict):
        return None

    name = (raw.get("name") or "").strip()
    if not name:
        return None

    category = (raw.get("category") or "").strip()
    if category not in CATEGORIES:
        # Try to remap by keyword; fall back to 其他.
        guess = category
        category = "其他"
        for cat in CATEGORIES:
            if cat and cat in guess:
                category = cat
                break

    icon = (raw.get("icon") or "").strip() or _DEFAULT_ICON_BY_CATEGORY[category]
    # Trim icons to one grapheme-ish chunk (the model occasionally appends
    # text like "🪪身份证" — keep first non-space token).
    icon = icon.split()[0] if icon else icon

    note = raw.get("note")
    if isinstance(note, str):
        note = note.strip() or None
    elif note is not None:
        note = str(note)

    quantity = raw.get("quantity")
    if isinstance(quantity, (int, float)):
        quantity = str(quantity)
    elif isinstance(quantity, str):
        quantity = quantity.strip() or None

    return ItemCreate(
        name=name,
        category=category,
        icon=icon,
        note=note,
        quantity=quantity,
        source="ai",
    )


def _memory_to_item(mem: Any) -> ItemCreate | None:
    """Convert a `MemoryItem` (or dict from memory_service) into ItemCreate."""
    if mem is None:
        return None
    if hasattr(mem, "model_dump"):
        data = mem.model_dump()
    elif isinstance(mem, dict):
        data = mem
    else:
        return None

    name = (data.get("name") or "").strip()
    if not name:
        return None

    return ItemCreate(
        name=name,
        category=data.get("category") or "其他",
        icon=data.get("icon") or _DEFAULT_ICON_BY_CATEGORY.get(
            data.get("category") or "其他", "🎒"
        ),
        note=data.get("note"),
        quantity=None,
        source="memory",
    )


def _load_memory_items() -> list[ItemCreate]:
    """Pull `auto_include` memory items via the memory_service (if landed).

    Wrapped so that this module works even before the memory teammate's
    code lands — we simply return [] and log a debug message.
    """
    try:
        from . import memory_service  # type: ignore  # local import on purpose
    except ImportError:
        log.debug("memory_service not yet available; skipping auto-include")
        return []

    fn = getattr(memory_service, "list_auto_include_items", None)
    if fn is None:
        log.debug("memory_service has no list_auto_include_items yet")
        return []

    try:
        rows = fn() or []
    except Exception as exc:  # noqa: BLE001 — never break trip creation
        log.warning("memory_service.list_auto_include_items failed: %s", exc)
        return []

    converted = [_memory_to_item(m) for m in rows]
    return [c for c in converted if c is not None]


async def generate_checklist(
    trip: Trip,
    *,
    include_memory: bool = True,
    extra_instructions: str | None = None,
) -> list[ItemCreate]:
    """Ask the LLM for a packing list and merge in long-term memory items.

    Returns an ordered list of `ItemCreate` instances — memory items first
    (so they "win" deduplication), then AI items in the order the model
    suggested. The caller is responsible for persisting via
    `trip_service.replace_items`.
    """
    messages = build_messages(trip, extra_instructions=extra_instructions)
    log.info("generate_checklist: calling LLM for trip %s (%s)",
             trip.id, trip.destination)

    try:
        raw = await llm_client.chat_json(messages)
    except Exception as exc:
        log.exception("LLM call failed for trip %s: %s", trip.id, exc)
        raise

    # Accept either `{"items": [...]}` or a bare list (some models drift).
    if isinstance(raw, dict) and isinstance(raw.get("items"), list):
        entries = raw["items"]
    elif isinstance(raw, list):
        entries = raw
    else:
        log.warning("Unexpected LLM JSON shape for trip %s: %r", trip.id, raw)
        entries = []

    ai_items: list[ItemCreate] = []
    for entry in entries:
        item = _coerce_item(entry)
        if item is not None:
            ai_items.append(item)

    # Stable sort by the canonical packing-order ranking so the UI is tidy
    # even if the model returns 洗漱 before 衣物.
    ai_items.sort(key=lambda i: _CATEGORY_RANK.get(i.category, len(CATEGORIES)))

    # Prepend memory items (they take precedence on duplicate names).
    memory_items: list[ItemCreate] = (
        _load_memory_items() if include_memory else []
    )

    merged: list[ItemCreate] = []
    seen_names: set[str] = set()
    for item in (*memory_items, *ai_items):
        key = item.name.strip().lower()
        if not key or key in seen_names:
            continue
        seen_names.add(key)
        merged.append(item)

    # Assign deterministic sort_orders 10, 20, 30, ...
    for idx, item in enumerate(merged):
        item.sort_order = (idx + 1) * 10

    log.info(
        "generate_checklist: %d AI + %d memory → %d unique items for trip %s",
        len(ai_items),
        len(memory_items),
        len(merged),
        trip.id,
    )
    return merged
