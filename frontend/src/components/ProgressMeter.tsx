// Numeric progress + animated ring + encouragement text.
import { motion, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";

interface ProgressMeterProps {
  checked: number;
  total: number;
  pct: number; // 0..1
}

const SIZE = 132;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;

export default function ProgressMeter({ checked, total, pct }: ProgressMeterProps) {
  const spring = useSpring(pct, { stiffness: 120, damping: 18, mass: 0.6 });
  useEffect(() => {
    spring.set(pct);
  }, [pct, spring]);
  const dashOffset = useTransform(spring, (p) => C * (1 - p));
  const pctText = useTransform(spring, (p) => `${Math.round(p * 100)}%`);

  const remaining = Math.max(0, total - checked);
  const ready = total > 0 && remaining === 0;

  return (
    <div className="glass shadow-soft flex items-center gap-5 rounded-3xl p-5">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} className="-rotate-90">
          <defs>
            <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffb29b" />
              <stop offset="50%" stopColor="#ff7eb6" />
              <stop offset="100%" stopColor="#9b8cff" />
            </linearGradient>
          </defs>
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="rgba(15,23,42,0.08)"
            strokeWidth={STROKE}
          />
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke="url(#ringGrad)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={C}
            style={{ strokeDashoffset: dashOffset }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span className="font-display text-3xl font-extrabold leading-none text-slate-800">
            {pctText}
          </motion.span>
          <span className="mt-1 text-xs text-slate-500">完成度</span>
        </div>
      </div>
      <div className="flex-1">
        <div className="font-display text-lg font-bold text-slate-800">
          已准备 <span className="text-rose-500">{checked}</span>
          <span className="text-slate-400">/{total}</span>
        </div>
        <motion.div
          key={ready ? "ready" : "wip"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1 text-sm text-slate-500"
        >
          {total === 0
            ? "正在为你准备清单…"
            : ready
              ? "全部就绪,准备启程 ✈️"
              : `再检查 ${remaining} 项 即可启程 →`}
        </motion.div>
      </div>
    </div>
  );
}
