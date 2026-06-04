// JourneyCanvas — the centerpiece, continuous animated journey.
// SVG path traversal with Framer Motion springs; soft sky that shifts from
// dawn → noon → sunset → twilight as progress grows; gentle parallax
// destination silhouette; sparkle puffs on each step; pulse-of-gold at 100%.
import {
  motion,
  type MotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ArtStyle } from "../lib/types";

interface JourneyCanvasProps {
  progress: number; // 0..1
  destination: string;
  artStyle: ArtStyle;
  imageUrl?: string | null;
}

interface Sparkle {
  id: number;
  x: number;
  y: number;
  hue: number;
}

// SVG viewBox dims
const VB_W = 800;
const VB_H = 520;

// A wavy path bottom-left → top-right
// Hand-tuned bezier; ends near a destination "platform" on the right.
const PATH_D =
  "M 60 460 C 160 420, 200 360, 280 380 S 420 460, 500 380 S 660 280, 740 160";

// Sky palettes for stages of progress
const SKY_STOPS: { p: number; top: string; mid: string; bot: string }[] = [
  // dawn
  { p: 0, top: "#fde2c2", mid: "#fbd2c8", bot: "#f6c1c4" },
  // morning
  { p: 0.25, top: "#dcefff", mid: "#f3e8ff", bot: "#fde6d6" },
  // noon
  { p: 0.55, top: "#b9def6", mid: "#dbeefc", bot: "#fdf5e6" },
  // sunset
  { p: 0.85, top: "#f8c8b3", mid: "#f6b3b9", bot: "#e8a6c8" },
  // twilight / arrival
  { p: 1, top: "#bda5e8", mid: "#f1b6c1", bot: "#ffd9a3" },
];

