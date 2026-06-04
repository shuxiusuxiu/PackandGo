// Category-grouped list with collapsible sections + inline add input.
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";

import type { Item } from "../lib/types";
import { useTripStore } from "../store/tripStore";

import ChecklistItem from "./ChecklistItem";

interface ChecklistGroupProps {
  items: Item[];
}

const CATEGORY_ORDER = ["证件", "电子", "衣物", "洗漱", "药品", "财物", "其他"];

const CATEGORY_META: Record<string, { emoji: string; tint: string }> = {
  证件: { emoji: "🪪", tint: "from-rose-100 to-pink-50" },
  电子: { emoji: "🔌", tint: "from-sky-100 to-cyan-50" },
  衣物: { emoji: "👕", tint: "from-amber-100 to-orange-50" },
  洗漱: { emoji: "🧴", tint: "from-emerald-100 to-teal-50" },
  药品: { emoji: "💊", tint: "from-fuchsia-100 to-rose-50" },
  财物: { emoji: "💳", tint: "from-yellow-100 to-amber-50" },
  其他: { emoji: "🎒", tint: "from-violet-100 to-indigo-50" },
};

function metaFor(cat: string) {
  return (
    CATEGORY_META[cat] ?? {
      emoji: "📦",
      tint: "from-slate-100 to-slate-50",
    }
  );
}

function groupByCategory(items: Item[]): { category: string; items: Item[] }[] {
  const buckets = new Map<string, Item[]>();
  for (const it of items) {
    const cat = (it.category || "其他").trim() || "其他";
    if (!buckets.has(cat)) buckets.set(cat, []);
    buckets.get(cat)!.push(it);
  }
  // Order: known first, then any extras alphabetically.
  const known = CATEGORY_ORDER.filter((c) => buckets.has(c));
  const extras = [...buckets.keys()]
    .filter((c) => !CATEGORY_ORDER.includes(c))
    .sort();
  const order = [...known, ...extras];
  return order.map((c) => ({
    category: c,
    items: buckets.get(c)!,
  }));
}

export default function ChecklistGroup({ items }: ChecklistGroupProps) {
  const groups = useMemo(() => groupByCategory(items), [items]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [addText, setAddText] = useState("");
  const addItem = useTripStore((s) => s.addItem);

  const submitAdd = async (category: string) => {
    const name = addText.trim();
    if (!name) {
      setAddingFor(null);
      return;
    }
    setAddText("");
    setAddingFor(null);
    await addItem({
      name,
      category,
      icon: metaFor(category).emoji,
      source: "user",
    });
  };

  if (items.length === 0) {
    return (
      <div className="glass shadow-soft flex flex-col items-center justify-center gap-3 rounded-3xl p-10 text-center">
        <div className="text-4xl">🪄</div>
        <div className="font-display text-lg font-bold text-slate-700">
          清单生成中
        </div>
        <div className="text-sm text-slate-500">
          AI 正在为你的旅程量身定制清单,请稍候片刻…
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ category, items: groupItems }) => {
        const meta = metaFor(category);
        const checked = groupItems.filter((i) => i.checked).length;
        const isCollapsed = collapsed[category] ?? false;
        const isAdding = addingFor === category;
        return (
          <section
            key={category}
            className="glass shadow-soft overflow-hidden rounded-3xl"
          >
            <button
              type="button"
              onClick={() =>
                setCollapsed((c) => ({ ...c, [category]: !isCollapsed }))
              }
              className={`flex w-full items-center justify-between gap-3 bg-gradient-to-r px-5 py-3 text-left transition-colors ${meta.tint}`}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">{meta.emoji}</span>
                <span className="font-display text-base font-bold text-slate-800">
                  {category}
                </span>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {checked}/{groupItems.length}
                </span>
              </div>
              <motion.span
                animate={{ rotate: isCollapsed ? -90 : 0 }}
                transition={{ duration: 0.2 }}
                className="text-slate-500"
              >
                <ChevronDown size={18} />
              </motion.span>
            </button>

            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.div
                  key="body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col gap-1 p-3">
                    <AnimatePresence initial={false}>
                      {groupItems.map((it) => (
                        <ChecklistItem key={it.id} item={it} />
                      ))}
                    </AnimatePresence>

                    {/* Add-item row */}
                    {isAdding ? (
                      <div className="mt-1 flex items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-3 py-2">
                        <span className="text-xl">{meta.emoji}</span>
                        <input
                          autoFocus
                          value={addText}
                          onChange={(e) => setAddText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") submitAdd(category);
                            if (e.key === "Escape") {
                              setAddingFor(null);
                              setAddText("");
                            }
                          }}
                          onBlur={() => submitAdd(category)}
                          placeholder={`添加到 ${category}…`}
                          className="flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingFor(category);
                          setAddText("");
                        }}
                        className="mt-1 flex items-center gap-2 rounded-2xl border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-500 transition hover:border-slate-400 hover:bg-white/60 hover:text-slate-700"
                      >
                        <Plus size={16} />
                        添加 {category} 物品
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
      })}
    </div>
  );
}
