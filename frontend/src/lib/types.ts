// Mirror of backend/app/models — keep in sync.

export type ArtStyle = "clay" | "lego" | "anime" | "watercolor" | "pixel";
export type ImageStatus = "pending" | "generating" | "ready" | "error";
export type ItemSource = "ai" | "user" | "memory";

export interface Item {
  id: string;
  trip_id: string;
  name: string;
  category: string;
  icon?: string | null;
  note?: string | null;
  quantity?: string | null;
  checked: boolean;
  sort_order: number;
  source: ItemSource;
  created_at: string;
  updated_at: string;
}

export interface Trip {
  id: string;
  destination: string;
  start_date?: string | null;
  end_date?: string | null;
  purpose?: string | null;
  notes?: string | null;
  art_style: ArtStyle;
  image_url?: string | null;
  image_status: ImageStatus;
  items: Item[];
  created_at: string;
  updated_at: string;
}

export interface TripCreate {
  destination: string;
  start_date?: string | null;
  end_date?: string | null;
  purpose?: string | null;
  notes?: string | null;
  art_style?: ArtStyle;
}

export interface ItemCreate {
  name: string;
  category?: string;
  icon?: string | null;
  note?: string | null;
  quantity?: string | null;
  source?: ItemSource;
  sort_order?: number;
}

export interface ItemUpdate {
  name?: string;
  category?: string;
  icon?: string | null;
  note?: string | null;
  quantity?: string | null;
  checked?: boolean;
  sort_order?: number;
}

export interface MemoryItem {
  id: string;
  name: string;
  category: string;
  icon?: string | null;
  note?: string | null;
  auto_include: boolean;
  frequency: number;
  created_at: string;
  updated_at: string;
}

export interface MemoryItemCreate {
  name: string;
  category?: string;
  icon?: string | null;
  note?: string | null;
  auto_include?: boolean;
}

export interface MemoryItemUpdate {
  name?: string;
  category?: string;
  icon?: string | null;
  note?: string | null;
  auto_include?: boolean;
}

export interface AgentAction {
  tool:
    | "add_item"
    | "update_item"
    | "remove_item"
    | "check_item"
    | "uncheck_item"
    | "list_items"
    | "save_to_memory"
    | "remove_from_memory"
    | "no_op";
  args: Record<string, unknown>;
  result?: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions: AgentAction[];
  created_at: string;
}

export interface ChatResponse {
  reply: ChatMessage;
  actions: AgentAction[];
  items: Item[];
}
