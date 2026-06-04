"""Live-API smoke tests — exercise the real LLM and image endpoints.

Skipped by default (network + costs money/time). Run with:

    LIVE_API=1 pytest tests/test_live_apis.py -v -s
"""
from __future__ import annotations

import asyncio
import importlib.util
import os

import pytest

LIVE = os.getenv("LIVE_API") == "1"
_HAS_TRIPS = importlib.util.find_spec("app.services.trip_service") is not None

pytestmark = pytest.mark.skipif(
    not (LIVE and _HAS_TRIPS),
    reason="needs LIVE_API=1 AND trip_service merged",
)


def test_live_agent_chinese_reply_and_two_items(tmp_data_dir):
    from app.models import TripCreate
    from app.services import nl_agent, trip_service

    trip = trip_service.create_trip(TripCreate(destination="东京", purpose="旅游"))
    resp = asyncio.run(nl_agent.handle_chat(trip.id, "加把雨伞和墨镜"))

    # Replied in (at least mostly) Chinese
    chinese_chars = sum(1 for c in resp.reply.content if "\u4e00" <= c <= "\u9fff")
    assert chinese_chars >= 4, f"reply not Chinese: {resp.reply.content!r}"
    # Two items added
    names = {i.name for i in resp.items}
    assert "雨伞" in names
    assert "墨镜" in names


def test_live_image_generation_writes_png(tmp_data_dir):
    from app.models import TripCreate
    from app.services import image_service, trip_service

    trip = trip_service.create_trip(
        TripCreate(destination="京都", art_style="clay")
    )

    async def run():
        await image_service.kick_off_image_generation(trip.id)
        # Wait for background task
        task = image_service._inflight.get(trip.id)
        if task is not None:
            await asyncio.wait_for(task, timeout=180)

    asyncio.run(run())

    final = trip_service.get_trip(trip.id)
    assert final.image_status == "ready", (
        f"image_status={final.image_status} url={final.image_url}"
    )
    png_path = tmp_data_dir / "images" / f"{trip.id}.png"
    assert png_path.exists()
    assert png_path.stat().st_size > 1000  # not an empty placeholder
    # PNG magic bytes
    assert png_path.read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
