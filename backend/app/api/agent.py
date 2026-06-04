"""Natural-language agent endpoints."""
from __future__ import annotations

from fastapi import APIRouter

from ..models import ChatMessage, ChatRequest, ChatResponse
from ..services import nl_agent

router = APIRouter()


@router.post("/{trip_id}/chat", response_model=ChatResponse)
async def chat(trip_id: str, payload: ChatRequest) -> ChatResponse:
    return await nl_agent.handle_chat(
        trip_id,
        payload.message,
        history_limit=payload.history_limit,
    )


@router.get("/{trip_id}/history", response_model=list[ChatMessage])
async def history(trip_id: str, limit: int = 50) -> list[ChatMessage]:
    return nl_agent.list_history(trip_id, limit=limit)
