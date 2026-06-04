"""Natural-language agent endpoints (stub)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import ChatRequest, ChatResponse, ChatMessage

router = APIRouter()


@router.post("/{trip_id}/chat", response_model=ChatResponse)
async def chat(trip_id: str, payload: ChatRequest) -> ChatResponse:
    raise HTTPException(status_code=501, detail="not implemented yet")


@router.get("/{trip_id}/history", response_model=list[ChatMessage])
async def history(trip_id: str, limit: int = 50) -> list[ChatMessage]:
    raise HTTPException(status_code=501, detail="not implemented yet")
