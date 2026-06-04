"""Long-term memory endpoints."""
from __future__ import annotations

from fastapi import APIRouter

from ..models import MemoryItem, MemoryItemCreate, MemoryItemUpdate
from ..services import memory_service

router = APIRouter()


@router.get("", response_model=list[MemoryItem])
async def list_memory() -> list[MemoryItem]:
    return memory_service.list_memory()


@router.post("", response_model=MemoryItem)
async def create_memory(payload: MemoryItemCreate) -> MemoryItem:
    return memory_service.create_memory(payload)


@router.patch("/{memory_id}", response_model=MemoryItem)
async def update_memory(memory_id: str, payload: MemoryItemUpdate) -> MemoryItem:
    return memory_service.update_memory(memory_id, payload)


@router.delete("/{memory_id}")
async def delete_memory(memory_id: str) -> dict:
    memory_service.delete_memory(memory_id)
    return {"ok": True}
