"""Destination art generation.

Kicks off `llm_client.generate_image` and persists the PNG to
`backend/data/images/<trip_id>.png`. The POST endpoint returns immediately so
the UI can poll `/api/images/{id}/status`.
"""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path

from fastapi import HTTPException

from ..config import IMG_DIR
from ..db import get_conn
from ..models import Trip
from . import llm_client

log = logging.getLogger(__name__)

# In-process guard against double generation when the UI hammers POST.
_inflight: dict[str, asyncio.Task] = {}


# --------------------------------------------------------------------------- #
# Prompt building
# --------------------------------------------------------------------------- #
_STYLE_TEMPLATES: dict[str, str] = {
    "clay": (
        "tilt-shift miniature claymation diorama of {dest}, polymer clay sculpts, "
        "soft pastel palette, chunky rounded shapes, warm cinematic lighting, "
        "shallow depth of field, cute and whimsical"
    ),
    "lego": (
        "isometric LEGO brick diorama of {dest}, bright primary colors, studs "
        "visible, plastic sheen, soft toy-photography lighting, miniature scale"
    ),
    "anime": (
        "Studio-Ghibli style anime illustration of {dest}, hand-painted backgrounds, "
        "soft cel-shading, warm golden hour light, lush nature details, "
        "watercolor-tinted sky"
    ),
    "watercolor": (
        "soft watercolor painting of {dest}, loose wet-on-wet brushwork, pastel washes, "
        "subtle ink linework, paper texture, airy and dreamy"
    ),
    "pixel": (
        "16-bit pixel-art illustration of {dest}, isometric perspective, vivid limited "
        "palette, crisp outlines, retro-game aesthetic, soft dithered shadows"
    ),
}

# Best-effort landmark hints for popular destinations. Falls back to LLM knowledge.
_LANDMARKS: dict[str, str] = {
    "东京": "Tokyo Tower and Senso-ji temple gate",
    "tokyo": "Tokyo Tower and Senso-ji temple gate",
    "京都": "Kiyomizu-dera and torii gates of Fushimi Inari",
    "kyoto": "Kiyomizu-dera and torii gates of Fushimi Inari",
    "大阪": "Osaka Castle and Dotonbori canal signage",
    "osaka": "Osaka Castle and Dotonbori canal signage",
    "北京": "the Forbidden City rooftops and the Great Wall",
    "beijing": "the Forbidden City rooftops and the Great Wall",
    "上海": "the Bund skyline and Oriental Pearl Tower",
    "shanghai": "the Bund skyline and Oriental Pearl Tower",
    "成都": "giant pandas and Anshun bridge",
    "chengdu": "giant pandas and Anshun bridge",
    "巴黎": "the Eiffel Tower and Notre-Dame",
    "paris": "the Eiffel Tower and Notre-Dame",
    "纽约": "the Statue of Liberty and Manhattan skyline",
    "new york": "the Statue of Liberty and Manhattan skyline",
    "伦敦": "Big Ben and a red double-decker bus",
    "london": "Big Ben and a red double-decker bus",
    "首尔": "Gyeongbokgung palace and N Seoul Tower",
    "seoul": "Gyeongbokgung palace and N Seoul Tower",
    "曼谷": "the Grand Palace and a long-tail boat on the river",
    "bangkok": "the Grand Palace and a long-tail boat on the river",
    "香港": "Victoria Harbour skyline and a tram",
    "hong kong": "Victoria Harbour skyline and a tram",
    "三亚": "palm trees, white-sand beach and turquoise water",
    "sanya": "palm trees, white-sand beach and turquoise water",
    "西安": "the Terracotta Warriors and the Bell Tower",
    "xi'an": "the Terracotta Warriors and the Bell Tower",
    "杭州": "West Lake with Leifeng Pagoda and stone bridges",
    "hangzhou": "West Lake with Leifeng Pagoda and stone bridges",
}


