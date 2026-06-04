import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Loader2, MapPin, Sparkles, X } from "lucide-react";
import clsx from "clsx";

import { TripApi } from "../api/client";
import type { ArtStyle, Trip, TripCreate } from "../lib/types";
import StyleSwitcher from "./StyleSwitcher";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (trip: Trip) => void;
};

const QUICK_DESTINATIONS = ["东京", "巴黎", "京都", "三亚", "北京", "冰岛"];

const PURPOSES = [
  { value: "旅游", emoji: "🌴" },
  { value: "出差", emoji: "💼" },
  { value: "探亲", emoji: "🏡" },
  { value: "商务", emoji: "🤝" },
  { value: "度假", emoji: "🍹" },
];

const LOADING_TIPS = [
  "正在为你打包行李清单……",
  "提醒 AI 别忘了充电器 🔌",
  "把记忆里的常用物品整理一下 ✨",
  "给目的地配一张专属插画 🎨",
  "检查证件、电子和洗漱用品 🧴",
  "调整清单里物品的优先级 📋",
];

const STEPS = [
  { id: 1, label: "目的地", hint: "你要去哪里？" },
  { id: 2, label: "行程", hint: "什么时候出发，去做什么？" },
  { id: 3, label: "风格", hint: "选一种你喜欢的视觉风格" },
];

/**
 * Outer wrapper handles open/close + portal-ish absolute positioning.
 * The inner component is keyed so it remounts (and re-initializes its
 * state) each time the wizard is opened.
 */
