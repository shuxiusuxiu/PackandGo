"""Shared test fixtures.

Every test runs against a temp SQLite file so we never poison the real db.
"""
from __future__ import annotations

import importlib
import os
import shutil
import sys
import tempfile
from pathlib import Path

import pytest


@pytest.fixture
def tmp_data_dir(monkeypatch):
    """Point the app at a fresh DATA_DIR / IMG_DIR for the duration of a test.

    We must monkey-patch BEFORE any app module is imported so `config.DB_PATH`
    is computed against the temp path. The easiest way is to:
      1) point DATA_DIR via env var or by mutating config attrs,
      2) reload modules that captured the old paths.
    """
    tmp = Path(tempfile.mkdtemp(prefix="travel-test-"))
    (tmp / "images").mkdir()

    # Purge any previously-imported app modules so they re-evaluate paths.
    for name in list(sys.modules):
        if name == "app" or name.startswith("app."):
            del sys.modules[name]

    # Patch the config module on (re)import.
    import app.config as config
    config.DATA_DIR = tmp
    config.DB_PATH = tmp / "travel.db"
    config.IMG_DIR = tmp / "images"

    # Rebuild DB module to pick up new DB_PATH.
    import app.db.database as database
    importlib.reload(database)
    import app.db as db_pkg
    importlib.reload(db_pkg)
    db_pkg.init_db()

    yield tmp

    shutil.rmtree(tmp, ignore_errors=True)
