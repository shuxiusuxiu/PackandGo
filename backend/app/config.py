"""Centralized configuration for the travel-checklist backend.

All secrets and endpoint URLs are read from environment variables.
Copy .env.example to .env and fill in your credentials before running.
"""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

# --------------------------------------------------------------------------- #
# Paths
# --------------------------------------------------------------------------- #
BASE_DIR = Path(__file__).resolve().parent.parent        # backend/

load_dotenv(BASE_DIR.parent / ".env")

DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "travel.db"
DB_URL = f"sqlite:///{DB_PATH}"

# Cache generated images on disk so they can be served by FastAPI.
IMG_DIR = DATA_DIR / "images"
IMG_DIR.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------------------------------- #
# LLM proxy
# --------------------------------------------------------------------------- #
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "").rstrip("/")
LLM_API_KEY = os.getenv("LLM_API_KEY", "")

# Default models — chosen for cost / latency.
MODEL_CHAT = os.getenv("MODEL_CHAT", "gpt-5.5")              # planner / NL agent
MODEL_FAST = os.getenv("MODEL_FAST", "gpt-5.5")              # quick utilities
MODEL_IMAGE = os.getenv("MODEL_IMAGE", "gpt-image-2")        # destination scene


# --------------------------------------------------------------------------- #
# Image generation defaults
# --------------------------------------------------------------------------- #
IMAGE_SIZE = "1024x1024"
IMAGE_QUALITY = "low"   # cheap + fast — quality is fine for stylised art


# --------------------------------------------------------------------------- #
# Misc
# --------------------------------------------------------------------------- #
CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
]

REQUEST_TIMEOUT_SEC = 180  # image generation can take ~30-60s
