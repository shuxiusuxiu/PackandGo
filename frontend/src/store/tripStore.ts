// Zustand store for the active trip on the TripPage.
// - Optimistic toggle (revert on error)
// - Mirrors backend mutations
// - Polls image status until ready / error
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

import { ImageApi, ItemApi, TripApi } from "../api/client";
import type { Item, ItemCreate, ItemUpdate, Trip } from "../lib/types";

interface ToastMessage {
  id: number;
  text: string;
  kind: "info" | "error" | "success";
}

interface TripState {
  trip: Trip | null;
  loading: boolean;
  error: string | null;
  imagePolling: boolean;
  toasts: ToastMessage[];

  // Selectors / helpers
  setTrip: (trip: Trip | null) => void;
  pushToast: (text: string, kind?: ToastMessage["kind"]) => void;
  dismissToast: (id: number) => void;

  // Async actions
  loadTrip: (tripId: string) => Promise<void>;
  refresh: () => Promise<void>;
  toggleItem: (itemId: string) => Promise<void>;
  addItem: (payload: ItemCreate) => Promise<Item | undefined>;
  updateItem: (id: string, patch: ItemUpdate) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  uncheckAll: () => Promise<void>;
  applyAgentResult: (items: Item[]) => void;
  requestImage: () => Promise<void>;
  stopImagePolling: () => void;
}

let pollTimer: number | null = null;
let toastSeq = 0;

const sortItems = (items: Item[]): Item[] =>
  [...items].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.created_at.localeCompare(b.created_at);
  });

