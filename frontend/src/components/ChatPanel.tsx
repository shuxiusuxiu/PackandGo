// ChatPanel — conversational agent surface inside TripPage.
//
// Exported as default so TripPage (Neo's worktree) can mount it via
// React.lazy().  Owns its own scroll state, mount-greeting and submit flow;
// reads/writes through useAgentStore.

import {
  type FormEvent,
  type KeyboardEvent,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Send, Sparkles } from "lucide-react";

import { useAgentStore } from "../store/agentStore";
import type { AgentAction, ChatMessage } from "../lib/types";

interface ChatPanelProps {
  tripId: string;
}

// Localised, friendly chip styling.  Each tool gets a distinct pastel so a
// glance at the bubble communicates what the agent did.
type ChipStyle = { bg: string; text: string; label: (a: AgentAction) => string };

const CHIP_STYLES: Record<AgentAction["tool"], ChipStyle> = {
  add_item: {
    bg: "bg-mint-300/60",
    text: "text-emerald-900",
    label: (a) => `+ ${pickName(a)} ${pickIcon(a) ?? ""}`.trim(),
  },
  update_item: {
    bg: "bg-amber-200/70",
    text: "text-amber-900",
    label: (a) => `✎ ${pickName(a)}`,
  },
  remove_item: {
    bg: "bg-rose-200/70",
    text: "text-rose-900",
    label: (a) => `− ${pickName(a)}`,
  },
  check_item: {
    bg: "bg-sky-200/70",
    text: "text-sky-900",
    label: (a) => `✓ 已勾选 ${pickName(a)}`,
  },
  uncheck_item: {
    bg: "bg-slate-200/80",
    text: "text-slate-700",
    label: (a) => `↺ 取消勾选 ${pickName(a)}`,
  },
  list_items: {
    bg: "bg-indigo-200/60",
    text: "text-indigo-900",
    label: () => "🗒️ 已查看清单",
  },
  save_to_memory: {
    bg: "bg-violet-200/70",
    text: "text-violet-900",
    label: (a) => `🧠 已存入记忆 ${pickName(a)}`.trim(),
  },
  remove_from_memory: {
    bg: "bg-fuchsia-200/60",
    text: "text-fuchsia-900",
    label: (a) => `🧠✗ 已从记忆移除 ${pickName(a)}`.trim(),
  },
  no_op: {
    bg: "bg-cream-100",
    text: "text-slate-500",
    label: () => "💭 没做改动",
  },
};

function pickName(a: AgentAction): string {
  const args = (a.args ?? {}) as Record<string, unknown>;
  // Backend agent emits varying arg names depending on the tool:
  //   add_item        → { name }
  //   update_item     → { item_id_or_name, name? }   (prefer the new name)
  //   remove/check…   → { item_id_or_name }
  //   save_to_memory  → { name }
  const candidate =
    args.name ??
    args.item_id_or_name ??
    args.item ??
    args.id;
  return typeof candidate === "string" ? candidate : "";
}

