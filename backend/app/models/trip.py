"""Pydantic schemas for trips and checklist items."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

ArtStyle = Literal["clay", "lego", "anime", "watercolor", "pixel"]
ImageStatus = Literal["pending", "generating", "ready", "error"]
ItemSource = Literal["ai", "user", "memory"]


# --------------------------------------------------------------------------- #
# Items
# --------------------------------------------------------------------------- #
class ItemBase(BaseModel):
    name: str
    category: str = "其他"
    icon: Optional[str] = None
    note: Optional[str] = None
    quantity: Optional[str] = None


class ItemCreate(ItemBase):
    source: ItemSource = "user"
    sort_order: Optional[int] = None


class ItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    icon: Optional[str] = None
    note: Optional[str] = None
    quantity: Optional[str] = None
    checked: Optional[bool] = None
    sort_order: Optional[int] = None


class Item(ItemBase):
    id: str
    trip_id: str
    checked: bool = False
    sort_order: int = 0
    source: ItemSource = "ai"
    created_at: str
    updated_at: str


# --------------------------------------------------------------------------- #
# Trips
# --------------------------------------------------------------------------- #
class TripBase(BaseModel):
    destination: str
    start_date: Optional[str] = None        # yyyy-mm-dd
    end_date: Optional[str] = None
    purpose: Optional[str] = None           # 旅游 / 出差 / 探亲 …
    notes: Optional[str] = None             # itinerary blurb
    art_style: ArtStyle = "clay"


class TripCreate(TripBase):
    pass


class TripUpdate(BaseModel):
    destination: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    purpose: Optional[str] = None
    notes: Optional[str] = None
    art_style: Optional[ArtStyle] = None


class Trip(TripBase):
    id: str
    image_url: Optional[str] = None
    image_status: ImageStatus = "pending"
    items: list[Item] = Field(default_factory=list)
    created_at: str
    updated_at: str


class GeneratePayload(BaseModel):
    """Optional override when (re)generating the AI checklist."""

    extra_instructions: Optional[str] = None
    include_memory: bool = True
