// TripPage — three-column layout: Journey | Checklist | Agent chat.
import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Suspense, lazy, useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";

import ChecklistGroup from "../components/ChecklistGroup";
import DestinationReveal from "../components/DestinationReveal";
import JourneyCanvas from "../components/JourneyCanvas";
import ProgressMeter from "../components/ProgressMeter";
import { useProgress, useTripStore } from "../store/tripStore";

// Lazy import of teammate's ChatPanel — gracefully falls back if the file
// hasn't been written yet. We use Vite's import.meta.glob which returns an
// empty object if no matching file exists at build time, so build won't fail.
type ChatPanelModule = {
  default: React.ComponentType<{ tripId: string }>;
};
const chatPanelMods = import.meta.glob<ChatPanelModule>(
  "../components/ChatPanel.tsx",
);
const ChatPanelFallback: React.ComponentType<{ tripId: string }> = () => (
  <div className="glass shadow-soft flex h-full flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center text-sm text-slate-500">
    <Sparkles size={20} className="text-slate-400" />
    <div className="font-display font-semibold text-slate-600">
      旅程助手 即将上线
    </div>
    <div className="text-xs text-slate-400">
      自然语言对话面板由队友开发中…
    </div>
  </div>
);
const ChatPanel = lazy(async () => {
  const loader = chatPanelMods["../components/ChatPanel.tsx"];
  if (loader) {
    try {
      return await loader();
    } catch (err) {
      console.warn("Failed to load ChatPanel:", err);
    }
  }
  return { default: ChatPanelFallback };
});

export default function TripPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const trip = useTripStore((s) => s.trip);
  const loading = useTripStore((s) => s.loading);
  const error = useTripStore((s) => s.error);
  const loadTrip = useTripStore((s) => s.loadTrip);
  const requestImage = useTripStore((s) => s.requestImage);
  const stopImagePolling = useTripStore((s) => s.stopImagePolling);
  const toasts = useTripStore((s) => s.toasts);
  const dismissToast = useTripStore((s) => s.dismissToast);
  const { checked, total, pct } = useProgress();

  // Load trip on mount / id change.
  useEffect(() => {
    if (tripId) loadTrip(tripId);
    return () => {
      stopImagePolling();
    };
  }, [tripId, loadTrip, stopImagePolling]);

  // 100% completion side-effects: confetti + image request.
  const celebratedRef = useRef(false);
  useEffect(() => {
    const isComplete = total > 0 && checked === total;
    if (isComplete && !celebratedRef.current) {
      celebratedRef.current = true;
      // big confetti
      const end = Date.now() + 900;
      const colors = ["#ff8fa3", "#ffb074", "#ffd97a", "#9ee493", "#86b6f6", "#c79bff"];
      const burst = () => {
        confetti({
          particleCount: 60,
          startVelocity: 45,
          spread: 90,
          ticks: 200,
          origin: { x: 0.2, y: 0.6 },
          colors,
        });
        confetti({
          particleCount: 60,
          startVelocity: 45,
          spread: 90,
          ticks: 200,
          origin: { x: 0.8, y: 0.6 },
          colors,
        });
        if (Date.now() < end) requestAnimationFrame(burst);
      };
      burst();
      // kick off image generation if not ready
      if (
        trip &&
        trip.image_status !== "ready" &&
        trip.image_status !== "generating"
      ) {
        requestImage();
      } else if (
        trip &&
        trip.image_status === "generating"
      ) {
        // resume polling if needed
        requestImage();
      }
    } else if (!isComplete) {
      celebratedRef.current = false;
    }
  }, [checked, total, trip, requestImage]);

  if (loading && !trip) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        >
          正在打开你的旅程…
        </motion.div>
      </div>
    );
  }

  if (error && !trip) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-center">
        <div className="text-4xl">😵‍💫</div>
        <div className="font-display text-lg font-bold text-slate-700">
          打开旅程失败
        </div>
        <div className="max-w-sm text-sm text-slate-500">{error}</div>
        <Link
          to="/"
          className="mt-2 rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700 shadow-soft hover:bg-white"
        >
          返回首页
        </Link>
      </div>
    );
  }

  if (!trip) return null;

  const isComplete = total > 0 && checked === total;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="mx-auto flex max-w-[1500px] items-center justify-between px-6 pt-5 pb-3 md:px-10">
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-sm text-slate-600 shadow-soft transition hover:bg-white"
        >
          <ArrowLeft size={16} />
          我的旅程
        </Link>
        <div className="text-center">
          <div className="text-[10px] uppercase tracking-[0.3em] text-slate-400">
            行前清单
          </div>
          <div className="font-display text-lg font-bold text-slate-800">
            飞往 {trip.destination}
          </div>
        </div>
        <div className="w-[88px]" />{/* spacer for symmetry */}
      </header>

      <main className="mx-auto grid max-w-[1500px] grid-cols-1 gap-5 px-4 pb-10 md:px-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(0,0.55fr)]">
        {/* LEFT: Journey + ProgressMeter (sticky) */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <div className="relative">
            <JourneyCanvas
              progress={pct}
              destination={trip.destination}
              artStyle={trip.art_style}
              imageUrl={trip.image_url}
            />
            <AnimatePresence>
              {isComplete && (
                <DestinationReveal
                  key="reveal"
                  destination={trip.destination}
                  imageUrl={trip.image_url}
                  imageStatus={trip.image_status}
                />
              )}
            </AnimatePresence>
          </div>
          <ProgressMeter checked={checked} total={total} pct={pct} />
          {(trip.start_date || trip.end_date || trip.notes) && (
            <div className="glass shadow-soft rounded-3xl p-4 text-sm text-slate-600">
              {trip.start_date && (
                <div>
                  <span className="text-slate-400">出发:</span>{" "}
                  {trip.start_date}
                  {trip.end_date && (
                    <>
                      <span className="mx-1 text-slate-300">→</span>
                      {trip.end_date}
                    </>
                  )}
                </div>
              )}
              {trip.purpose && (
                <div className="mt-1">
                  <span className="text-slate-400">目的:</span> {trip.purpose}
                </div>
              )}
              {trip.notes && (
                <div className="mt-1 line-clamp-3">
                  <span className="text-slate-400">备注:</span> {trip.notes}
                </div>
              )}
            </div>
          )}
        </div>

        {/* CENTER: Checklist */}
        <div className="flex flex-col gap-4">
          <ChecklistGroup items={trip.items} />
        </div>

        {/* RIGHT: Agent chat (lazy) */}
        <aside
          id="agent-slot"
          className="flex min-h-[60vh] flex-col gap-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start"
        >
          <Suspense
            fallback={
              <div className="glass shadow-soft flex h-full flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center text-sm text-slate-500">
                <Sparkles size={20} className="text-slate-400" />
                对话面板加载中…
              </div>
            }
          >
            <ChatPanel tripId={trip.id} />
          </Suspense>
        </aside>
      </main>

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className={`pointer-events-auto rounded-2xl px-4 py-2 text-sm shadow-pop ${
                t.kind === "error"
                  ? "bg-rose-500 text-white"
                  : t.kind === "success"
                    ? "bg-emerald-500 text-white"
                    : "bg-slate-900/85 text-white"
              }`}
              onClick={() => dismissToast(t.id)}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
