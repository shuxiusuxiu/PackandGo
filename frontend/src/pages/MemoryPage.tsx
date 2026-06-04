// MemoryPage — full-page CRUD for the user's long-term travel memory.
//
// Layout:
//   ┌─ header (title + subtitle + back-link) ────────────────────────────┐
//   │  add-item form (icon + name + category + auto-include toggle)     │
//   │  ── auto-include ON ──                                             │
//   │     row, row, row…                                                 │
//   │  ── auto-include OFF ──                                            │
//   │     row, row, row…                                                 │
//   └────────────────────────────────────────────────────────────────────┘

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Brain, Plus, Sparkles } from "lucide-react";

import MemoryItemRow from "../components/MemoryItemRow";
import { useMemoryStore } from "../store/memoryStore";

const CATEGORIES = ["证件", "电子", "衣物", "洗漱", "药品", "其他"];

const ICON_SUGGESTIONS = [
  "🛂", "💳", "🪪", "📱", "💻", "🎧", "🔌", "🔋",
  "👕", "🧦", "🩴", "🧥", "🧴", "🪥", "🧻", "💊",
  "🩹", "📓", "🖊️", "🧸", "📷", "🕶️", "☂️", "🧴",
];

export default function MemoryPage() {
  const items = useMemoryStore((s) => s.items);
  const loading = useMemoryStore((s) => s.loading);
  const loaded = useMemoryStore((s) => s.loaded);
  const error = useMemoryStore((s) => s.error);
  const load = useMemoryStore((s) => s.load);
  const create = useMemoryStore((s) => s.create);

  // Add-item form state ------------------------------------------------------
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("📦");
  const [category, setCategory] = useState("其他");
  const [autoInclude, setAutoInclude] = useState(true);
  const [note, setNote] = useState("");
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  const { onItems, offItems } = useMemo(() => {
    return {
      onItems: items.filter((it) => it.auto_include),
      offItems: items.filter((it) => !it.auto_include),
    };
  }, [items]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("名字不能为空哦");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await create({
        name: trimmed,
        icon: icon || null,
        category,
        note: note.trim() || null,
        auto_include: autoInclude,
      });
      setName("");
      setNote("");
      setIcon("📦");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-3xl">
        {/* ─── Header ─────────────────────────────────────────────────── */}
        <div className="mb-8">
          <Link
            to="/"
            className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft size={16} /> 返回首页
          </Link>
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-300 to-violet-500 text-white shadow-pop">
              <Brain size={26} strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                🧠 我的旅行记忆
              </h1>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
                这里的物品会默认出现在每次新行程的清单里。把你每次都会带的东西存进来，下次出行就不用再想啦。
              </p>
            </div>
          </div>
        </div>

        {/* ─── Add form ──────────────────────────────────────────────── */}
        <form
          onSubmit={handleAdd}
          className="mb-8 rounded-3xl bg-white/70 p-5 shadow-soft glass"
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-700">
            <Sparkles size={16} className="text-sunset-400" />
            添加新的记忆物品
          </div>
          <div className="grid grid-cols-12 gap-3">
            {/* Icon picker */}
            <div className="relative col-span-3 sm:col-span-2">
              <button
                type="button"
                onClick={() => setIconPickerOpen((v) => !v)}
                className="flex h-11 w-full items-center justify-center rounded-2xl bg-cream-100 text-2xl ring-1 ring-black/5 hover:bg-cream-50 focus:outline-none focus:ring-2 focus:ring-sky-300"
                aria-label="选择图标"
              >
                {icon || "📦"}
              </button>
              <AnimatePresence>
                {iconPickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.96 }}
                    className="absolute z-10 mt-2 w-64 rounded-2xl bg-white p-2 shadow-pop ring-1 ring-black/5"
                  >
                    <div className="grid grid-cols-8 gap-1">
                      {ICON_SUGGESTIONS.map((emoji, idx) => (
                        <button
                          key={`${emoji}-${idx}`}
                          type="button"
                          onClick={() => {
                            setIcon(emoji);
                            setIconPickerOpen(false);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-lg hover:bg-sky-100"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <input
                      value={icon}
                      onChange={(e) => setIcon(e.target.value)}
                      placeholder="或输入自定义 emoji"
                      maxLength={4}
                      className="mt-2 w-full rounded-xl border border-slate-200 px-2 py-1 text-sm focus:border-sky-400 focus:outline-none"
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Name */}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="物品名（如：耳塞、充电器…）"
              className="col-span-9 sm:col-span-6 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-sky-400 focus:outline-none"
            />

            {/* Category */}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="col-span-7 sm:col-span-3 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-sky-400 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="col-span-5 sm:col-span-1 inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-sky-500 px-3 py-2.5 text-sm font-medium text-white shadow-soft transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:from-slate-300 disabled:to-slate-300"
              aria-label="添加"
            >
              <Plus size={16} />
            </button>

            {/* Note */}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="备注（可选）"
              className="col-span-12 sm:col-span-9 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
            />

            {/* Auto-include toggle */}
            <label className="col-span-12 sm:col-span-3 flex items-center justify-between gap-2 rounded-2xl bg-cream-100 px-3 py-2 text-sm text-slate-600">
              <span>默认加入新行程</span>
              <button
                type="button"
                role="switch"
                aria-checked={autoInclude}
                onClick={() => setAutoInclude((v) => !v)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  autoInclude ? "bg-emerald-400" : "bg-slate-300"
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ${
                    autoInclude ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </label>
          </div>

          {formError && (
            <div className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
        </form>

        {/* ─── Error / loading / empty ───────────────────────────────── */}
        {error && !loading && (
          <div className="mb-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
            读取记忆失败：{error}
            <button
              type="button"
              onClick={() => void load(true)}
              className="ml-3 rounded-lg bg-rose-100 px-2 py-0.5 text-xs font-medium hover:bg-rose-200"
            >
              重试
            </button>
          </div>
        )}

        {loading && !loaded && (
          <div className="rounded-3xl bg-white/60 px-6 py-10 text-center text-sm text-slate-500 shadow-soft">
            正在唤醒你的旅行记忆…
          </div>
        )}

        {loaded && items.length === 0 && (
          <div className="rounded-3xl bg-white/70 px-6 py-12 text-center shadow-soft glass">
            <div className="mb-3 text-5xl">🧠✨</div>
            <h3 className="font-display text-lg font-semibold text-slate-800">
              还没有记忆物品
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              试试上面表单，把那些「每次都得带」的东西加进来吧。
            </p>
          </div>
        )}

        {/* ─── Auto-include ON section ───────────────────────────────── */}
        {onItems.length > 0 && (
          <section className="mb-8">
            <SectionHeader
              title="默认加入"
              subtitle="新建行程时会自动出现在清单里"
              count={onItems.length}
              tone="emerald"
            />
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {onItems.map((it) => (
                  <MemoryItemRow
                    key={it.id}
                    item={it}
                    categories={CATEGORIES}
                  />
                ))}
              </AnimatePresence>
            </ul>
          </section>
        )}

        {/* ─── Auto-include OFF section ──────────────────────────────── */}
        {offItems.length > 0 && (
          <section>
            <SectionHeader
              title="备选记忆"
              subtitle="不会自动加入，但会出现在助手的建议中"
              count={offItems.length}
              tone="slate"
            />
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {offItems.map((it) => (
                  <MemoryItemRow
                    key={it.id}
                    item={it}
                    categories={CATEGORIES}
                  />
                ))}
              </AnimatePresence>
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  count: number;
  tone: "emerald" | "slate";
}

function SectionHeader({ title, subtitle, count, tone }: SectionHeaderProps) {
  const dotClass =
    tone === "emerald" ? "bg-emerald-400" : "bg-slate-400";
  return (
    <div className="mb-3 flex items-baseline gap-3">
      <span className={`inline-block h-2 w-2 rounded-full ${dotClass}`} />
      <h2 className="font-display text-lg font-semibold tracking-tight text-slate-800">
        {title}
      </h2>
      <span className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-medium text-slate-500">
        {count}
      </span>
      <span className="ml-auto truncate text-xs text-slate-400">
        {subtitle}
      </span>
    </div>
  );
}
