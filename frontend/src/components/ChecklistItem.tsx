// Single tappable checklist row with spring + confetti micro-interaction.
import confetti from "canvas-confetti";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X } from "lucide-react";
import { useRef, useState } from "react";

import type { Item } from "../lib/types";
import { useTripStore } from "../store/tripStore";

interface ChecklistItemProps {
  item: Item;
}

const SOURCE_LABEL: Record<Item["source"], { text: string; tone: string }> = {
  ai: { text: "AI", tone: "bg-violet-100 text-violet-600" },
  user: { text: "我", tone: "bg-amber-100 text-amber-700" },
  memory: { text: "记忆", tone: "bg-emerald-100 text-emerald-700" },
};

export default function ChecklistItem({ item }: ChecklistItemProps) {
  const toggleItem = useTripStore((s) => s.toggleItem);
  const removeItem = useTripStore((s) => s.removeItem);
  const boxRef = useRef<HTMLButtonElement | null>(null);
  const [hover, setHover] = useState(false);

  const handleToggle = () => {
    // confetti burst at the checkbox center
    if (!item.checked && boxRef.current) {
      const r = boxRef.current.getBoundingClientRect();
      const originX = (r.left + r.width / 2) / window.innerWidth;
      const originY = (r.top + r.height / 2) / window.innerHeight;
      confetti({
        particleCount: 28,
        spread: 60,
        startVelocity: 26,
        ticks: 90,
        scalar: 0.7,
        origin: { x: originX, y: originY },
        colors: ["#ff8fa3", "#ffb074", "#ffd97a", "#9ee493", "#86b6f6", "#c79bff"],
      });
    }
    toggleItem(item.id);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    removeItem(item.id);
  };

  const source = SOURCE_LABEL[item.source];

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors ${
        item.checked
          ? "bg-white/40 hover:bg-white/60"
          : "bg-white/70 hover:bg-white shadow-soft"
      }`}
    >
      {/* Custom circular checkbox */}
      <motion.button
        ref={boxRef}
        type="button"
        onClick={handleToggle}
        whileTap={{ scale: 0.88 }}
        animate={item.checked ? { scale: [1, 1.08, 1] } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 18 }}
        aria-label={item.checked ? "取消勾选" : "标记完成"}
        aria-pressed={item.checked}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
          item.checked
            ? "border-transparent bg-gradient-to-br from-rose-300 via-pink-400 to-violet-400 text-white shadow-pop"
            : "border-slate-300 bg-white text-transparent hover:border-slate-400"
        }`}
      >
        <AnimatePresence>
          {item.checked && (
            <motion.span
              key="check"
              initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={{ type: "spring", stiffness: 460, damping: 22 }}
              className="absolute inset-0 flex items-center justify-center"
            >
              <Check size={22} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      {/* Icon */}
      <div className="text-2xl leading-none select-none">{item.icon ?? "📝"}</div>

      {/* Name + note */}
      <div className="min-w-0 flex-1">
        <div className="relative inline-block">
          <span
            className={`font-display text-base font-semibold transition-colors ${
              item.checked ? "text-slate-400" : "text-slate-800"
            }`}
          >
            {item.name}
            {item.quantity ? (
              <span className="ml-1 text-xs font-normal text-slate-400">
                × {item.quantity}
              </span>
            ) : null}
          </span>
          {/* animated strike-through */}
          <motion.span
            aria-hidden
            className="pointer-events-none absolute left-0 top-1/2 block h-[2px] origin-left rounded-full bg-rose-300"
            initial={false}
            animate={{ scaleX: item.checked ? 1 : 0 }}
            transition={{ type: "spring", stiffness: 240, damping: 26 }}
            style={{ width: "100%" }}
          />
        </div>
        {item.note && (
          <div className="mt-0.5 line-clamp-1 text-xs text-slate-400">
            {item.note}
          </div>
        )}
      </div>

      {/* Source pill */}
      <span
        className={`hidden rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-block ${source.tone}`}
      >
        {source.text}
      </span>

      {/* Delete */}
      <AnimatePresence>
        {hover && (
          <motion.button
            key="del"
            type="button"
            initial={{ opacity: 0, x: 4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 4 }}
            transition={{ duration: 0.15 }}
            onClick={handleDelete}
            aria-label="删除项目"
            className="rounded-full p-1.5 text-slate-300 hover:bg-rose-50 hover:text-rose-500"
          >
            <X size={16} />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
