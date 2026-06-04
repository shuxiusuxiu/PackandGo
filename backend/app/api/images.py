"""Destination image generation endpoints."""
from __future__ import annotations

from fastapi import APIRouter

from ..models import Trip
from ..services import image_service

router = APIRouter()


@router.post("/{trip_id}/generate", response_model=Trip)
async def generate_destination_image(trip_id: str) -> Trip:
    """Trigger background generation. Returns the trip immediately so the UI
    can begin polling /status. Idempotent — calling while a generation is
    already in-flight is a no-op."""
    from ..services import trip_service  # lazy: owned by another teammate

    await image_service.kick_off_image_generation(trip_id)
    return trip_service.get_trip(trip_id)


@router.get("/{trip_id}/status", response_model=Trip)
async def image_status(trip_id: str) -> Trip:
    from ..services import trip_service  # lazy

    return trip_service.get_trip(trip_id)
