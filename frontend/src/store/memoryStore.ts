// Long-term "travel memory" store — globally shared across trips.
//
// All persistence happens through the backend.  We keep a flat `items` array
// in memory and re-fetch on demand; CRUD operations apply the server's
// response so the UI stays in sync with the database (esp. `frequency`
// counters which the backend may bump server-side).

import { create } from "zustand";

import { MemoryApi } from "../api/client";
import type {
  MemoryItem,
  MemoryItemCreate,
  MemoryItemUpdate,
} from "../lib/types";

interface MemoryState {
  items: MemoryItem[];
  loading: boolean;
  loaded: boolean;
  error: string | null;

  load(force?: boolean): Promise<void>;
  create(payload: MemoryItemCreate): Promise<MemoryItem>;
  update(id: string, patch: MemoryItemUpdate): Promise<MemoryItem>;
  remove(id: string): Promise<void>;
}

function sortItems(items: MemoryItem[]): MemoryItem[] {
  // auto_include first, then by frequency desc, then by name.
  return [...items].sort((a, b) => {
    if (a.auto_include !== b.auto_include) return a.auto_include ? -1 : 1;
    if (a.frequency !== b.frequency) return b.frequency - a.frequency;
    return a.name.localeCompare(b.name, "zh-Hans-CN");
  });
}

export const useMemoryStore = create<MemoryState>((set, get) => ({
  items: [],
  loading: false,
  loaded: false,
  error: null,

  async load(force = false) {
    if (get().loading) return;
    if (get().loaded && !force) return;
    set({ loading: true, error: null });
    try {
      const items = await MemoryApi.list();
      set({ items: sortItems(items), loaded: true, loading: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ error: msg, loading: false });
    }
  },

  async create(payload) {
    const created = await MemoryApi.create(payload);
    set((s) => ({ items: sortItems([...s.items, created]) }));
    return created;
  },

  async update(id, patch) {
    const updated = await MemoryApi.update(id, patch);
    set((s) => ({
      items: sortItems(s.items.map((it) => (it.id === id ? updated : it))),
    }));
    return updated;
  },

  async remove(id) {
    await MemoryApi.remove(id);
    set((s) => ({ items: s.items.filter((it) => it.id !== id) }));
  },
}));