export default function TripWizard({ open, onClose, onCreated }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <WizardContent
          key="wizard-content"
          onClose={onClose}
          onCreated={onCreated}
        />
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------

type InnerProps = Omit<Props, "open">;

function WizardContent({ onClose, onCreated }: InnerProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [purpose, setPurpose] = useState<string>("旅游");
  const [notes, setNotes] = useState("");
  const [artStyle, setArtStyle] = useState<ArtStyle>("clay");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tipIndex, setTipIndex] = useState(0);

  // Lock body scroll while mounted.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Esc to close (when not submitting).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [submitting, onClose]);

  // Rotate loading tips while submitting.
  useEffect(() => {
    if (!submitting) return;
    const id = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % LOADING_TIPS.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [submitting]);

  const canNext = useMemo(() => {
    if (step === 1) return destination.trim().length > 0;
    if (step === 2) {
      if (startDate && endDate) return endDate >= startDate;
      return true;
    }
    return true;
  }, [step, destination, startDate, endDate]);

  function handleNext() {
    if (!canNext) return;
    if (step < 3) setStep(((step + 1) as 1 | 2 | 3));
  }

  function handleBack() {
    if (step > 1) setStep(((step - 1) as 1 | 2 | 3));
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    setTipIndex(0);
    const payload: TripCreate = {
      destination: destination.trim(),
      start_date: startDate || null,
      end_date: endDate || null,
      purpose: purpose || null,
      notes: notes.trim() || null,
      art_style: artStyle,
    };
    try {
      const trip = await TripApi.create(payload);
      onCreated?.(trip);
      // Small delay so the loader animation feels intentional.
      setTimeout(() => {
        onClose();
        navigate(`/trip/${trip.id}`);
      }, 400);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg || "创建失败，请稍后再试");
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto px-4 pb-6 pt-10 sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      style={{
        background:
          "radial-gradient(circle at 30% 20%, rgba(255,180,140,0.18), transparent 50%), radial-gradient(circle at 80% 70%, rgba(120,180,255,0.18), transparent 50%), rgba(15,23,42,0.42)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="创建新旅程"
        initial={{ y: 40, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 30, opacity: 0, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="relative w-full max-w-[560px] overflow-hidden rounded-3xl bg-white/95 shadow-pop ring-1 ring-white/70 backdrop-blur"
      >
        {/* Decorative top gradient */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-sunset-300/40 via-pink-200/20 to-transparent" />

        {/* Close button */}
        {!submitting && (
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full bg-white/80 text-slate-500 shadow-soft transition hover:bg-white hover:text-slate-800"
          >
            <X size={16} />
          </button>
        )}

        {/* Loading overlay */}
        <AnimatePresence>
          {submitting && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 bg-gradient-to-br from-cream-50 via-white to-sky-50 px-8"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-sunset-400 to-sky-400 text-white shadow-pop"
              >
                <Loader2 size={28} />
              </motion.div>
              <div className="text-center">
                <h3 className="font-display text-lg font-bold text-slate-800">
                  正在为「{destination}」生成清单
                </h3>
                <div className="mt-2 h-5 overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={tipIndex}
                      initial={{ y: 14, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -14, opacity: 0 }}
                      transition={{ duration: 0.35 }}
                      className="text-[13px] text-slate-500"
                    >
                      {LOADING_TIPS[tipIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
              <div className="flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
                    transition={{
                      duration: 1.1,
                      repeat: Infinity,
                      delay: i * 0.18,
                    }}
                    className="h-2 w-2 rounded-full bg-sky-400"
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <div className="relative px-7 pt-7">
          <div className="flex items-center gap-2 text-[12px] font-medium text-slate-500">
            <span className="flex h-6 items-center gap-1 rounded-full bg-white/80 px-2.5 shadow-soft">
              <Sparkles size={12} className="text-sunset-400" />
              新旅程
            </span>
            <span>·</span>
            <span>第 {step} / 3 步</span>
          </div>
          <h2 className="mt-2 font-display text-[26px] font-bold leading-tight text-slate-900">
            {STEPS[step - 1].label}
          </h2>
          <p className="mt-1 text-[13.5px] text-slate-500">
            {STEPS[step - 1].hint}
          </p>

          {/* Step indicator */}
          <div className="mt-4 flex items-center gap-2">
            {STEPS.map((s) => (
              <div
                key={s.id}
                className={clsx(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  s.id <= step
                    ? "bg-gradient-to-r from-sunset-400 to-sky-400"
                    : "bg-slate-200",
                )}
              />
            ))}
          </div>
        </div>

        {/* Body — animate steps */}
        <div className="relative px-7 pb-2 pt-6">
          <AnimatePresence mode="wait" initial={false}>
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ x: 32, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -32, opacity: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 28 }}
                className="space-y-5"
              >
                <div className="relative">
                  <MapPin
                    size={18}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    autoFocus
                    type="text"
                    placeholder="例如：东京 / Tokyo"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && canNext) handleNext();
                    }}
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-4 pl-11 text-center font-display text-2xl font-semibold text-slate-900 placeholder:text-slate-300 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-200"
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {QUICK_DESTINATIONS.map((d) => {
                    const active = destination === d;
                    return (
                      <motion.button
                        key={d}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => setDestination(d)}
                        className={clsx(
                          "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all",
                          active
                            ? "bg-gradient-to-br from-sunset-300 to-sky-300 text-white shadow-soft"
                            : "bg-white/80 text-slate-600 shadow-soft ring-1 ring-slate-100 hover:text-slate-900",
                        )}
                      >
                        {d}
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ x: 32, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -32, opacity: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 28 }}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-slate-500">
                      出发日
                    </span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-[14px] text-slate-700 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-200"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-slate-500">
                      返程日
                    </span>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-[14px] text-slate-700 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-200"
                    />
                  </label>
                </div>
                {startDate && endDate && endDate < startDate && (
                  <p className="-mt-2 text-[12px] text-rose-500">
                    返程日不能早于出发日
                  </p>
                )}

                <div>
                  <span className="mb-1.5 block text-[12px] font-medium text-slate-500">
                    出行目的
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {PURPOSES.map((p) => {
                      const active = purpose === p.value;
                      return (
                        <motion.button
                          key={p.value}
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => setPurpose(p.value)}
                          className={clsx(
                            "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all",
                            active
                              ? "bg-gradient-to-br from-sunset-300 to-sky-300 text-white shadow-soft"
                              : "bg-white/80 text-slate-600 shadow-soft ring-1 ring-slate-100 hover:text-slate-900",
                          )}
                        >
                          <span>{p.emoji}</span>
                          {p.value}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-slate-500">
                    想顺便备注什么？（可选）
                  </span>
                  <textarea
                    rows={3}
                    placeholder="例如：想顺路去秋叶原，需要带相机和便携三脚架……"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="resize-none rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-[14px] text-slate-700 outline-none focus:border-sky-300 focus:ring-2 focus:ring-sky-200"
                  />
                </label>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ x: 32, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -32, opacity: 0 }}
                transition={{ type: "spring", stiffness: 280, damping: 28 }}
                className="space-y-5"
              >
                <StyleSwitcher value={artStyle} onChange={setArtStyle} />
                <p className="text-center text-[12.5px] text-slate-500">
                  旅程完成后，AI 将以这种风格生成专属的目的地插画 🌅
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-7 mb-2 rounded-2xl bg-rose-50 px-4 py-2 text-[12.5px] text-rose-600 ring-1 ring-rose-100">
            {error}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-white/60 px-7 py-4">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleBack}
            disabled={step === 1 || submitting}
            className="flex items-center gap-1 rounded-xl px-3 py-2 text-[13.5px] font-medium text-slate-500 transition hover:text-slate-800 disabled:invisible"
          >
            <ArrowLeft size={15} />
            上一步
          </motion.button>

          {step < 3 ? (
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleNext}
              disabled={!canNext || submitting}
              className="group flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-sunset-400 to-sky-400 px-5 py-2.5 text-[14px] font-semibold text-white shadow-soft transition-shadow hover:shadow-pop disabled:cursor-not-allowed disabled:opacity-50"
            >
              下一步
              <ArrowRight
                size={15}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              onClick={handleSubmit}
              disabled={submitting}
              className="group flex items-center gap-1.5 rounded-2xl bg-gradient-to-br from-sunset-400 to-sky-400 px-5 py-2.5 text-[14px] font-semibold text-white shadow-soft transition-shadow hover:shadow-pop disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles
                size={15}
                className="transition-transform group-hover:rotate-12"
              />
              生成清单
            </motion.button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