export const useTripStore = create<TripState>((set, get) => ({
  trip: null,
  loading: false,
  error: null,
  imagePolling: false,
  toasts: [],

  setTrip: (trip) =>
    set({ trip: trip ? { ...trip, items: sortItems(trip.items ?? []) } : null }),

  pushToast: (text, kind = "info") => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },
  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  loadTrip: async (tripId) => {
    set({ loading: true, error: null });
    try {
      const trip = await TripApi.get(tripId);
      set({
        trip: { ...trip, items: sortItems(trip.items ?? []) },
        loading: false,
      });
      // If image was already requested but not ready, resume polling.
      if (
        trip.image_status === "pending" ||
        trip.image_status === "generating"
      ) {
        get().requestImage().catch(() => {});
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },

  refresh: async () => {
    const trip = get().trip;
    if (!trip) return;
    await get().loadTrip(trip.id);
  },

  toggleItem: async (itemId) => {
    const trip = get().trip;
    if (!trip) return;
    const idx = trip.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const prev = trip.items[idx];
    // Optimistic flip
    const optimisticItem: Item = { ...prev, checked: !prev.checked };
    const optimisticItems = [...trip.items];
    optimisticItems[idx] = optimisticItem;
    set({ trip: { ...trip, items: optimisticItems } });
    try {
      const updated = await ItemApi.toggle(trip.id, itemId);
      const t2 = get().trip;
      if (!t2) return;
      const items = t2.items.map((i) => (i.id === itemId ? updated : i));
      set({ trip: { ...t2, items } });
    } catch (err) {
      // Revert
      const t2 = get().trip;
      if (t2) {
        const items = t2.items.map((i) => (i.id === itemId ? prev : i));
        set({ trip: { ...t2, items } });
      }
      get().pushToast("同步失败,已撤回 🥺", "error");
      console.error("toggleItem failed", err);
    }
  },

  addItem: async (payload) => {
    const trip = get().trip;
    if (!trip) return undefined;
    try {
      const created = await ItemApi.add(trip.id, payload);
      const t2 = get().trip;
      if (!t2) return created;
      set({ trip: { ...t2, items: sortItems([...t2.items, created]) } });
      return created;
    } catch (err) {
      get().pushToast("添加失败", "error");
      console.error("addItem failed", err);
      return undefined;
    }
  },

  updateItem: async (id, patch) => {
    const trip = get().trip;
    if (!trip) return;
    const prev = trip.items.find((i) => i.id === id);
    if (!prev) return;
    // Optimistic update
    const optimistic = { ...prev, ...patch } as Item;
    set({
      trip: {
        ...trip,
        items: trip.items.map((i) => (i.id === id ? optimistic : i)),
      },
    });
    try {
      const updated = await ItemApi.update(trip.id, id, patch);
      const t2 = get().trip;
      if (!t2) return;
      set({
        trip: {
          ...t2,
          items: t2.items.map((i) => (i.id === id ? updated : i)),
        },
      });
    } catch (err) {
      const t2 = get().trip;
      if (t2) {
        set({
          trip: {
            ...t2,
            items: t2.items.map((i) => (i.id === id ? prev : i)),
          },
        });
      }
      get().pushToast("更新失败", "error");
      console.error("updateItem failed", err);
    }
  },

  removeItem: async (id) => {
    const trip = get().trip;
    if (!trip) return;
    const prev = trip.items;
    set({
      trip: { ...trip, items: trip.items.filter((i) => i.id !== id) },
    });
    try {
      await ItemApi.remove(trip.id, id);
    } catch (err) {
      const t2 = get().trip;
      if (t2) set({ trip: { ...t2, items: prev } });
      get().pushToast("删除失败", "error");
      console.error("removeItem failed", err);
    }
  },

  uncheckAll: async () => {
    const trip = get().trip;
    if (!trip) return;
    const checked = trip.items.filter((i) => i.checked);
    // Optimistic flip all to unchecked
    set({
      trip: { ...trip, items: trip.items.map((i) => ({ ...i, checked: false })) },
    });
    try {
      await Promise.all(
        checked.map((i) => ItemApi.update(trip.id, i.id, { checked: false })),
      );
    } catch (err) {
      console.error("uncheckAll partial failure", err);
      // Re-sync from server to be safe
      get().refresh();
    }
  },

  applyAgentResult: (items) => {
    const trip = get().trip;
    if (!trip) return;
    set({ trip: { ...trip, items: sortItems(items) } });
  },

  requestImage: async () => {
    const trip = get().trip;
    if (!trip) return;
    if (get().imagePolling) return;
    set({ imagePolling: true });
    try {
      const updated = await ImageApi.generate(trip.id).catch((e) => {
        // If the backend says "already ready" or similar, fall through to status
        console.warn("generate trigger error", e);
        return null;
      });
      if (updated) {
        const cur = get().trip;
        if (cur && cur.id === updated.id) {
          set({ trip: { ...cur, ...updated, items: cur.items } });
        }
      }
      // Poll status every 4s until ready/error
      const poll = async () => {
        const cur = get().trip;
        if (!cur) {
          set({ imagePolling: false });
          return;
        }
        try {
          const status = await ImageApi.status(cur.id);
          const c2 = get().trip;
          if (c2 && c2.id === status.id) {
            set({
              trip: {
                ...c2,
                image_url: status.image_url,
                image_status: status.image_status,
              },
            });
          }
          if (
            status.image_status === "ready" ||
            status.image_status === "error"
          ) {
            set({ imagePolling: false });
            if (pollTimer) {
              window.clearTimeout(pollTimer);
              pollTimer = null;
            }
            return;
          }
        } catch (err) {
          console.warn("poll error", err);
        }
        pollTimer = window.setTimeout(poll, 4000);
      };
      // First poll right away
      pollTimer = window.setTimeout(poll, 2000);
    } catch (err) {
      set({ imagePolling: false });
      console.error("requestImage failed", err);
    }
  },

  stopImagePolling: () => {
    if (pollTimer) {
      window.clearTimeout(pollTimer);
      pollTimer = null;
    }
    set({ imagePolling: false });
  },
}));

// Convenience selector — { checked, total, pct }
export function useProgress(): { checked: number; total: number; pct: number } {
  return useTripStore(
    useShallow((s) => {
      const items = s.trip?.items ?? [];
      const total = items.length;
      const checked = items.filter((i) => i.checked).length;
      const pct = total === 0 ? 0 : checked / total;
      return { checked, total, pct };
    }),
  );
}
