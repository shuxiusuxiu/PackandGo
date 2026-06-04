// Chat / agent state — keyed by trip id so each trip keeps its own thread.
//
// We deliberately do NOT static-import the TripStore: that file is owned by
// another team-mate and may not yet exist in this worktree.  We resolve it
// lazily at runtime via a variable-path dynamic import so the build succeeds
// even before integration, and so a missing/incomplete tripStore degrades to
// a graceful no-op.

import { create } from "zustand";

import { AgentApi } from "../api/client";
import type { ChatMessage, Item } from "../lib/types";

interface AgentState {
  messagesByTrip: Record<string, ChatMessage[]>;
  sendingByTrip: Record<string, boolean>;

  /** Push a user-authored message and return the message we just stored. */
  appendUser(tripId: string, text: string): ChatMessage;
  /** Push an assistant message (created locally or from server). */
  appendAssistant(tripId: string, msg: ChatMessage): void;
  /** Send a chat message: pushes user → calls backend → pushes reply. */
  sendMessage(tripId: string, text: string): Promise<void>;
  /** Wipe a single trip's thread (used when navigating away or testing). */
  reset(tripId: string): void;

  /** Convenience selectors. */
  getMessages(tripId: string): ChatMessage[];
  isSending(tripId: string): boolean;
}

function localId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Notify TripStore (owned by another worktree) that the agent produced a new
 * snapshot of items.  Wrapped in try/catch + variable-path dynamic-import so
 * we don't hard-couple at build time.
 */
async function notifyTripStore(items: Item[]): Promise<void> {
  try {
    // Variable expression keeps Vite/TS from trying to statically resolve.
    const path = "./tripStore";
    const mod = (await import(/* @vite-ignore */ path)) as {
      useTripStore?: { getState?: () => { applyAgentResult?: (items: Item[]) => void } };
    };
    mod.useTripStore?.getState?.()?.applyAgentResult?.(items);
  } catch {
    // tripStore not yet wired in — silently ignore.  Other worktrees /
    // integration builds will have it; checklist will refresh on next reload.
  }
}

export const useAgentStore = create<AgentState>((set, get) => ({
  messagesByTrip: {},
  sendingByTrip: {},

  appendUser(tripId, text) {
    const msg: ChatMessage = {
      id: localId("u"),
      role: "user",
      content: text,
      actions: [],
      created_at: new Date().toISOString(),
    };
    set((s) => ({
      messagesByTrip: {
        ...s.messagesByTrip,
        [tripId]: [...(s.messagesByTrip[tripId] ?? []), msg],
      },
    }));
    return msg;
  },

  appendAssistant(tripId, msg) {
    set((s) => ({
      messagesByTrip: {
        ...s.messagesByTrip,
        [tripId]: [...(s.messagesByTrip[tripId] ?? []), msg],
      },
    }));
  },

  async sendMessage(tripId, text) {
    const trimmed = text.trim();
    if (!trimmed) return;

    get().appendUser(tripId, trimmed);

    set((s) => ({
      sendingByTrip: { ...s.sendingByTrip, [tripId]: true },
    }));

    try {
      const res = await AgentApi.chat(tripId, trimmed);
      get().appendAssistant(tripId, res.reply);
      // Push the latest item snapshot into the trip store so the checklist
      // re-renders without manual refresh.
      void notifyTripStore(res.items);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const fallback: ChatMessage = {
        id: localId("e"),
        role: "assistant",
        content: `抱歉，刚刚没接住这条消息 😣 (${detail})。要不要再说一次？`,
        actions: [],
        created_at: new Date().toISOString(),
      };
      get().appendAssistant(tripId, fallback);
    } finally {
      set((s) => ({
        sendingByTrip: { ...s.sendingByTrip, [tripId]: false },
      }));
    }
  },

  reset(tripId) {
    set((s) => {
      const next = { ...s.messagesByTrip };
      delete next[tripId];
      const sending = { ...s.sendingByTrip };
      delete sending[tripId];
      return { messagesByTrip: next, sendingByTrip: sending };
    });
  },

  getMessages(tripId) {
    return get().messagesByTrip[tripId] ?? [];
  },
  isSending(tripId) {
    return Boolean(get().sendingByTrip[tripId]);
  },
}));
