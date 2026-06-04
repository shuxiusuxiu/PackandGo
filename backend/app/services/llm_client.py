"""Tiny async wrapper around the FAI proxy.

Only the surface we actually use is exposed:
    - chat(...)           → plain text chat completion
    - chat_json(...)      → chat completion forced to return valid JSON
    - generate_image(...) → returns raw PNG bytes
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import re
from typing import Any, Optional

import httpx

from ..config import (
    IMAGE_QUALITY,
    IMAGE_SIZE,
    LLM_API_KEY,
    LLM_BASE_URL,
    MODEL_CHAT,
    MODEL_FAST,
    MODEL_IMAGE,
    REQUEST_TIMEOUT_SEC,
)

log = logging.getLogger(__name__)


class LLMError(RuntimeError):
    pass


_HEADERS = {
    "Authorization": f"Bearer {LLM_API_KEY}",
    "Content-Type": "application/json",
}


# --------------------------------------------------------------------------- #
# Chat completion
# --------------------------------------------------------------------------- #
async def chat(
    messages: list[dict[str, Any]],
    *,
    model: str = MODEL_CHAT,
    temperature: float = 0.7,
    max_tokens: int = 2048,
) -> str:
    """Return the assistant text content from a chat completion."""

    url = f"{LLM_BASE_URL}/api/fai/v1/chat/completions"
    payload: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": False,
    }
    # gpt-5.5 ignores `temperature`; deepseek honours it.
    if "deepseek" in model or "qwen" in model:
        payload["temperature"] = temperature
        payload["max_tokens"] = max_tokens

    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SEC) as client:
        for attempt in range(3):
            try:
                r = await client.post(url, headers=_HEADERS, json=payload)
                r.raise_for_status()
                data = r.json()
                content = data["choices"][0]["message"]["content"]
                if not content:
                    raise LLMError(f"empty content from {model}: {data}")
                return content.strip()
            except (httpx.HTTPError, KeyError, json.JSONDecodeError) as e:
                wait = 1.5 * (attempt + 1)
                log.warning("LLM call failed (try %d): %s — retry in %.1fs",
                            attempt + 1, e, wait)
                if attempt == 2:
                    raise LLMError(f"LLM call failed after 3 tries: {e}") from e
                await asyncio.sleep(wait)
        raise LLMError("unreachable")


# JSON parsing helper — many models like to wrap JSON in ```json fences.
_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


def _extract_json(text: str) -> Any:
    text = _FENCE_RE.sub("", text).strip()
    # find the first { or [ and last matching bracket
    starts = [i for i, ch in enumerate(text) if ch in "{["]
    if not starts:
        raise LLMError(f"no JSON found in: {text[:200]}")
    start = starts[0]
    snippet = text[start:]
    try:
        return json.loads(snippet)
    except json.JSONDecodeError:
        # try trimming trailing junk by searching for last close bracket
        for end in range(len(snippet), 0, -1):
            try:
                return json.loads(snippet[:end])
            except json.JSONDecodeError:
                continue
        raise LLMError(f"could not parse JSON: {snippet[:200]}")


async def chat_json(
    messages: list[dict[str, Any]],
    *,
    model: str = MODEL_FAST,
    temperature: float = 0.4,
    max_tokens: int = 2048,
) -> Any:
    """Chat completion that MUST return JSON. Auto-extracts from ``` fences."""
    raw = await chat(
        messages,
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return _extract_json(raw)


# --------------------------------------------------------------------------- #
# Image generation
# --------------------------------------------------------------------------- #
async def generate_image(
    prompt: str,
    *,
    model: str = MODEL_IMAGE,
    size: str = IMAGE_SIZE,
    quality: str = IMAGE_QUALITY,
) -> bytes:
    """Generate a single image and return raw PNG bytes."""
    url = f"{LLM_BASE_URL}/api/openai/v1/images/generations"
    payload = {
        "prompt": prompt,
        "model": model,
        "size": size,
        "n": 1,
        "quality": quality,
        "output_format": "png",
        "output_compression": 100,
    }
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SEC) as client:
        r = await client.post(url, headers=_HEADERS, json=payload)
        r.raise_for_status()
        data = r.json()
    try:
        b64 = data["data"][0]["b64_json"]
    except (KeyError, IndexError) as e:
        raise LLMError(f"unexpected image response: {data}") from e
    return base64.b64decode(b64)