def build_image_prompt(trip: Trip) -> str:
    """Render a style-aware, landmark-aware prompt. Always English (model preference)."""
    style = (trip.art_style or "clay").lower()
    template = _STYLE_TEMPLATES.get(style, _STYLE_TEMPLATES["clay"])
    dest = (trip.destination or "a beautiful travel destination").strip()
    landmark = _LANDMARKS.get(dest.lower()) or _LANDMARKS.get(dest)

    if landmark:
        dest_phrase = f"{dest}, featuring {landmark}"
    else:
        dest_phrase = dest

    base = template.format(dest=dest_phrase)
    return f"{base}, centered composition, no text, no watermark, no signature"


# --------------------------------------------------------------------------- #
# DB helpers (we only touch trip rows' image_* columns — safe to do here)
# --------------------------------------------------------------------------- #
def _set_image_status(trip_id: str, *, status: str, url: str | None = None) -> None:
    """Update only the image_* columns for a trip. Other columns untouched."""
    with get_conn() as conn:
        if url is None:
            conn.execute(
                "UPDATE trips SET image_status = ?, updated_at = datetime('now') "
                "WHERE id = ?",
                (status, trip_id),
            )
        else:
            conn.execute(
                "UPDATE trips SET image_status = ?, image_url = ?, "
                "updated_at = datetime('now') WHERE id = ?",
                (status, url, trip_id),
            )


def _current_status(trip_id: str) -> str | None:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT image_status FROM trips WHERE id = ?", (trip_id,)
        ).fetchone()
    return row["image_status"] if row else None


# --------------------------------------------------------------------------- #
# Generation flow
# --------------------------------------------------------------------------- #
async def _run_generation(trip_id: str) -> None:
    """Background task: build prompt, call image API, write PNG, update DB."""
    from . import trip_service  # lazy import

    try:
        trip = trip_service.get_trip(trip_id)
        prompt = build_image_prompt(trip)
        log.info("generating image for trip=%s style=%s prompt=%r",
                 trip_id, trip.art_style, prompt)
        png_bytes = await llm_client.generate_image(prompt)

        out_path: Path = IMG_DIR / f"{trip_id}.png"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_bytes(png_bytes)

        url = f"/static/images/{trip_id}.png"
        _set_image_status(trip_id, status="ready", url=url)
        log.info("image ready: %s (%d bytes)", out_path, len(png_bytes))
    except Exception as e:  # noqa: BLE001
        log.exception("image generation failed for trip=%s: %s", trip_id, e)
        try:
            _set_image_status(trip_id, status="error")
        except Exception:
            log.exception("failed to mark image_status=error for %s", trip_id)
    finally:
        _inflight.pop(trip_id, None)


async def kick_off_image_generation(trip_id: str) -> None:
    """Idempotent: schedule a background generation if not already in flight.

    - If status is "ready" → no-op.
    - If status is "generating" or a task is already in-flight → no-op.
    - Otherwise mark status="generating" and `asyncio.create_task` the work.
    """
    status = _current_status(trip_id)
    if status is None:
        raise HTTPException(status_code=404, detail="trip not found")
    if status in {"generating", "ready"}:
        return
    if trip_id in _inflight and not _inflight[trip_id].done():
        return

    _set_image_status(trip_id, status="generating")
    task = asyncio.create_task(_run_generation(trip_id))
    _inflight[trip_id] = task


async def regenerate(trip_id: str) -> None:
    """Force a fresh generation: clears any "ready"/"error" state first."""
    status = _current_status(trip_id)
    if status is None:
        raise HTTPException(status_code=404, detail="trip not found")
    # cancel any in-flight task
    existing = _inflight.get(trip_id)
    if existing and not existing.done():
        existing.cancel()
        _inflight.pop(trip_id, None)
    _set_image_status(trip_id, status="pending", url=None)
    await kick_off_image_generation(trip_id)
