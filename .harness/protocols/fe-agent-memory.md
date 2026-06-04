# Frontend: Chat agent panel + Memory management page

**Read `.harness/protocols/_shared.md` first.**

You own these files:
- `frontend/src/components/ChatPanel.tsx` — **new**, mounted by TripPage.
- `frontend/src/pages/MemoryPage.tsx` — replace placeholder.
- `frontend/src/components/MemoryItemRow.tsx` — **new**.
- `frontend/src/store/agentStore.ts` — **new**, Zustand for chat history.
- `frontend/src/store/memoryStore.ts` — **new**, Zustand for memory items.

**Do NOT touch** TripPage, JourneyCanvas, ChecklistItem, HomePage. Coordinate with TripPage owner: they import your `ChatPanel` via `React.lazy`, mount it themselves, and pass `tripId` as a prop. They also expose `tripStore.applyAgentResult(items)` — after each successful chat, you call that with the items from the response so the checklist updates immediately.

---

## ChatPanel

Props: `{ tripId: string }`. Layout: vertical panel, max-width ~360px on desktop, full-screen drawer on mobile.

Header: "✨ 旅程助手" + subtitle "用自然语言添加/修改/勾选清单".

Body: messages list (`agentStore.messages`).
- User bubble: right-aligned, soft sky-blue background, white text.
- Assistant bubble: left-aligned, white card, soft shadow. If the reply has `actions`, render small chips below: e.g. `+ 雨伞 ☂️`, `✓ 已勾选 身份证`, `🧠 已存入记忆`. Each chip uses a distinct soft pastel.

Footer: textarea + send button. Submit on Enter (Shift+Enter newlines). While waiting for response, disable input and show a typing indicator (3 dots animation).

Behaviour:
- `useEffect` on mount: greet the user with a starter assistant message (no API call) like:  
  "你好呀 👋 想加点什么？比如：「把保湿霜加进洗漱组」「勾选身份证」「下次出差默认带耳塞」".
- On submit:
  1. Push user message to store.
  2. Call `AgentApi.chat(tripId, message)`.
  3. Push reply to store; call `useTripStore.getState().applyAgentResult(res.items)`.
  4. On error: insert an assistant bubble explaining briefly.

## MemoryPage
Full-page list of `MemoryItem`s.

Sections:
- Page header "🧠 我的旅行记忆" with subtitle explaining: "这里的物品会默认出现在每次新行程的清单里".
- "Auto-include ON" group at top, "OFF" group below.
- Add-item form (name + icon picker + category dropdown + auto-include toggle).
- Each row has:
  - icon, name, category chip, "出现 N 次"
  - toggle switch for `auto_include`
  - edit + delete icons

Use `MemoryApi.*`. State via `memoryStore`.

Empty state shows the default-seed list (which the backend pre-populates) — but if for any reason memory is empty, show a friendly hint.

## Stores

### agentStore
```ts
interface AgentState {
  messagesByTrip: Record<string, ChatMessage[]>;
  sending: boolean;
  appendUser(tripId, text): ChatMessage;
  appendAssistant(tripId, msg): void;
  sendMessage(tripId, text): Promise<void>;
  reset(tripId): void;
}
```

### memoryStore
```ts
interface MemoryState {
  items: MemoryItem[];
  loading: boolean;
  load(): Promise<void>;
  create(payload): Promise<void>;
  update(id, patch): Promise<void>;
  remove(id): Promise<void>;
}
```

## Acceptance
- `pnpm build` passes.
- ChatPanel renders inside TripPage, sending a message hits the backend.
- MemoryPage CRUD works end-to-end.
- After each chat with side-effects, the checklist on the left updates without manual refresh.
