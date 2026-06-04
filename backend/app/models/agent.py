"""Schemas for the natural-language agent (chat-style CRUD)."""
from __future__ import annotations

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

from .trip import Item


class ChatRequest(BaseModel):
    message: str
    history_limit: int = 8


class AgentAction(BaseModel):
    """One executed tool call, surfaced to the UI for transparency."""
    tool: Literal[
        "add_item",
        "update_item",
        "remove_item",
        "check_item",
        "uncheck_item",
        "list_items",
        "save_to_memory",
        "remove_from_memory",
        "no_op",
    ]
    args: dict[str, Any] = Field(default_factory=dict)
    result: Optional[str] = None        # human-readable summary


class ChatMessage(BaseModel):
    id: str
    role: Literal["user", "assistant"]
    content: str
    actions: list[AgentAction] = Field(default_factory=list)
    created_at: str


class ChatResponse(BaseModel):
    reply: ChatMessage
    actions: list[AgentAction] = Field(default_factory=list)
    items: list[Item] = Field(default_factory=list)   # full latest snapshot
