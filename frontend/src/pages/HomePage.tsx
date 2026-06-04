import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Plane, Sparkles } from "lucide-react";

import AppHeader from "../components/AppHeader";
import TripWizard from "../components/TripWizard";
import RecentTripCard from "../components/RecentTripCard";
import { TripApi } from "../api/client";
import type { Trip } from "../lib/types";

export default function HomePage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await TripApi.list();
        if (!cancelled) {
          setTrips(data);
          setOffline(false);
        }
      } catch (e) {
        console.warn("[HomePage] TripApi.list failed:", e);
        if (!cancelled) {
          setTrips([]);
          setOffline(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const sorted = [...trips].sort((a, b) => {
    return (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at);
  });

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Ambient backdrop blobs */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-sunset-300/35 blur-3xl" />
        <div className="absolute right-[-80px] top-40 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-mint-300/25 blur-3xl" />
      </div>

      <AppHeader />

      <main className="mx-auto w-[min(1100px,calc(100%-1.5rem))] pb-20 pt-10 sm:pt-16">
        {/* HERO */}
        <section className="relative grid grid-cols-1 items-center gap-10 md:grid-cols-[1.1fr_0.9fr]">
          <div>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[12px] font-medium text-slate-600 shadow-soft ring-1 ring-white/70 backdrop-blur"
            >
              <Sparkles size={12} className="text-sunset-400" />
              AI 帮你打包行李，永不漏带
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05 }}
              className="mt-4 font-display text-[44px] font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-[58px]"
            >
              说走就走的旅程，<br />
              <span className="bg-gradient-to-r from-sunset-500 via-sunset-400 to-sky-500 bg-clip-text text-transparent">
                从一个清单开始。
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="mt-5 max-w-[480px] text-[15.5px] leading-relaxed text-slate-600"
            >
              告诉 Pack &amp; Go 你的目的地，AI
              会生成贴心的行李清单，记住你的偏好，
              并在完成时为你绘制一张独一无二的目的地插画。
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              <motion.button
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.96, y: 0 }}
                onClick={() => setWizardOpen(true)}
                className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-sunset-500 via-sunset-400 to-sky-500 px-7 py-3.5 text-[15px] font-semibold text-white shadow-pop transition-shadow hover:shadow-[0_18px_44px_rgba(238,108,77,0.28)]"
              >
                <span className="relative z-10 flex items-center gap-2">
                  开始一段新旅程
                  <motion.span
                    animate={{ x: [0, 4, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                  >
                    ✈️
                  </motion.span>
                </span>
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              </motion.button>

              <a
                href="#recent"
                className="flex items-center gap-1 rounded-2xl bg-white/60 px-4 py-3 text-[14px] font-medium text-slate-600 shadow-soft ring-1 ring-white/70 transition hover:text-slate-900"
              >
                查看历史旅程
                <ArrowRight size={14} />
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="mt-8 flex items-center gap-4 text-[12px] text-slate-500"
            >
              <Stat number="5" label="艺术风格" />
              <div className="h-6 w-px bg-slate-200" />
              <Stat number="∞" label="智能记忆" />
              <div className="h-6 w-px bg-slate-200" />
              <Stat number="100%" label="完成时插画" />
            </motion.div>
          </div>

          {/* Hero illustration */}
          <HeroIllustration />
        </section>

        {/* RECENT */}
        <section id="recent" className="mt-20">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <h2 className="font-display text-[24px] font-bold tracking-tight text-slate-900">
                最近的旅程
              </h2>
              <p className="mt-1 text-[13px] text-slate-500">
                继续打包，或开启全新冒险。
              </p>
            </div>
            {sorted.length > 0 && (
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="hidden items-center gap-1 rounded-full bg-white/70 px-4 py-2 text-[13px] font-medium text-slate-600 shadow-soft ring-1 ring-white/70 transition hover:text-slate-900 sm:inline-flex"
              >
                <Plane size={13} className="-rotate-45" />
                新建旅程
              </button>
            )}
          </div>

          {loading ? (
            <SkeletonGrid />
          ) : sorted.length === 0 ? (
            <EmptyState offline={offline} onStart={() => setWizardOpen(true)} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sorted.map((t, i) => (
                <RecentTripCard key={t.id} trip={t} index={i} />
              ))}
            </div>
          )}
        </section>
      </main>

      <TripWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={(t) => setTrips((prev) => [t, ...prev])}
      />
    </div>
  );
}

// ----------------------------------------------------------------------

function Stat({ number, label }: { number: string; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="font-display text-base font-bold text-slate-800">{number}</span>
      <span className="text-[11px] uppercase tracking-wider text-slate-400">
        {label}
      </span>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-[200px] animate-pulse rounded-3xl bg-white/60 shadow-soft ring-1 ring-slate-100"
        />
      ))}
    </div>
  );
}