function lerpColor(a: string, b: string, t: number): string {
  // expects #rrggbb
  const ar = parseInt(a.slice(1, 3), 16);
  const ag = parseInt(a.slice(3, 5), 16);
  const ab = parseInt(a.slice(5, 7), 16);
  const br = parseInt(b.slice(1, 3), 16);
  const bg = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl
    .toString(16)
    .padStart(2, "0")}`;
}

function skyForProgress(p: number) {
  // find bracketing stops
  for (let i = 0; i < SKY_STOPS.length - 1; i++) {
    const a = SKY_STOPS[i];
    const b = SKY_STOPS[i + 1];
    if (p >= a.p && p <= b.p) {
      const t = b.p === a.p ? 0 : (p - a.p) / (b.p - a.p);
      return {
        top: lerpColor(a.top, b.top, t),
        mid: lerpColor(a.mid, b.mid, t),
        bot: lerpColor(a.bot, b.bot, t),
      };
    }
  }
  const last = SKY_STOPS[SKY_STOPS.length - 1];
  return { top: last.top, mid: last.mid, bot: last.bot };
}

export default function JourneyCanvas({
  progress,
  destination,
  artStyle: _artStyle,
  imageUrl,
}: JourneyCanvasProps) {
  void _artStyle; // reserved for future styling tweaks
  const pathRef = useRef<SVGPathElement | null>(null);
  const [pathLength, setPathLength] = useState(0);
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);
  const sparkleSeq = useRef(0);
  const prevProgress = useRef(progress);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [mouseTilt, setMouseTilt] = useState({ x: 0, y: 0 });
  const reduceMotion = useReducedMotion();

  // Compute path length once
  useEffect(() => {
    if (pathRef.current) {
      setPathLength(pathRef.current.getTotalLength());
    }
  }, []);

  // Springed progress 0..1 (in motion-value space) for smooth traversal
  const springProgress = useSpring(progress, {
    stiffness: 120,
    damping: 18,
    mass: 0.6,
  });
  useEffect(() => {
    springProgress.set(reduceMotion ? progress : progress);
  }, [progress, springProgress, reduceMotion]);

  // Derive traveller x/y from springProgress
  const travellerX = useTransform(springProgress, (p) => {
    if (!pathRef.current || pathLength === 0) return 60;
    const pt = pathRef.current.getPointAtLength(
      Math.max(0, Math.min(1, p)) * pathLength,
    );
    return pt.x;
  });
  const travellerY = useTransform(springProgress, (p) => {
    if (!pathRef.current || pathLength === 0) return 460;
    const pt = pathRef.current.getPointAtLength(
      Math.max(0, Math.min(1, p)) * pathLength,
    );
    return pt.y;
  });

  // Saturation of silhouette grows with progress
  const silhouetteSat = useTransform(springProgress, (p) =>
    Math.min(1, Math.max(0, p * 1.05)),
  );
  // Stroke dash offset for completed-segment overlay (declared at top to avoid
  // conditional hook calls).
  const dashOffset = useTransform(springProgress, (p) =>
    pathLength * (1 - Math.max(0, Math.min(1, p))),
  );

  // When progress jumps, drop a sparkle at the new point
  useEffect(() => {
    if (Math.abs(progress - prevProgress.current) < 0.001) return;
    prevProgress.current = progress;
    if (!pathRef.current || pathLength === 0) return;
    const pt = pathRef.current.getPointAtLength(
      Math.max(0, Math.min(1, progress)) * pathLength,
    );
    const id = ++sparkleSeq.current;
    const hue = 30 + Math.random() * 320;
    setSparkles((cur) => [...cur, { id, x: pt.x, y: pt.y - 12, hue }]);
    const t = window.setTimeout(() => {
      setSparkles((cur) => cur.filter((s) => s.id !== id));
    }, 1100);
    return () => window.clearTimeout(t);
  }, [progress, pathLength]);

  // Sky colors
  const sky = useMemo(() => skyForProgress(progress), [progress]);

  // Parallax for the silhouette / completion card on mouse move
  function onMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!containerRef.current) return;
    const r = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5; // -0.5..0.5
    const py = (e.clientY - r.top) / r.height - 0.5;
    setMouseTilt({ x: px, y: py });
  }
  function onMouseLeave() {
    setMouseTilt({ x: 0, y: 0 });
  }

  const isComplete = progress >= 0.999;

  // Generate cloud positions (deterministic per render — stable across re-paints)
  const clouds = useMemo(
    () => [
      { cy: 70, baseX: 120, scale: 1, dur: 36, delay: 0 },
      { cy: 130, baseX: 480, scale: 0.8, dur: 44, delay: 6 },
      { cy: 200, baseX: 260, scale: 1.2, dur: 52, delay: 12 },
      { cy: 90, baseX: 660, scale: 0.7, dur: 40, delay: 18 },
    ],
    [],
  );

  return (
    <div
      ref={containerRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      className="relative w-full select-none overflow-hidden rounded-3xl shadow-soft"
      style={{
        aspectRatio: `${VB_W} / ${VB_H}`,
        background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.mid} 55%, ${sky.bot} 100%)`,
        transition: "background 900ms ease",
      }}
    >
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          {/* glow filter for traveller & gold path pulse */}
          <filter id="softGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="pathGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="goldGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffd27a" />
            <stop offset="100%" stopColor="#ff9d6c" />
          </linearGradient>
          <radialGradient id="sunGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe6b8" stopOpacity="1" />
            <stop offset="60%" stopColor="#ffcf90" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ffcf90" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Sun (rises with progress) */}
        <motion.circle
          r="44"
          fill="url(#sunGrad)"
          cx={620}
          initial={{ cy: 120, opacity: 0.85 }}
          animate={{
            cy: 120 - progress * 36,
            opacity: 0.85 - Math.abs(progress - 0.5) * 0.4,
          }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
        <motion.circle
          r="22"
          fill="#fff5d6"
          cx={620}
          initial={{ cy: 120, opacity: 0.9 }}
          animate={{
            cy: 120 - progress * 36,
            opacity: 0.9 - Math.abs(progress - 0.5) * 0.35,
          }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />

        {/* Floating dotted clouds */}
        {clouds.map((c, i) => (
          <g
            key={`cloud-${i}`}
            style={{ transformOrigin: "center" }}
          >
            <motion.g
              initial={{ x: 0 }}
              animate={{ x: [0, 18, 0, -18, 0] }}
              transition={{
                duration: c.dur,
                repeat: Infinity,
                ease: "easeInOut",
                delay: c.delay,
              }}
              style={{
                transform: `translate(${c.baseX + mouseTilt.x * 12}px, ${
                  c.cy + mouseTilt.y * 6
                }px) scale(${c.scale})`,
                opacity: 0.85,
              }}
            >
              <ellipse cx="0" cy="0" rx="34" ry="11" fill="#ffffff" opacity="0.75" />
              <ellipse cx="22" cy="-6" rx="22" ry="9" fill="#ffffff" opacity="0.7" />
              <ellipse cx="-18" cy="-3" rx="20" ry="8" fill="#ffffff" opacity="0.7" />
              {/* dotted under-shadow for whimsy */}
              <g fill="#ffffff" opacity="0.45">
                <circle cx="-12" cy="8" r="1.6" />
                <circle cx="-4" cy="10" r="1.6" />
                <circle cx="4" cy="10" r="1.6" />
                <circle cx="12" cy="8" r="1.6" />
              </g>
            </motion.g>
          </g>
        ))}

        {/* Distant mountains (parallax) */}
        <g
          style={{
            transform: `translate(${mouseTilt.x * -10}px, ${mouseTilt.y * -4}px)`,
            transition: "transform 220ms ease",
          }}
        >
          <path
            d="M 0 360 L 130 250 L 220 320 L 330 230 L 460 320 L 560 260 L 720 330 L 800 290 L 800 460 L 0 460 Z"
            fill="#c9c4d8"
            opacity="0.35"
          />
        </g>

        {/* Destination silhouette: city + sun gets coloured by silhouetteSat */}
        <g
          style={{
            transform: `translate(${mouseTilt.x * -22}px, ${mouseTilt.y * -10}px)`,
            transition: "transform 240ms ease",
          }}
        >
          <SilhouetteScene saturation={silhouetteSat} />
        </g>

        {/* Ground line — soft warm strip */}
        <rect x="0" y="460" width={VB_W} height={VB_H - 460} fill="#f6e2c8" opacity="0.55" />

        {/* Path — base track */}
        <path
          ref={pathRef}
          d={PATH_D}
          fill="none"
          stroke="url(#pathGrad)"
          strokeWidth={isComplete ? 9 : 7}
          strokeLinecap="round"
          strokeDasharray="2 12"
          style={{
            transition: "stroke-width 600ms ease",
          }}
        />

        {/* Path — solid completed segment (overlay) */}
        <motion.path
          d={PATH_D}
          fill="none"
          stroke={isComplete ? "url(#goldGrad)" : "#ffffff"}
          strokeOpacity={isComplete ? 1 : 0.85}
          strokeWidth={isComplete ? 9 : 6}
          strokeLinecap="round"
          strokeDasharray={pathLength || 1}
          style={{
            strokeDashoffset: dashOffset,
            filter: isComplete ? "url(#softGlow)" : undefined,
            opacity: pathLength === 0 ? 0 : 1,
          }}
        />


        {/* Gold pulse on completion */}
        {isComplete && (
          <motion.path
            d={PATH_D}
            fill="none"
            stroke="url(#goldGrad)"
            strokeLinecap="round"
            initial={{ strokeWidth: 9, opacity: 0.7 }}
            animate={{ strokeWidth: [9, 18, 9], opacity: [0.7, 0.15, 0.7] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            style={{ filter: "url(#softGlow)" }}
          />
        )}

        {/* Sparkles */}
        {sparkles.map((s) => (
          <g key={s.id} transform={`translate(${s.x} ${s.y})`}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const ang = (i / 6) * Math.PI * 2;
              const dx = Math.cos(ang) * 22;
              const dy = Math.sin(ang) * 18;
              return (
                <motion.circle
                  key={i}
                  r={2.4}
                  fill={`hsl(${(s.hue + i * 12) % 360} 80% 70%)`}
                  initial={{ cx: 0, cy: 0, opacity: 1, scale: 0.6 }}
                  animate={{
                    cx: dx,
                    cy: dy,
                    opacity: 0,
                    scale: 1.3,
                  }}
                  transition={{ duration: 1, ease: "easeOut" }}
                />
              );
            })}
          </g>
        ))}

        {/* Traveller */}
        <motion.g
          style={{ x: travellerX, y: travellerY }}
        >
          <motion.g
            initial={false}
            animate={{
              y: [0, -3, 0],
            }}
            transition={{
              duration: 1.4,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            {/* faint shadow */}
            <ellipse cx="0" cy="18" rx="16" ry="3.5" fill="#000" opacity="0.12" />
            {/* badge background */}
            <circle r="18" fill="#ffffff" opacity="0.92" filter="url(#softGlow)" />
            <text
              x="0"
              y="6"
              textAnchor="middle"
              fontSize="22"
              style={{
                userSelect: "none",
              }}
            >
              {isComplete ? "🎒" : "🧳"}
            </text>
          </motion.g>
          {/* completion percentage badge */}
          <g transform="translate(22 -22)">
            <rect
              x="-2"
              y="-12"
              rx="10"
              ry="10"
              width={44}
              height={22}
              fill="#ffffff"
              opacity="0.95"
            />
            <text
              x="20"
              y="3"
              textAnchor="middle"
              fontSize="12"
              fontWeight={700}
              fill="#3b3257"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {Math.round(progress * 100)}%
            </text>
          </g>
        </motion.g>
      </svg>

      {/* Destination name watermark, fades down as we approach */}
      <motion.div
        className="pointer-events-none absolute right-5 top-5 text-right"
        animate={{ opacity: isComplete ? 0 : 1 }}
        transition={{ duration: 0.6 }}
      >
        <div
          className="text-sm uppercase tracking-[0.2em] text-white/80"
          style={{ textShadow: "0 1px 6px rgba(0,0,0,0.15)" }}
        >
          目的地
        </div>
        <div
          className="font-display text-2xl font-extrabold text-white drop-shadow-sm"
          style={{ textShadow: "0 2px 10px rgba(0,0,0,0.25)" }}
        >
          {destination || "未定"}
        </div>
      </motion.div>

      {/* When complete, framed image card with parallax tilt */}
      {isComplete && imageUrl && (
        <motion.div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2 }}
        >
          <motion.div
            className="pointer-events-auto relative w-[68%] overflow-hidden rounded-3xl shadow-pop"
            style={{
              transform: `perspective(900px) rotateX(${
                mouseTilt.y * -6
              }deg) rotateY(${mouseTilt.x * 6}deg)`,
              transition: "transform 220ms ease",
            }}
          >
            <img
              src={imageUrl}
              alt={destination}
              className="block w-full"
              draggable={false}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/40 to-transparent p-4 text-right">
              <div className="text-xs uppercase tracking-widest text-white/80">
                Arrived
              </div>
              <div className="font-display text-2xl font-extrabold text-white drop-shadow">
                {destination}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

// ----- silhouette sub-component -------------------------------------------------
function SilhouetteScene({
  saturation,
}: {
  saturation: MotionValue<number>;
}) {
  // We use a CSS filter that goes from saturate(0) brightness(1.05) → saturate(1).
  // To bind a motion value to filter we use a transform; but SVG filter via style
  // accepts a function-of-motion-value through `style` prop on a motion.g.
  const filter = useTransform(
    saturation,
    (s) => `saturate(${s}) brightness(${1.05 - s * 0.05})`,
  );
  return (
    <motion.g
      style={{
        filter,
      }}
    >
      {/* far mountain (purple-grey) */}
      <path
        d="M 460 380 L 540 280 L 600 340 L 660 270 L 740 360 L 740 410 L 460 410 Z"
        fill="#9aa0c8"
        opacity="0.85"
      />
      {/* near mountain */}
      <path
        d="M 500 410 L 580 320 L 630 380 L 700 330 L 760 410 Z"
        fill="#6f7bb5"
        opacity="0.9"
      />
      {/* Sun disk behind silhouette */}
      <circle cx="660" cy="260" r="34" fill="#ffd9a3" opacity="0.7" />
      {/* A whimsical destination tower / pagoda */}
      <g transform="translate(720 360)">
        <rect x="-10" y="-50" width="20" height="50" rx="3" fill="#7d6db0" />
        <polygon points="-18,-50 18,-50 0,-72" fill="#5c4f8a" />
        <rect x="-3" y="-78" width="6" height="14" fill="#5c4f8a" />
        <circle cx="0" cy="-82" r="3" fill="#ffd27a" />
      </g>
      {/* A second little hill blob */}
      <ellipse cx="540" cy="420" rx="80" ry="20" fill="#dfd5e8" opacity="0.7" />
    </motion.g>
  );
}
