import { motion } from "framer-motion";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Plane } from "lucide-react";
import clsx from "clsx";

type NavItem = { to: string; label: string };

const NAV: NavItem[] = [
  { to: "/", label: "清单" },
  { to: "/memory", label: "记忆" },
];

export default function AppHeader() {
  const { pathname } = useLocation();

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 18 }}
      className="sticky top-0 z-40 w-full"
    >
      <div className="glass mx-auto mt-3 flex w-[min(1100px,calc(100%-1.5rem))] items-center justify-between rounded-2xl px-5 py-3 shadow-soft">
        <Link to="/" className="group flex items-center gap-2.5">
          <motion.div
            whileHover={{ rotate: -8, scale: 1.05 }}
            transition={{ type: "spring", stiffness: 280, damping: 14 }}
            className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sunset-400 to-sky-400 text-white shadow-soft"
          >
            <Plane size={18} strokeWidth={2.5} className="-rotate-45" />
          </motion.div>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-[15px] font-bold tracking-tight text-slate-800">
              Pack &amp; Go
            </span>
            <span className="text-[10.5px] uppercase tracking-[0.18em] text-slate-400">
              travel checklist
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-xl bg-white/60 p-1 shadow-inner ring-1 ring-white/70">
          {NAV.map((item) => {
            const active =
              item.to === "/"
                ? pathname === "/" || pathname.startsWith("/trip")
                : pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={clsx(
                  "relative rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "text-slate-900"
                    : "text-slate-500 hover:text-slate-800",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 -z-10 rounded-lg bg-gradient-to-br from-sunset-300/70 to-sky-300/70 shadow-soft"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>
    </motion.header>
  );
}
