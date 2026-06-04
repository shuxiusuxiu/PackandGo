import { motion } from "framer-motion";
import clsx from "clsx";
import type { ArtStyle } from "../lib/types";
import { ART_STYLES } from "../lib/art-styles";

type Props = {
  value: ArtStyle;
  onChange: (next: ArtStyle) => void;
};

export default function StyleSwitcher({ value, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-3 sm:gap-4">
      {ART_STYLES.map((s) => {
        const active = s.id === value;
        return (
          <motion.button
            key={s.id}
            type="button"
            onClick={() => onChange(s.id)}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.95 }}
            animate={{ scale: active ? 1.05 : 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 20 }}
            className="group flex w-[80px] flex-col items-center gap-1.5 outline-none"
          >
            <div
              className={clsx(
                "relative grid h-20 w-20 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br shadow-soft transition-shadow",
                s.gradient,
                active ? `ring-4 ${s.ring} shadow-pop` : "ring-0",
              )}
            >
              <span className="text-3xl drop-shadow-sm transition-transform group-hover:scale-110">
                {s.emoji}
              </span>
              {active && (
                <motion.span
                  layoutId="style-check"
                  className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-bold text-slate-700 shadow"
                  transition={{ type: "spring", stiffness: 400, damping: 22 }}
                >
                  ✓
                </motion.span>
              )}
            </div>
            <span
              className={clsx(
                "font-display text-[13px] font-semibold transition-colors",
                active ? "text-slate-900" : "text-slate-500",
              )}
            >
              {s.label}
            </span>
            <span className="text-[10.5px] text-slate-400">{s.tagline}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
