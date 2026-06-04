import type {
  ChatResponse,
  Item,
  ItemCreate,
  ItemUpdate,
  MemoryItem,
  MemoryItemCreate,
  MemoryItemUpdate,
  Trip,
  TripCreate,
} from "../lib/types";

// In dev, vite.config.ts proxies `/api` to the FastAPI server.
const BASE = "/api";

async function http<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const opts: RequestInit = { ...init };
  if (init?.json !== undefined) {
    opts.body = JSON.stringify(init.json);
    opts.headers = {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    };
  }
  const res = await fetch(`${BASE}${path}`, opts);
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${detail}`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// ---------- Trips ----------
export const TripApi = {
  list: () => http<Trip[]>("/trips"),
  create: (payload: TripCreate) =>
    http<Trip>("/trips", { method: "POST", json: payload }),
  get: (id: string) => http<Trip>(`/trips/${id}`),
  update: (id: string, payload: Partial<TripCreate>) =>
    http<Trip>(`/trips/${id}`, { method: "PATCH", json: payload }),
  remove: (id: string) =>
    http<void>(`/trips/${id}`, { method: "DELETE" }),
  generate: (id: string, opts?: { extra_instructions?: string; include_memory?: boolean }) =>
    http<Trip>(`/trips/${id}/generate`, {
      method: "POST",
      json: opts ?? { include_memory: true },
    }),
};

// ---------- Items ----------
export const ItemApi = {
  add: (tripId: string, payload: ItemCreate) =>
    http<Item>(`/items/${tripId}`, { method: "POST", json: payload }),
  update: (tripId: string, itemId: string, payload: ItemUpdate) =>
    http<Item>(`/items/${tripId}/${itemId}`, { method: "PATCH", json: payload }),
  remove: (tripId: string, itemId: string) =>
    http<void>(`/items/${tripId}/${itemId}`, { method: "DELETE" }),
  toggle: (tripId: string, itemId: string) =>
    http<Item>(`/items/${tripId}/${itemId}/toggle`, { method: "POST" }),
};

// ---------- Agent ----------
export const AgentApi = {
  chat: (tripId: string, message: string) =>
    http<ChatResponse>(`/agent/${tripId}/chat`, {
      method: "POST",
      json: { message },
    }),
};

// ---------- Memory ----------
export const MemoryApi = {
  list: () => http<MemoryItem[]>("/memory"),
  create: (payload: MemoryItemCreate) =>
    http<MemoryItem>("/memory", { method: "POST", json: payload }),
  update: (id: string, payload: MemoryItemUpdate) =>
    http<MemoryItem>(`/memory/${id}`, { method: "PATCH", json: payload }),
  remove: (id: string) =>
    http<void>(`/memory/${id}`, { method: "DELETE" }),
};

// ---------- Image generation ----------
export const ImageApi = {
  generate: (tripId: string) =>
    http<Trip>(`/images/${tripId}/generate`, { method: "POST" }),
  status: (tripId: string) => http<Trip>(`/images/${tripId}/status`),
};