function EmptyState({
  offline,
  onStart,
}: {
  offline: boolean;
  onStart: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative grid grid-cols-1 items-center gap-6 rounded-3xl bg-white/70 px-7 py-10 shadow-soft ring-1 ring-white/70 backdrop-blur md:grid-cols-[1fr_auto] md:px-12"
    >
      <div>
        <h3 className="font-display text-[22px] font-bold text-slate-900">
          还没有旅程，开始第一次吧 ✨
        </h3>
        <p className="mt-2 max-w-[420px] text-[13.5px] leading-relaxed text-slate-500">
          {offline
            ? "暂时连不上服务器，你仍然可以点击「开始一段新旅程」预览交互流程。"
            : "告诉 AI 你要去哪里，它会为你列出一份贴心的行李清单。打包过程中的每一次勾选都是一次小小的庆祝。"}
        </p>

        <div className="mt-5 flex items-center gap-3">
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={onStart}
            className="rounded-2xl bg-gradient-to-br from-sunset-400 to-sky-400 px-5 py-2.5 text-[14px] font-semibold text-white shadow-soft hover:shadow-pop"
          >
            创建第一个旅程 →
          </motion.button>
          {offline && (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11.5px] font-medium text-amber-700 ring-1 ring-amber-100">
              离线预览模式
            </span>
          )}
        </div>
      </div>

      {/* Decorative illustration */}
      <div className="relative h-32 w-32 md:h-40 md:w-40">
        <motion.div
          animate={{ rotate: [0, 6, 0, -6, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 grid place-items-center text-6xl md:text-7xl"
        >
          🧳
        </motion.div>
        <motion.span
          animate={{ y: [0, -8, 0], rotate: [0, 6, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -right-2 -top-2 text-3xl"
        >
          ✨
        </motion.span>
        <motion.span
          animate={{ y: [0, 6, 0], rotate: [0, -4, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-1 -left-1 text-2xl"
        >
          🗺️
        </motion.span>
      </div>
    </motion.div>
  );
}

function HeroIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.1, type: "spring", stiffness: 160, damping: 22 }}
      className="relative mx-auto h-[320px] w-full max-w-[380px]"
    >
      {/* Soft glow */}
      <div className="absolute inset-0 -z-10 rounded-[36%] bg-gradient-to-br from-sunset-300/40 via-pink-200/30 to-sky-300/30 blur-2xl" />

      {/* Floating cards */}
      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-2 top-6 flex w-[150px] items-center gap-2 rounded-2xl bg-white/85 p-2.5 shadow-pop ring-1 ring-white backdrop-blur"
      >
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-mint-300 to-sky-300 text-lg">
          🧴
        </div>
        <div>
          <p className="font-display text-[12.5px] font-semibold text-slate-800">洗漱用品</p>
          <p className="text-[10.5px] text-slate-500">5 / 7 已打包</p>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
        className="absolute right-1 top-24 flex w-[160px] items-center gap-2 rounded-2xl bg-white/85 p-2.5 shadow-pop ring-1 ring-white backdrop-blur"
      >
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sunset-300 to-pink-300 text-lg">
          📷
        </div>
        <div>
          <p className="font-display text-[12.5px] font-semibold text-slate-800">相机 + 充电器</p>
          <p className="text-[10.5px] text-emerald-600">✓ 已打包</p>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: 1.1 }}
        className="absolute bottom-10 left-6 flex w-[170px] items-center gap-2 rounded-2xl bg-white/85 p-2.5 shadow-pop ring-1 ring-white backdrop-blur"
      >
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-purple-300 to-indigo-300 text-lg">
          🛂
        </div>
        <div>
          <p className="font-display text-[12.5px] font-semibold text-slate-800">护照 / 签证</p>
          <p className="text-[10.5px] text-slate-500">出行前再次确认</p>
        </div>
      </motion.div>

      {/* Center luggage emoji */}
      <motion.div
        animate={{ y: [0, -14, 0], rotate: [0, -3, 0, 3, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 grid place-items-center"
      >
        <div className="grid h-[160px] w-[160px] place-items-center rounded-[40%] bg-gradient-to-br from-sunset-300 via-pink-200 to-sky-300 text-[88px] shadow-pop ring-4 ring-white/60">
          🧳
        </div>
      </motion.div>

      {/* Tiny sparkles */}
      <motion.span
        animate={{ scale: [0.6, 1, 0.6], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-12 top-4 text-xl"
      >
        ✨
      </motion.span>
      <motion.span
        animate={{ scale: [0.6, 1, 0.6], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
        className="absolute bottom-4 right-20 text-lg"
      >
        ✨
      </motion.span>
    </motion.div>
  );
}
