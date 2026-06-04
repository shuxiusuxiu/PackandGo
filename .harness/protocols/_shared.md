# Shared Protocol (read first)

This project is a polished travel-checklist web app:
- Backend: FastAPI + SQLite, located in `backend/`.
- Frontend: React 19 + Vite + TypeScript + Tailwind v4 + Framer Motion, located in `frontend/`.
- LLM/Image keys live in `backend/app/config.py` (sourced from `api_doc.md`).

## Coding conventions

### Backend
- Python ≥ 3.13. Use **type hints** everywhere; prefer `from __future__ import annotations`.
- Async route handlers. Use `httpx.AsyncClient` for any HTTP I/O.
- SQL: write plain SQL through `app.db.database.get_conn()` (no ORM). Always parameterise.
- Public router endpoints live in `app/api/*.py`; business logic in `app/services/*.py`. Routers stay thin.
- For LLM calls use `app.services.llm_client.chat / chat_json / generate_image`. Never call the proxy directly.
- Raise `HTTPException(status_code, detail=...)` for client-visible errors; log unexpected errors.
- Run server (already venv'd): `cd backend && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000`.

### Frontend
- Use **Tailwind v4** utility classes; theme tokens are defined in `src/index.css` via `@theme`.
- Animations: **Framer Motion** for spring/transition; `canvas-confetti` for celebration.
- API calls go through `src/api/client.ts` (`TripApi`, `ItemApi`, `AgentApi`, `MemoryApi`, `ImageApi`). Don't write `fetch` calls elsewhere.
- Types live in `src/lib/types.ts` — mirror of backend models. If you add a backend field, add it here too.
- Global state with **Zustand** (`src/store/`).
- Pages in `src/pages/`, reusable widgets in `src/components/`.
- Build check: `pnpm build` from `frontend/` must succeed.

## Data model recap
- `Trip` has `destination, dates, purpose, notes, art_style ∈ {clay,lego,anime,watercolor,pixel}`, image fields, plus `items: Item[]`.
- `Item` has `name, category (证件/电子/衣物/洗漱/药品/其他/…), icon (emoji), note, quantity, checked, sort_order, source ∈ {ai,user,memory}`.
- `MemoryItem` — global, user-wide; `auto_include=true` means newly created trips inherit it.
- `ChatMessage`/`AgentAction` — record of natural-language agent interactions per trip.

## UI vision (very important)
The app must **feel premium and progressive**:
- Each check is a small celebration (spring scale + sparkle + faint sound-cue style burst).
- The progress visualisation is **continuous**: a single canvas where a traveller-figure moves along a path toward the destination silhouette. Progress = (checked / total).
- At 100% completion, the destination silhouette dissolves into the AI-generated illustration (clay / lego / anime style) with confetti.
- Aesthetic palette: warm cream background, dusty pastel accents, soft shadows, generous rounded corners (`rounded-3xl`), Plus Jakarta Sans display font.

## Endpoints (must match between BE/FE)
| Method | Path                                | Purpose                          |
|--------|-------------------------------------|----------------------------------|
| POST   | `/api/trips`                        | create trip                      |
| GET    | `/api/trips`                        | list trips                       |
| GET    | `/api/trips/{id}`                   | get trip (with items)            |
| PATCH  | `/api/trips/{id}`                   | update trip                      |
| DELETE | `/api/trips/{id}`                   | delete trip                      |
| POST   | `/api/trips/{id}/generate`          | (re)generate AI checklist        |
| POST   | `/api/items/{trip}`                 | add item                         |
| PATCH  | `/api/items/{trip}/{id}`            | update item (incl. `checked`)    |
| DELETE | `/api/items/{trip}/{id}`            | remove item                      |
| POST   | `/api/items/{trip}/{id}/toggle`     | toggle checked                   |
| POST   | `/api/agent/{trip}/chat`            | NL agent CRUD                    |
| GET    | `/api/agent/{trip}/history`         | conversation history             |
| GET    | `/api/memory`                       | list memory items                |
| POST   | `/api/memory`                       | add memory item                  |
| PATCH  | `/api/memory/{id}`                  | update memory item               |
| DELETE | `/api/memory/{id}`                  | delete memory item               |
| POST   | `/api/images/{trip}/generate`       | trigger destination image        |
| GET    | `/api/images/{trip}/status`         | poll status                      |
