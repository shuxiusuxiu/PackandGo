"""Destination image generation endpoints (stub)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import Trip

router = APIRouter()


@router.post("/{trip_id}/generate", response_model=Trip)
async def generate_destination_image(trip_id: str) -> Trip:
    """Trigger generation. Idempotent — returns the trip with image_url filled in."""
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.get("/{trip_id}/status", response_model=Trip)
async def image_status(trip_id: str) -> Trip:
    raise HTTPException(status_code=501, detail="not implemented yet")
