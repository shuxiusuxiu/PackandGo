"""Checklist-item endpoints — pure delegation to `trip_service`."""
from __future__ import annotations

from fastapi import APIRouter

from ..models import Item, ItemCreate, ItemUpdate
from ..services import trip_service

router = APIRouter()


@router.post("/{trip_id}", response_model=Item)
async def add_item(trip_id: str, payload: ItemCreate) -> Item:
    return trip_service.add_item(trip_id, payload)


@router.patch("/{trip_id}/{item_id}", response_model=Item)
async def update_item(trip_id: str, item_id: str, payload: ItemUpdate) -> Item:
    return trip_service.update_item(trip_id, item_id, payload)


@router.delete("/{trip_id}/{item_id}")
async def delete_item(trip_id: str, item_id: str) -> dict:
    trip_service.delete_item(trip_id, item_id)
    return {"ok": True, "id": item_id}


@router.post("/{trip_id}/{item_id}/toggle", response_model=Item)
async def toggle_item(trip_id: str, item_id: str) -> Item:
    """Toggle the `checked` flag — the workhorse called from the UI."""
    return trip_service.toggle_item(trip_id, item_id)
