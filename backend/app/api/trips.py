"""Trip lifecycle endpoints (stub — full implementation in Phase 3)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import Trip, TripCreate, TripUpdate, GeneratePayload

router = APIRouter()


@router.post("", response_model=Trip)
async def create_trip(payload: TripCreate) -> Trip:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.get("", response_model=list[Trip])
async def list_trips() -> list[Trip]:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.get("/{trip_id}", response_model=Trip)
async def get_trip(trip_id: str) -> Trip:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.patch("/{trip_id}", response_model=Trip)
async def update_trip(trip_id: str, payload: TripUpdate) -> Trip:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.delete("/{trip_id}")
async def delete_trip(trip_id: str) -> dict:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.post("/{trip_id}/generate", response_model=Trip)
async def generate_checklist(trip_id: str, payload: GeneratePayload) -> Trip:
    """(Re)generate the AI checklist for this trip."""
    raise HTTPException(status_code=501, detail="not implemented yet")
