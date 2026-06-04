-- Travel checklist database schema.
-- Single-user app for now (no auth) — `user_id` is reserved for future use
-- and currently always equals "default".

CREATE TABLE IF NOT EXISTS trips (
    id              TEXT PRIMARY KEY,                 -- uuid
    user_id         TEXT NOT NULL DEFAULT 'default',
    destination     TEXT NOT NULL,                    -- e.g. "京都"
    start_date      TEXT,                             -- ISO yyyy-mm-dd, nullable
    end_date        TEXT,                             -- ISO yyyy-mm-dd, nullable
    purpose         TEXT,                             -- 旅游 / 出差 / 探亲 …
    notes           TEXT,                             -- free-text from user
    art_style       TEXT NOT NULL DEFAULT 'clay',     -- clay | lego | anime | watercolor
    image_url       TEXT,                             -- final destination image (data url or /static path)
    image_status    TEXT NOT NULL DEFAULT 'pending',  -- pending | generating | ready | error
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS items (
    id              TEXT PRIMARY KEY,                 -- uuid
    trip_id         TEXT NOT NULL,
    name            TEXT NOT NULL,
    category        TEXT NOT NULL DEFAULT '其他',      -- 证件 / 电子 / 衣物 / 洗漱 / 药品 / 其他 …
    icon            TEXT,                             -- emoji or short name
    note            TEXT,                             -- short hint, e.g. "11月夜晚低至5°C"
    quantity        TEXT,                             -- e.g. "2件" — free-text
    checked         INTEGER NOT NULL DEFAULT 0,       -- 0 / 1
    sort_order      INTEGER NOT NULL DEFAULT 0,
    source          TEXT NOT NULL DEFAULT 'ai',       -- ai | user | memory
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_items_trip ON items(trip_id);

-- Long-term memory of items the user reliably brings on every trip.
-- `auto_include` items are added automatically to every newly generated trip.
CREATE TABLE IF NOT EXISTS memory_items (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL DEFAULT 'default',
    name            TEXT NOT NULL,
    category        TEXT NOT NULL DEFAULT '其他',
    icon            TEXT,
    note            TEXT,
    auto_include    INTEGER NOT NULL DEFAULT 1,        -- include by default in new trips
    frequency       INTEGER NOT NULL DEFAULT 1,        -- how often it has been brought
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_memory_user_name
    ON memory_items(user_id, name);

-- Conversation log for the natural-language agent (per trip).
CREATE TABLE IF NOT EXISTS chat_messages (
    id              TEXT PRIMARY KEY,
    trip_id         TEXT NOT NULL,
    role            TEXT NOT NULL,                     -- user | assistant
    content         TEXT NOT NULL,
    actions_json    TEXT,                              -- JSON list of executed tool calls
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chat_trip ON chat_messages(trip_id);
