# Backend: Memory + Natural-language Agent + Image generation

**Read `.harness/protocols/_shared.md` first.**

You own these files:
- `backend/app/api/memory.py` — flesh out.
- `backend/app/api/agent.py` — flesh out.
- `backend/app/api/images.py` — flesh out.
- `backend/app/services/memory_service.py` — **new**.
- `backend/app/services/nl_agent.py` — **new**.
- `backend/app/services/image_service.py` — **new**.
- `backend/app/prompts/agent.py` — **new**.

**Do NOT touch** `app/api/trips.py`, `app/api/items.py`, or `app/services/trip_service.py` / `checklist_gen.py` — those are owned by another teammate (be-trips-items). Coordinate via the imports listed below.

---

## 1. `memory_service.py`

```python
def list_memory() -> list[MemoryItem]
def list_auto_include_items() -> list[MemoryItem]    # used by checklist_gen
def create_memory(payload: MemoryItemCreate) -> MemoryItem
def update_memory(memory_id: str, patch: MemoryItemUpdate) -> MemoryItem
def delete_memory(memory_id: str) -> None
def remember(name: str, *, category: str = "其他", icon: str | None = None,
             note: str | None = None, auto_include: bool = True) -> MemoryItem
    # idempotent: upserts by (user_id='default', lower(name)); increments `frequency`.
```

Use raw SQL via `app.db.database.get_conn()`. UUIDs from `uuid.uuid4().hex`.

Default seed memory (insert on first startup if table empty — do this from `main.py`'s startup hook? No — keep `memory_service` pure, expose a `seed_defaults_if_empty()` function and call it from `init_db` instead — modify nothing in main.py; just call it from `database.init_db`). **Better**: put a `seed_defaults_if_empty()` call into a brand-new `app.db.seed.py` and have `main.create_app` invoke it after `init_db`. The shared protocol forbids editing main? It does not — you may edit `main.py` to add ONE line: `from .db.seed import seed_defaults; seed_defaults()` after `init_db()`. Keep it minimal.

Defaults: `身份证 🪪 证件`, `手机 📱 电子`, `钱包 👛 财物`, `充电器 🔌 电子`, `充电宝 🔋 电子`, `钥匙 🔑 其他`. All `auto_include=True`.

Map endpoints in `api/memory.py` 1:1 to service functions.

## 2. `nl_agent.py` — natural-language CRUD

```python
async def handle_chat(trip_id: str, user_message: str,
                      history_limit: int = 8) -> ChatResponse
```

Flow:
1. Load the last `history_limit` messages for `trip_id` from `chat_messages`.
2. Load current items via `trip_service.list_items(trip_id)`.
3. Build a chat-completions request with:
   - System prompt: tool-use definition (see `prompts/agent.py`).
   - Recent conversation.
   - Current items snapshot in JSON (so the model can name items by id when modifying).
   - User message.
4. Call `llm_client.chat_json(...)` requesting a JSON object:
   ```json
   {
     "reply": "好嘞，我把雨伞加进去了 ☂️",
     "actions": [
       {"tool":"add_item","args":{"name":"雨伞","category":"其他","icon":"☂️","note":null}}
     ]
   }
   ```
5. Execute each action by calling **trip_service** functions directly (this is the only place outside `api/trips,items` that calls trip_service — and that is fine because we read-only on items + write through `add_item/update_item/delete_item`).
6. Persist user message + assistant reply (with `actions_json`) to `chat_messages`.
7. Return `ChatResponse(reply=..., actions=[...], items=list_items(trip_id))`.

Supported tools (string `tool` field):
- `add_item(name, category, icon?, note?, quantity?)`
- `update_item(item_id_or_name, name?, category?, icon?, note?, quantity?)`
- `remove_item(item_id_or_name)`
- `check_item(item_id_or_name)`
- `uncheck_item(item_id_or_name)`
- `save_to_memory(name, category?, icon?, note?, auto_include?)` — calls `memory_service.remember(...)`.
- `remove_from_memory(name)`
- `no_op` — when the assistant just replies in chat without changing data.

Resolution by name: case-insensitive contains match against the snapshot; if multiple match, ask for disambiguation via `no_op` reply.

Robustness:
- If JSON parse fails, retry once with a stricter system message.
- If a tool call references an unknown item, append a user-facing note in the reply ("没找到 `xxx`，要不要换个名字？") rather than raising.

## 3. `image_service.py` — destination art

```python
async def kick_off_image_generation(trip_id: str) -> None
    # idempotent: if status in {"generating","ready"} return.
    # writes status="generating", calls llm_client.generate_image, stores PNG in
    # backend/data/images/<trip_id>.png, updates trip with image_url="/static/images/<trip_id>.png"
    # and image_status="ready". On error, sets "error".

def build_image_prompt(trip: Trip) -> str
    # Style-aware prompt. Examples:
    #   clay: "tilt-shift miniature claymation diorama of {dest}, polymer clay, soft pastel, ..."
    #   lego: "isometric LEGO brick diorama of {dest} ..."
    #   anime: "Studio-Ghibli anime style illustration of {dest} ..."
    #   watercolor: "soft watercolor painting of {dest} ..."
    #   pixel: "16-bit pixel-art illustration of {dest} ..."
    # Each prompt should mention 1-2 famous landmarks of the destination if obvious
    # (otherwise leave it to the model). End with: "centered composition, no text".
```

Endpoints in `api/images.py`:
- `POST /api/images/{trip_id}/generate` — call `kick_off_image_generation` then return current trip via `trip_service.get_trip`. If already ready, no-op. If currently generating, return immediately (UI polls status).
- `GET /api/images/{trip_id}/status` — return current trip.

To keep things responsive, the POST endpoint should `asyncio.create_task(...)` the actual generation and return immediately with status="generating". So return value is the trip after status flag is set but before image is written.

---

## Coordination notes

- Import `from .trip_service import ...` is fine (the other teammate exposes those names per their protocol).
- If `trip_service` does not yet exist when you start, write your code anyway — your imports inside functions can be done lazily (`def f(): from .trip_service import x; ...`) only if needed for circular avoidance, otherwise top-level imports are fine.
- Add `from .db.seed import seed_defaults` + a call in `main.create_app` after `init_db()`.

## Test commands

```bash
cd backend && source .venv/bin/activate
uvicorn app.main:app --port 8000 &
sleep 2

# create trip first (so we have something to chat about)
TID=$(curl -s -X POST localhost:8000/api/trips -H 'content-type: application/json' \
  -d '{"destination":"东京","purpose":"旅游"}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["id"])')

# memory
curl -s localhost:8000/api/memory | python3 -m json.tool | head -30
curl -s -X POST localhost:8000/api/memory -H 'content-type: application/json' \
  -d '{"name":"耳塞","icon":"🎧","auto_include":false}' | python3 -m json.tool

# agent — add an item via NL
curl -s -X POST localhost:8000/api/agent/$TID/chat -H 'content-type: application/json' \
  -d '{"message":"再加一把雨伞和一副墨镜"}' | python3 -m json.tool | head -50

# image
curl -s -X POST localhost:8000/api/images/$TID/generate | python3 -m json.tool | head -10
sleep 30
curl -s localhost:8000/api/images/$TID/status | python3 -c 'import sys,json;t=json.load(sys.stdin);print(t["image_status"], t["image_url"])'
ls backend/data/images/

kill %1
```

Expect: memory list non-empty (default seeds present), agent adds two items + replies in Chinese, image eventually ready.
