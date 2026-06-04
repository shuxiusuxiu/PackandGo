"""Unit tests for image_service (prompt building + DB-state machine).

The real image API is exercised separately in `test_live_apis.py`.

Tests that mutate trip rows depend on `app.services.trip_service`, which is
owned by the other backend teammate. When absent we skip those — the prompt
builder + 404 path are self-contained and always run.
"""
from __future__ import annotations

import asyncio
import importlib.util

import pytest

_HAS_TRIPS = importlib.util.find_spec("app.services.trip_service") is not None
_needs_trips = pytest.mark.skipif(
    not _HAS_TRIPS,
    reason="trip_service is owned by another teammate; merge first to run",
)


def test_build_prompt_includes_style_and_landmark(tmp_data_dir):
    from app.models import Trip
    from app.services.image_service import build_image_prompt

    trip = Trip(
        id="t", destination="东京", art_style="clay",
        created_at="x", updated_at="x", image_status="pending",
    )
    p = build_image_prompt(trip)
    assert "claymation" in p.lower()
    assert "tokyo tower" in p.lower()
    assert "no text" in p.lower()
    assert "no watermark" in p.lower()

    # Different style still works.
    trip.art_style = "lego"
    p2 = build_image_prompt(trip)
    assert "lego" in p2.lower()


def test_build_prompt_unknown_destination_fallback(tmp_data_dir):
    from app.models import Trip
    from app.services.image_service import build_image_prompt

    trip = Trip(
        id="t", destination="某某小镇", art_style="anime",
        created_at="x", updated_at="x", image_status="pending",
    )
    p = build_image_prompt(trip)
    assert "某某小镇" in p
    assert "ghibli" in p.lower() or "anime" in p.lower()


def test_kick_off_404_when_trip_missing(tmp_data_dir):
    from fastapi import HTTPException
    from app.services import image_service

    with pytest.raises(HTTPException) as ei:
        asyncio.run(image_service.kick_off_image_generation("nope"))
    assert ei.value.status_code == 404


@_needs_trips
def test_kick_off_idempotent_when_ready(tmp_data_dir, monkeypatch):
    """If status is already 'ready', the API should not invoke the LLM."""
    from app.models import TripCreate
    from app.services import image_service, llm_client, trip_service

    trip = trip_service.create_trip(TripCreate(destination="北京"))
    image_service._set_image_status(trip.id, status="ready", url="/static/images/x.png")

    called = {"n": 0}

    async def fake_gen(prompt, **kw):
        called["n"] += 1
        return b"\x89PNG"

    monkeypatch.setattr(llm_client, "generate_image", fake_gen)
    asyncio.run(image_service.kick_off_image_generation(trip.id))
    assert called["n"] == 0


@_needs_trips
def test_kick_off_writes_png_and_marks_ready(tmp_data_dir, monkeypatch):
    """End-to-end with the LLM stubbed: state machine works + file written."""
    from app.models import TripCreate
    from app.services import image_service, llm_client, trip_service

    # 1×1 transparent PNG bytes
    fake_png = bytes.fromhex(
        "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4"
        "890000000d49444154789c6300010000000500010d0a2db40000000049454e44ae426082"
    )

    async def fake_gen(prompt, **kw):
        return fake_png

    monkeypatch.setattr(llm_client, "generate_image", fake_gen)

    trip = trip_service.create_trip(TripCreate(destination="京都", art_style="anime"))

    async def run():
        await image_service.kick_off_image_generation(trip.id)
        # the task is fire-and-forget; wait for it to finish
        task = image_service._inflight.get(trip.id)
        if task is not None:
            await task

    asyncio.run(run())

    refreshed = trip_service.get_trip(trip.id)
    assert refreshed.image_status == "ready"
    assert refreshed.image_url == f"/static/images/{trip.id}.png"
    out_file = tmp_data_dir / "images" / f"{trip.id}.png"
    assert out_file.exists()
    assert out_file.read_bytes() == fake_png


@_needs_trips
def test_kick_off_marks_error_on_failure(tmp_data_dir, monkeypatch):
    from app.models import TripCreate
    from app.services import image_service, llm_client, trip_service

    async def boom(prompt, **kw):
        raise llm_client.LLMError("network down")

    monkeypatch.setattr(llm_client, "generate_image", boom)
    trip = trip_service.create_trip(TripCreate(destination="X"))

    async def run():
        await image_service.kick_off_image_generation(trip.id)
        task = image_service._inflight.get(trip.id)
        if task is not None:
            await task

    asyncio.run(run())
    refreshed = trip_service.get_trip(trip.id)
    assert refreshed.image_status == "error"


@_needs_trips
def test_kick_off_concurrent_calls_only_run_once(tmp_data_dir, monkeypatch):
    from app.models import TripCreate
    from app.services import image_service, llm_client, trip_service

    invocations = {"n": 0}

    async def slow_gen(prompt, **kw):
        invocations["n"] += 1
        await asyncio.sleep(0.05)
        return b"\x89PNG"

    monkeypatch.setattr(llm_client, "generate_image", slow_gen)
    trip = trip_service.create_trip(TripCreate(destination="Y"))

    async def run():
        # fire 3 calls — only the first should actually generate
        await asyncio.gather(
            image_service.kick_off_image_generation(trip.id),
            image_service.kick_off_image_generation(trip.id),
            image_service.kick_off_image_generation(trip.id),
        )
        await image_service._inflight[trip.id]

    asyncio.run(run())
    assert invocations["n"] == 1
