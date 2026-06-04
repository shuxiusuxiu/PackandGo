# Frontend: Trip page — the Checklist + Journey + Reveal experience

**Read `.harness/protocols/_shared.md` first.** This is the most UX-critical piece.

You own these files:
- `frontend/src/pages/TripPage.tsx` — replace placeholder.
- `frontend/src/components/JourneyCanvas.tsx` — **new**, the continuous animated journey illustration.
- `frontend/src/components/ChecklistGroup.tsx` — **new**, category-grouped list.
- `frontend/src/components/ChecklistItem.tsx` — **new**, single tappable row.
- `frontend/src/components/DestinationReveal.tsx` — **new**, end-of-journey reveal.
- `frontend/src/components/ProgressMeter.tsx` — **new**, numeric progress + ring.
- `frontend/src/store/tripStore.ts` — **new**, Zustand store for the active trip + optimistic toggles.

**Do NOT touch** the agent panel (`ChatPanel.tsx`) or home/memory pages.

---

## tripStore (Zustand)
State:
- `trip: Trip | null`
- `loading, error`
- `progress: number` — derived (0..1) but recompute on every items mutation
- methods:
  - `loadTrip(tripId)` → `TripApi.get`
  - `toggleItem(itemId)` → optimistic flip + `ItemApi.toggle`; revert on error
  - `addItem(payload)` / `updateItem(id, patch)` / `removeItem(id)` — mirror backend
  - `applyAgentResult(items)` — replace items list (used by ChatPanel)
  - `requestImage()` → `ImageApi.generate`, then poll `ImageApi.status` every 4s until `image_status==="ready"` or `"error"`.

Expose a selector `useProgress()` returning `{checked, total, pct}`.

## TripPage layout
Three-column responsive layout:
- **Left** (sticky, ~38%): `<JourneyCanvas progress={pct} destination={trip.destination} artStyle={trip.art_style} imageUrl={trip.image_url} />` + `<ProgressMeter />` underneath.
- **Center** (~42%): `<ChecklistGroup items={trip.items} />` — items grouped by `category`, with collapsible sections (default expanded). Each item is a `<ChecklistItem />`.
- **Right** (~20%, collapsible on mobile): placeholder slot `<aside id="agent-slot" />` — the agent teammate will mount their `<ChatPanel />` here (use `id="agent-slot"` so they can target). Actually — render the chat panel ourselves: import `ChatPanel from "../components/ChatPanel"` (their file) lazily with `React.lazy` so build doesn't fail if it isn't done yet. Wrap in `<Suspense fallback={<div>对话面板加载中…</div>}>`.

When all items are checked (`pct === 1`):
1. Trigger `confetti()` (canvas-confetti) once.
2. Show `<DestinationReveal />` overlaid on top of the JourneyCanvas as a smooth crossfade.
3. If `trip.image_url` not yet ready, call `requestImage()` and show a "正在为你绘制 {destination} 的画面…" loading shimmer until status === ready.

## JourneyCanvas — continuous animation
This is the centrepiece. Implement with SVG + Framer Motion (no canvas drawing). The composition:
- Background: a soft pastel sky gradient that shifts colour as progress increases (dawn → noon → sunset).
- A wavy path (SVG `<path>`) going from bottom-left to top-right.
- A traveller emoji 🧳 (or airplane ✈️) positioned along the path at `progress * total_length` (use `getPointAtLength`).
- A destination silhouette at the path's end: simple SVG shape (e.g. mountains + sun + building) drawn in a single soft-gray colour at progress<1, gradually colouring in as progress approaches 1.
- Floating dotted clouds drifting horizontally.
- A "completion percentage" badge near the traveller.

Each time `progress` increases by ≥ 1/total, animate:
- Traveller springs forward (Framer Motion `spring` with stiffness 120, damping 14).
- A tiny pastel sparkle puff emits at the new location (1 second life).
- The destination silhouette saturates slightly more (filter: saturate animates 0 → 1).

When `progress === 1`:
- Path width pulses gold.
- The silhouette dissolves and the `imageUrl` fades in inside a `rounded-3xl` framed card with subtle parallax tilt on mouse-move.

Keep it lightweight: prefer SVG transforms and CSS over heavy WebGL.

## ChecklistItem
Row layout:
- Left: large circular checkbox (custom). Unchecked: outlined; checked: filled with gradient + ✓ icon springing in. Tap target ≥ 44px.
- Middle: emoji icon (item.icon), name (bold), small grey note below if present.
- Right: subtle "x" delete button on hover. Long-press / right-click could open quick-edit (skip for v1; just have delete).

On toggle:
- Trigger a spring scale 1 → 1.06 → 1.
- Confetti burst (small) at the checkbox using `canvas-confetti` with `origin` based on bounding rect.
- Strike-through name with animated text-decoration colour.
- Optimistically update store; if API fails, revert + toast (use a simple inline toast or just console for now).

## ChecklistGroup
Group items by category in this fixed order: 证件, 电子, 衣物, 洗漱, 药品, 财物, 其他, (unknown buckets appended). Each group: chip-style header with count `证件 (3/4)`. Collapsible.

Add-item button at the bottom of each group: opens a small inline input. Calls `addItem({name, category, source:"user", icon:"📝"})`.

## ProgressMeter
- A ring (SVG circle stroke-dashoffset based on pct) + big percentage.
- Text label: "已准备 8/15"
- Below: "再检查 7 项 即可启程 →"

## DestinationReveal
Triggered overlay. Shows:
- Top text: "{destination} 已为你准备好 ✨"
- Big image card (the `image_url`).
- Sub-buttons: "再玩一次" (uncheck-all → resets progress, hides reveal), "回到首页"

## Acceptance
- TypeScript build passes.
- Visiting `/trip/{realId}` after backend implements endpoints shows journey + items.
- Toggling items smoothly advances the traveller along the path.
- Hitting 100% shows reveal + image (or loading shimmer until image ready).
