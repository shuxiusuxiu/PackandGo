# Frontend: Home page + Trip-creation Wizard

**Read `.harness/protocols/_shared.md` first.**

You own these files:
- `frontend/src/pages/HomePage.tsx` — replace placeholder.
- `frontend/src/components/TripWizard.tsx` — **new**, modal/page form.
- `frontend/src/components/RecentTripCard.tsx` — **new**.
- `frontend/src/components/AppHeader.tsx` — **new**, reusable top bar (logo + nav: 清单 / 记忆 / 关于).
- `frontend/src/components/StyleSwitcher.tsx` — **new**, picks `art_style`.

**Do NOT touch** `pages/TripPage.tsx`, `pages/MemoryPage.tsx`, or any of the checklist/agent/reveal components (other teammates).

---

## HomePage
A beautiful, brand-establishing landing screen. Must include:

1. **Hero**: big animated header — gradient sky / soft cream background, a tiny clay-style luggage/airplane illustration that **gently floats** (`float-slow` util already in `index.css` — or use Framer Motion).
2. **Primary CTA**: "开始一段新旅程 ✈️" button — opens `TripWizard`.
3. **Recent trips**: grid of `RecentTripCard` (fetched via `TripApi.list()`). Each card shows destination, dates, % complete, art-style preview. Click → navigate `/trip/{id}`.
4. Empty state when there are zero trips: a friendly illustration + arrow pointing to the CTA, copy in Chinese.

Header (`<AppHeader />`) appears on every page (also used by other pages). Style: glass effect, sticky.

## TripWizard
Multi-step (3 steps) modal:
1. **Step 1 — 目的地**: city/country input (large, centered). Below: 4-6 quick-pick chips (东京 / 巴黎 / 京都 / 三亚 / 北京 / 冰岛).
2. **Step 2 — 行程**: date range pickers (`<input type="date" />` is fine, but style them), purpose dropdown (旅游 / 出差 / 探亲 / 商务 / 度假), free-text notes textarea ("想顺路去秋叶原…").
3. **Step 3 — 风格**: `<StyleSwitcher>` shows the 5 art styles (clay/lego/anime/watercolor/pixel) as visual swatches with hover/active animation.

Submit calls `TripApi.create(payload)`. While generating show a delightful loading screen (spinner + rotating helpful tips). On success, navigate to `/trip/{id}`.

UI conventions:
- Use `framer-motion` `<motion.div layout>` for the step transitions.
- Inputs: `rounded-2xl border border-slate-200 px-4 py-3 focus:ring-2 focus:ring-sky-300 outline-none`.
- Primary button: gradient sunset → sky, white text, lift on hover.
- Wizard appears as a centred card with backdrop blur.

## RecentTripCard
~280x180 px card. Shows:
- Art-style chip ("粘土风" / "积木风" …).
- Destination in display font, ~22px.
- Date range or "未开始" if missing.
- Progress bar (checked/total) + percentage.
- Tiny preview: if `trip.image_url` is set, show as background with 50% opacity; otherwise show emoji ✈️ over a pastel gradient based on destination hash.

## StyleSwitcher
Props: `value: ArtStyle, onChange(next)`. Render the 5 styles as 80x80 tiles with a hand-painted preview (use simple emoji + gradient combos, no external images):
- clay 🧱 (pastel pink → orange)
- lego 🧩 (yellow → red)
- anime 🌸 (mint → sky)
- watercolor 🎨 (sky → lavender)
- pixel 👾 (purple → indigo)
Active tile: scale 1.05, ring-4 ring-sky-300, label below.

## Acceptance
- `pnpm build` passes from `frontend/`.
- Click CTA → wizard opens; 3 steps with forward/back navigation; on Submit, network call is made.
- Use mock data if backend unreachable so the page still renders gracefully.
