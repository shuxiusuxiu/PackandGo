"""FastAPI entry-point for the travel-checklist service."""
from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import CORS_ORIGINS, IMG_DIR
from .db import init_db, seed_defaults

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)


def create_app() -> FastAPI:
    init_db()
    seed_defaults()

    app = FastAPI(
        title="Travel Checklist",
        version="0.1.0",
        description="AI-assisted, beautifully animated travel checklist.",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Static directory for AI-generated destination images.
    app.mount("/static/images", StaticFiles(directory=str(IMG_DIR)), name="images")

    # Routers — imported lazily so individual modules can be developed
    # in parallel without breaking the import graph.
    from .api import trips, items, agent, memory, images       # noqa: WPS433

    app.include_router(trips.router,  prefix="/api/trips",  tags=["trips"])
    app.include_router(items.router,  prefix="/api/items",  tags=["items"])
    app.include_router(agent.router,  prefix="/api/agent",  tags=["agent"])
    app.include_router(memory.router, prefix="/api/memory", tags=["memory"])
    app.include_router(images.router, prefix="/api/images", tags=["images"])

    @app.get("/api/health")
    def health() -> JSONResponse:
        return JSONResponse({"ok": True})

    return app


app = create_app()
