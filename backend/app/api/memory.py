"""Long-term memory endpoints (stub)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import MemoryItem, MemoryItemCreate, MemoryItemUpdate

router = APIRouter()


@router.get("", response_model=list[MemoryItem])
async def list_memory() -> list[MemoryItem]:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.post("", response_model=MemoryItem)
async def create_memory(payload: MemoryItemCreate) -> MemoryItem:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.patch("/{memory_id}", response_model=MemoryItem)
async def update_memory(memory_id: str, payload: MemoryItemUpdate) -> MemoryItem:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.delete("/{memory_id}")
async def delete_memory(memory_id: str) -> dict:
    raise HTTPException(status_code=501, detail="not implemented yet")
