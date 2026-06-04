"""Pydantic schemas for the long-term memory of frequently-brought items."""
from __future__ import annotations

from typing import Optional

from pydantic import BaseModel


class MemoryItemBase(BaseModel):
    name: str
    category: str = "其他"
    icon: Optional[str] = None
    note: Optional[str] = None
    auto_include: bool = True


class MemoryItemCreate(MemoryItemBase):
    pass


class MemoryItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    icon: Optional[str] = None
    note: Optional[str] = None
    auto_include: Optional[bool] = None


class MemoryItem(MemoryItemBase):
    id: str
    frequency: int
    created_at: str
    updated_at: str
