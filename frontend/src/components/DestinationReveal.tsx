// End-of-journey reveal overlay. Crossfades over JourneyCanvas at 100%.
import { motion } from "framer-motion";
import { Home, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useTripStore } from "../store/tripStore";

interface DestinationRevealProps {
  destination: string;
  imageUrl?: string | null;
  imageStatus: "pending" | "generating" | "ready" | "error";
}

export default function DestinationReveal({
  destination,
  imageUrl,
  imageStatus,
}: DestinationRevealProps) {
  const navigate = useNavigate();
  const uncheckAll = useTripStore((s) => s.uncheckAll);
  const requestImage = useTripStore((s) => s.requestImage);

  const ready = imageStatus === "ready" && !!imageUrl;
  const errored = imageStatus === "error";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="absolute inset-0 z-10 flex items-center justify-center"
    >
      {/* Soft backdrop overlay so canvas behind is dimmed */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-white/40 to-white/70 backdrop-blur-sm" />

      <motion.div
        initial={{ y: 16, scale: 0.94, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        transition={{
          type: "spring",
          stiffness: 220,
          damping: 24,
          delay: 0.1,
        }}
        className="relative w-[78%] max-w-[360px]"
      >
        <div className="glass shadow-pop overflow-hidden rounded-3xl border border-white/70">
          <div className="px-5 pb-2 pt-4 text-center">
            <div className="text-[10px] uppercase tracking-[0.3em] text-rose-400">
              All Set ✨
            </div>
            <div className="font-display mt-0.5 text-xl font-extrabold text-slate-800">
              {destination} 已为你准备好
            </div>
          </div>

          {/* Image area */}
          <div className="relative mx-4 mb-3 aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-rose-100 via-amber-100 to-violet-100">
            {ready ? (
              <motion.img
                key={imageUrl}
                src={imageUrl ?? ""}
                alt={destination}
                draggable={false}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.0, ease: "easeOut" }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : errored ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <div className="text-4xl">🖼️</div>
                <div className="text-sm text-slate-600">
                  画面生成失败了,请稍后再试。
                </div>
                <button
                  type="button"
                  onClick={() => requestImage()}
                  className="mt-1 rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white shadow-pop hover:bg-rose-600"
                >
                  重新生成
                </button>
              </div>
            ) : (
              <ShimmerLoading destination={destination} />
            )}
          </div>

          <div className="flex gap-3 px-5 pb-5">
            <button
              type="button"
              onClick={() => uncheckAll()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white/80 px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-soft transition hover:bg-white"
            >
              <RotateCcw size={16} />
              再玩一次
            </button>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-400 to-violet-400 px-4 py-2.5 text-sm font-semibold text-white shadow-pop transition hover:from-rose-500 hover:to-violet-500"
            >
              <Home size={16} />
              回到首页
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ShimmerLoading({ destination }: { destination: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4">
      <motion.div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.55) 50%, transparent 75%)",
          backgroundSize: "200% 100%",
        }}
        animate={{ backgroundPosition: ["100% 0%", "-100% 0%"] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
      />
      <div className="relative z-10 text-3xl">🎨</div>
      <div className="relative z-10 text-center text-sm font-medium text-slate-700">
        正在为你绘制 {destination} 的画面…
      </div>
      <div className="relative z-10 text-center text-xs text-slate-500">
        通常需要 10–20 秒
      </div>
    </div>
  );
}
