# Backend: Trip & Item CRUD + checklist generation

**Read `.harness/protocols/_shared.md` first.**

You own these files:
- `backend/app/api/trips.py` — flesh out (currently 501 stubs).
- `backend/app/api/items.py` — flesh out (currently 501 stubs).
- `backend/app/services/trip_service.py` — **new**, all DB logic.
- `backend/app/services/checklist_gen.py` — **new**, LLM-driven generator.
- `backend/app/prompts/checklist.py` — **new**, prompt templates.

**Do NOT touch** any other backend files (memory.py, agent.py, images.py). They are owned by other teammates and edited concurrently.

---

## 1. `trip_service.py` — pure DB helpers

Functions (all sync, use `with get_conn() as c:`):

```python
def create_trip(payload: TripCreate) -> Trip
def get_trip(trip_id: str) -> Trip            # raises HTTPException 404 if missing
def list_trips() -> list[Trip]                # newest first
def update_trip(trip_id: str, patch: TripUpdate) -> Trip
def delete_trip(trip_id: str) -> None

# items
def add_item(trip_id: str, payload: ItemCreate) -> Item
def update_item(trip_id: str, item_id: str, patch: ItemUpdate) -> Item
def delete_item(trip_id: str, item_id: str) -> None
def toggle_item(trip_id: str, item_id: str) -> Item
def list_items(trip_id: str) -> list[Item]    # ordered by sort_order, then created_at
def replace_items(trip_id: str, items: list[ItemCreate]) -> list[Item]  # wipe + insert
```

Use `uuid.uuid4().hex` for ids. Always update `updated_at` on patch. Trip dict returned by `get_trip` must include `items` list.

When creating an item, if `sort_order` is omitted use `max(existing) + 10` (start at 10).

## 2. `checklist_gen.py` — AI generator

```python
async def generate_checklist(trip: Trip, *, include_memory: bool = True,
                             extra_instructions: str | None = None) -> list[ItemCreate]
```

Behaviour:
1. Build a Chinese prompt (template lives in `prompts/checklist.py`) that asks the LLM to output a JSON array of `{name, category, icon, note, quantity?}` items, tailored to destination/dates/purpose/notes. Categories are from this fixed set: `证件`, `电子`, `衣物`, `洗漱`, `药品`, `财物`, `其他`. `icon` is a single emoji.
2. Call `llm_client.chat_json(messages, model=MODEL_CHAT)`.
3. Convert each entry into an `ItemCreate(source="ai")`. Assign `sort_order` in steps of 10 in the order returned.
4. If `include_memory` is True, **prepend** all `MemoryItem`s with `auto_include=True` (skip duplicates by lowercased name); their `source="memory"`. Use `memory_service.list_auto_include_items()` — coordinate with the memory teammate (the function will exist).
5. Return the merged list. The caller (trip route) handles persistence via `replace_items`.

The prompt template should:
- Mention destination, dates (with weather/season hint deduced from dates+location), purpose, notes.
- Output ~15-25 items, no duplicates, in the order a packer would think of them (证件 → 电子 → 衣物 → 洗漱 → 药品 → 其他).
- Each note ≤ 20 Chinese characters and only included when actually useful (e.g. "11月夜晚 8°C — 建议厚外套").
- Force pure JSON output (no markdown), schema:
  ```json
  {"items":[{"name":"身份证","category":"证件","icon":"🪪","note":null,"quantity":null}, ...]}
  ```

## 3. Endpoints (`api/trips.py`, `api/items.py`)

All trip endpoints simply call `trip_service` and return its result. The `POST /api/trips` flow:
1. Create trip row.
2. Kick off `generate_checklist` synchronously (await the LLM) so the client immediately receives a populated trip.
3. Trigger background destination-image generation via `asyncio.create_task(images_service.kick_off_image_generation(trip_id))` — the function name lives in the images teammate's protocol. If the import fails, swallow the error and continue (it will work once that teammate lands their work).
4. Return the trip via `get_trip(trip_id)`.

`POST /api/trips/{id}/generate` re-runs steps 2 only (image not re-triggered).

Item endpoints likewise delegate.

---

## Test commands

```bash
cd backend && source .venv/bin/activate
uvicorn app.main:app --port 8000 &
sleep 2
# create
TID=$(curl -s -X POST localhost:8000/api/trips -H 'content-type: application/json' \
  -d '{"destination":"东京","start_date":"2025-11-10","end_date":"2025-11-14","purpose":"旅游","notes":"想去秋叶原 + 浅草寺","art_style":"clay"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')
echo "trip $TID"
curl -s localhost:8000/api/trips/$TID | python3 -m json.tool | head -50
# toggle first item
IID=$(curl -s localhost:8000/api/trips/$TID | python3 -c 'import sys,json;print(json.load(sys.stdin)["items"][0]["id"])')
curl -s -X POST localhost:8000/api/items/$TID/$IID/toggle | python3 -m json.tool
```

Expect: at least 12 items returned, all required Item fields present, toggle flips `checked`.

Stop the server (`kill %1`) before finishing.
