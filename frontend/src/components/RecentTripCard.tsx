import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { CalendarDays, Sparkles } from "lucide-react";
import type { Trip } from "../lib/types";
import { getStyleMeta } from "../lib/art-styles";

// Deterministic pastel gradient based on destination string.
const PASTEL_GRADIENTS = [
  "from-rose-200 via-orange-200 to-amber-200",
  "from-sky-200 via-indigo-200 to-purple-200",
  "from-mint-300 via-emerald-200 to-sky-200",
  "from-amber-200 via-yellow-200 to-lime-200",
  "from-fuchsia-200 via-pink-200 to-rose-200",
  "from-indigo-200 via-violet-200 to-fuchsia-200",
];

function pickGradient(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PASTEL_GRADIENTS[h % PASTEL_GRADIENTS.length];
}

function formatRange(start?: string | null, end?: string | null) {
  if (!start && !end) return "未开始";
  const fmt = (s: string) => {
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return s;
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  };
  if (start && end) return `${fmt(start)} → ${fmt(end)}`;
  return fmt(start ?? end!);
}

type Props = { trip: Trip; index?: number };

export default function RecentTripCard({ trip, index = 0 }: Props) {
  const total = trip.items?.length ?? 0;
  const done = trip.items?.filter((i) => i.checked).length ?? 0;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const style = getStyleMeta(trip.art_style);
  const gradient = pickGradient(trip.destination || trip.id);

  return (
    <motion.div
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.05 * index, type: "spring", stiffness: 140, damping: 18 }}
      whileHover={{ y: -6 }}
      className="group"
    >
      <Link
        to={`/trip/${trip.id}`}
        className="relative block h-[200px] w-full overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-slate-100 transition-shadow hover:shadow-pop"
      >
        {/* Preview surface */}
        <div className="relative h-[105px] overflow-hidden">
          {trip.image_url ? (
            <>
              <img
                src={trip.image_url}
                alt={trip.destination}
                className="h-full w-full object-cover opacity-95 transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent" />
            </>
          ) : (
            <div
              className={`relative flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient}`}
            >
              <motion.span
                animate={{ y: [0, -6, 0], rotate: [0, -4, 0, 4, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="text-4xl drop-shadow-sm"
              >
                ✈️
              </motion.span>
              <span className="absolute bottom-2 right-2 text-[11px] font-medium text-white/70">
                未生成插画
              </span>
            </div>
          )}

          {/* Style chip */}
          <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-soft backdrop-blur">
            <span>{style.emoji}</span>
            <span>{style.label}</span>
          </div>
        </div>

        {/* Card body */}
        <div className="flex h-[95px] flex-col justify-between px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[22px] font-bold leading-tight text-slate-900">
              {trip.destination || "未命名旅程"}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-slate-500">
              <CalendarDays size={12} />
              {formatRange(trip.start_date, trip.end_date)}
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <Sparkles size={11} className="text-sunset-400" />
                {done}/{total} 已打包
              </span>
              <span className="font-semibold text-slate-700">{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                className="h-full rounded-full bg-gradient-to-r from-sunset-400 via-sunset-300 to-sky-400"
              />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
