// MemoryItemRow — single editable row inside MemoryPage.
//
// Behaviour:
// • Read-only by default; click the pencil to enter edit mode.
// • Toggle switch flips `auto_include` instantly (optimistic via store).
// • Trash icon prompts a single in-row confirm before deleting.

import { type FormEvent, memo, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Pencil, Trash2, X } from "lucide-react";

import { useMemoryStore } from "../store/memoryStore";
import type { MemoryItem } from "../lib/types";

interface Props {
  item: MemoryItem;
  categories: string[];
}

// Soft per-category tint for the category chip.
function chipTone(category: string): { bg: string; text: string } {
  const palette: Record<string, { bg: string; text: string }> = {
    证件: { bg: "bg-sky-100", text: "text-sky-700" },
    电子: { bg: "bg-indigo-100", text: "text-indigo-700" },
    衣物: { bg: "bg-rose-100", text: "text-rose-700" },
    洗漱: { bg: "bg-mint-300/50", text: "text-emerald-800" },
    药品: { bg: "bg-amber-100", text: "text-amber-800" },
    其他: { bg: "bg-slate-100", text: "text-slate-600" },
  };
  return palette[category] ?? { bg: "bg-cream-100", text: "text-slate-600" };
}

function MemoryItemRowImpl({ item, categories }: Props) {
  const update = useMemoryStore((s) => s.update);
  const remove = useMemoryStore((s) => s.remove);

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState(item.name);
  const [icon, setIcon] = useState(item.icon ?? "");
  const [category, setCategory] = useState(item.category);
  const [note, setNote] = useState(item.note ?? "");

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  // Reset local form state whenever the underlying item changes.
  useEffect(() => {
    if (!editing) {
      setName(item.name);
      setIcon(item.icon ?? "");
      setCategory(item.category);
      setNote(item.note ?? "");
    }
  }, [item, editing]);

  useEffect(() => {
    if (editing) nameInputRef.current?.focus();
  }, [editing]);

  async function handleToggleAuto() {
    if (busy) return;
    setBusy(true);
    try {
      await update(item.id, { auto_include: !item.auto_include });
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await update(item.id, {
        name: trimmed,
        icon: icon.trim() || null,
        category: category.trim() || "其他",
        note: note.trim() || null,
      });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    try {
      await remove(item.id);
    } finally {
      setBusy(false);
    }
  }

  const tone = chipTone(item.category);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className="group rounded-2xl bg-white px-4 py-3 shadow-soft ring-1 ring-black/5"
    >
      {editing ? (
        <form onSubmit={handleSave} className="grid grid-cols-12 gap-2">
          <input
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="🧴"
            maxLength={4}
            className="col-span-2 rounded-xl border border-slate-200 px-2 py-1.5 text-center text-lg focus:border-sky-400 focus:outline-none"
          />
          <input
            ref={nameInputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="物品名"
            className="col-span-6 rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-sky-400 focus:outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="col-span-4 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-sm focus:border-sky-400 focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="备注（可选）"
            className="col-span-12 rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:border-sky-400 focus:outline-none"
          />
          <div className="col-span-12 flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
            >
              <X size={14} /> 取消
            </button>
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-medium text-white shadow-soft disabled:opacity-40"
            >
              <Check size={14} /> 保存
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cream-100 text-xl">
            {item.icon ?? "📦"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium text-slate-800">
                {item.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tone.bg} ${tone.text}`}
              >
                {item.category}
              </span>
              <span className="text-[11px] text-slate-400">
                出现 {item.frequency} 次
              </span>
            </div>
            {item.note && (
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {item.note}
              </div>
            )}
          </div>

          {/* Auto-include toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={item.auto_include}
            aria-label={`自动加入：${item.auto_include ? "开" : "关"}`}
            onClick={handleToggleAuto}
            disabled={busy}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition disabled:opacity-50 ${
              item.auto_include ? "bg-emerald-400" : "bg-slate-300"
            }`}
          >
            <motion.span
              layout
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow ${
                item.auto_include ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-sky-600"
              aria-label="编辑"
            >
              <Pencil size={15} />
            </button>
            {confirmDelete ? (
              <div className="flex items-center gap-1 rounded-lg bg-rose-50 px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-100"
                >
                  确认删除
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md p-0.5 text-rose-400 hover:bg-rose-100"
                  aria-label="取消"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label="删除"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </motion.li>
  );
}

const MemoryItemRow = memo(MemoryItemRowImpl);
export default MemoryItemRow;
