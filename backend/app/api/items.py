"""Checklist item endpoints (stub)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import Item, ItemCreate, ItemUpdate

router = APIRouter()


@router.post("/{trip_id}", response_model=Item)
async def add_item(trip_id: str, payload: ItemCreate) -> Item:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.patch("/{trip_id}/{item_id}", response_model=Item)
async def update_item(trip_id: str, item_id: str, payload: ItemUpdate) -> Item:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.delete("/{trip_id}/{item_id}")
async def delete_item(trip_id: str, item_id: str) -> dict:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.post("/{trip_id}/{item_id}/toggle", response_model=Item)
async def toggle_item(trip_id: str, item_id: str) -> Item:
    """Toggle the `checked` flag — the workhorse called from the UI."""
    raise HTTPException(status_code=501, detail="not implemented yet")