function pickIcon(a: AgentAction): string | null {
  const args = a.args ?? {};
  const v = (args as Record<string, unknown>).icon;
  return typeof v === "string" ? v : null;
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

const GREETING: ChatMessage = {
  id: "__greeting__",
  role: "assistant",
  content:
    "你好呀 👋 想加点什么？试试：\n· 「把保湿霜加进洗漱组」\n· 「勾选身份证」\n· 「下次出差默认带耳塞」",
  actions: [],
  created_at: new Date().toISOString(),
};

const EMPTY_MESSAGES: ChatMessage[] = [];

function ChatPanelImpl({ tripId }: ChatPanelProps) {
  // Stable selectors: return references that don't change between renders
  // unless the underlying slice actually changes (avoids Zustand's
  // "getSnapshot should be cached" warning).
  const messages = useAgentStore((s) => s.messagesByTrip[tripId] ?? EMPTY_MESSAGES);
  const sending = useAgentStore((s) => s.sendingByTrip[tripId] === true);
  const sendMessage = useAgentStore((s) => s.sendMessage);
  const appendAssistant = useAgentStore((s) => s.appendAssistant);

  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Mount greeting — push exactly once per trip thread.
  useEffect(() => {
    const current = useAgentStore.getState().messagesByTrip[tripId];
    if (!current || current.length === 0) {
      appendAssistant(tripId, { ...GREETING, id: `greet-${tripId}` });
    }
    // Focus the composer on entry — feels conversational immediately.
    textareaRef.current?.focus();
  }, [tripId, appendAssistant]);

  // Auto-scroll to the newest message whenever the list grows or the typing
  // indicator toggles.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, sending]);

  const visibleMessages = useMemo(() => messages, [messages]);

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setDraft("");
    await sendMessage(tripId, text);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  return (
    <aside
      className="flex h-full w-full max-w-[380px] flex-col rounded-3xl bg-white/70 shadow-soft glass overflow-hidden"
      aria-label="旅程助手聊天面板"
    >
      {/* Header */}
      <header className="flex items-start gap-3 border-b border-white/60 px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sunset-300 to-sunset-500 text-white shadow-soft">
          <Sparkles size={20} strokeWidth={2.2} />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-tight text-slate-800">
            ✨ 旅程助手
          </h2>
          <p className="mt-0.5 text-xs leading-snug text-slate-500">
            用自然语言添加/修改/勾选清单
          </p>
        </div>
      </header>

      {/* Body — message list */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        <AnimatePresence initial={false}>
          {visibleMessages.map((m) => (
            <MessageBubble key={m.id} msg={m} />
          ))}
        </AnimatePresence>

        {sending && <TypingIndicator />}
      </div>

      {/* Footer composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-white/60 bg-white/40 px-3 py-3"
      >
        <div className="flex items-end gap-2 rounded-2xl bg-white px-3 py-2 shadow-soft ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-sky-300/60">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              sending ? "助手正在思考中…" : "和助手聊聊（Enter 发送，Shift+Enter 换行）"
            }
            disabled={sending}
            rows={1}
            className="min-h-[24px] max-h-32 flex-1 resize-none bg-transparent text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || draft.trim().length === 0}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-sky-500 text-white shadow-soft transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:from-slate-300 disabled:to-slate-300"
            aria-label="发送"
          >
            <Send size={16} strokeWidth={2.4} />
          </button>
        </div>
      </form>
    </aside>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// Message bubble
// ──────────────────────────────────────────────────────────────────────────
const MessageBubble = memo(function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
    >
      <div
        className={[
          "max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words",
          isUser
            ? "bg-gradient-to-br from-sky-400 to-sky-500 text-white rounded-tr-md shadow-soft"
            : "bg-white text-slate-800 rounded-tl-md shadow-soft ring-1 ring-black/5",
        ].join(" ")}
      >
        <div>{msg.content}</div>

        {!isUser && msg.actions && msg.actions.length > 0 && (
          <div className="mt-2 -mb-0.5 flex flex-wrap gap-1.5">
            {msg.actions.map((a, idx) => (
              <ActionChip key={`${a.tool}-${idx}`} action={a} />
            ))}
          </div>
        )}

        <div
          className={`mt-1 text-[10px] tracking-wide ${
            isUser ? "text-white/70" : "text-slate-400"
          }`}
        >
          {formatTime(msg.created_at)}
        </div>
      </div>
    </motion.div>
  );
});

// ──────────────────────────────────────────────────────────────────────────
// Action chip
// ──────────────────────────────────────────────────────────────────────────
function ActionChip({ action }: { action: AgentAction }) {
  const style = CHIP_STYLES[action.tool] ?? CHIP_STYLES.no_op;
  const label = style.label(action) || action.tool;
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium leading-none ${style.bg} ${style.text}`}
    >
      {label}
    </motion.span>
  );
}

// ──────────────────────────────────────────────────────────────────────────
// Typing indicator — three softly pulsing dots
// ──────────────────────────────────────────────────────────────────────────
function TypingIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="flex justify-start"
      aria-live="polite"
      aria-label="助手正在输入"
    >
      <div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-white px-3 py-2.5 shadow-soft ring-1 ring-black/5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="block h-1.5 w-1.5 rounded-full bg-slate-400"
            animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
            transition={{
              duration: 0.9,
              repeat: Infinity,
              delay: i * 0.15,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}

const ChatPanel = memo(ChatPanelImpl);
export default ChatPanel;
