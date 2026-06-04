"""Trip lifecycle endpoints.

Thin orchestration layer — all the heavy lifting lives in
`services/trip_service.py` and `services/checklist_gen.py`.
"""
from __future__ import annotations

import asyncio
import logging

from fastapi import APIRouter, HTTPException

from ..models import GeneratePayload, Trip, TripCreate, TripUpdate
from ..services import checklist_gen, trip_service

log = logging.getLogger(__name__)
router = APIRouter()


# --------------------------------------------------------------------------- #
# Internal helpers
# --------------------------------------------------------------------------- #
def _kick_off_image(trip_id: str) -> None:
    """Best-effort fire-and-forget destination-image generation.

    Wrapped because `image_service` is owned by another teammate and may
    not yet exist when this router is loaded — we don't want a missing
    import to break trip creation.
    """
    try:
        from ..services import image_service  # type: ignore
    except Exception as exc:  # noqa: BLE001
        log.info("image_service unavailable (%s); skipping art generation", exc)
        return

    fn = getattr(image_service, "kick_off_image_generation", None)
    if fn is None:
        log.info("image_service.kick_off_image_generation missing; skipping")
        return

    try:
        asyncio.create_task(fn(trip_id))
    except Exception as exc:  # noqa: BLE001
        log.warning("could not schedule image generation for %s: %s",
                    trip_id, exc)


async def _regenerate(
    trip_id: str,
    *,
    include_memory: bool,
    extra_instructions: str | None,
    preserve_checked: bool,
) -> Trip:
    """Run the LLM, replace items, return the freshly-loaded trip."""
    trip = trip_service.get_trip(trip_id)

    preserve_names: set[str] | None = None
    if preserve_checked:
        preserve_names = {
            it.name.strip().lower() for it in trip.items if it.checked
        }

    try:
        items = await checklist_gen.generate_checklist(
            trip,
            include_memory=include_memory,
            extra_instructions=extra_instructions,
        )
    except Exception as exc:  # noqa: BLE001
        log.exception("checklist generation failed for trip %s", trip_id)
        raise HTTPException(
            status_code=502,
            detail=f"checklist generation failed: {exc}",
        ) from exc

    trip_service.replace_items(
        trip_id, items, preserve_checked_names=preserve_names
    )
    return trip_service.get_trip(trip_id)


# --------------------------------------------------------------------------- #
# Routes
# --------------------------------------------------------------------------- #
@router.post("", response_model=Trip)
async def create_trip(payload: TripCreate) -> Trip:
    """Create a trip, generate its AI checklist, kick off destination art."""
    trip = trip_service.create_trip(payload)

    # Synchronous LLM call so the client gets a populated trip in one round-trip.
    try:
        items = await checklist_gen.generate_checklist(trip, include_memory=True)
        trip_service.replace_items(trip.id, items)
    except Exception as exc:  # noqa: BLE001 — don't lose the trip on LLM hiccup
        log.exception("initial checklist generation failed for trip %s", trip.id)
        # We deliberately swallow here so the trip still exists; the user can
        # retry via POST /api/trips/{id}/generate. Surface a soft error note.
        # (We could also `raise HTTPException(502, ...)`; keeping the row makes
        # for a better recovery story.)

    _kick_off_image(trip.id)
    return trip_service.get_trip(trip.id)


@router.get("", response_model=list[Trip])
async def list_trips() -> list[Trip]:
    return trip_service.list_trips()


@router.get("/{trip_id}", response_model=Trip)
async def get_trip(trip_id: str) -> Trip:
    return trip_service.get_trip(trip_id)


@router.patch("/{trip_id}", response_model=Trip)
async def update_trip(trip_id: str, payload: TripUpdate) -> Trip:
    return trip_service.update_trip(trip_id, payload)


@router.delete("/{trip_id}")
async def delete_trip(trip_id: str) -> dict:
    trip_service.delete_trip(trip_id)
    return {"ok": True, "id": trip_id}


@router.post("/{trip_id}/generate", response_model=Trip)
async def generate_checklist(trip_id: str, payload: GeneratePayload) -> Trip:
    """(Re)generate the AI checklist; preserves `checked` for matching names."""
    return await _regenerate(
        trip_id,
        include_memory=payload.include_memory,
        extra_instructions=payload.extra_instructions,
        preserve_checked=True,
    )
