"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useToastStore, type Toast } from "./toast-store";
import { X, CheckCircle2, AlertCircle, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/app/lib/utils";

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const styles = {
  success: {
    container: "border-emerald-500/35 bg-[#0b1314]/95 shadow-[0_18px_40px_-10px_rgba(16,185,129,0.28)]",
    icon: "text-emerald-400",
    iconBg: "bg-emerald-500/15 border border-emerald-500/30",
    bar: "bg-emerald-400",
  },
  error: {
    container: "border-rose-500/35 bg-[#150b10]/95 shadow-[0_18px_40px_-10px_rgba(244,63,94,0.28)]",
    icon: "text-rose-400",
    iconBg: "bg-rose-500/15 border border-rose-500/30",
    bar: "bg-rose-400",
  },
  warning: {
    container: "border-amber-500/35 bg-[#15120a]/95 shadow-[0_18px_40px_-10px_rgba(245,158,11,0.25)]",
    icon: "text-amber-400",
    iconBg: "bg-amber-500/15 border border-amber-500/30",
    bar: "bg-amber-400",
  },
  info: {
    container: "border-sky-500/35 bg-[#0a1019]/95 shadow-[0_18px_40px_-10px_rgba(56,189,248,0.25)]",
    icon: "text-sky-400",
    iconBg: "bg-sky-500/15 border border-sky-500/30",
    bar: "bg-sky-400",
  },
};

function ToastItem({ item, onClose }: { item: Toast; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const Icon = icons[item.type] || Info;
  const s = styles[item.type] || styles.info;
  const durationSec = (item.duration ?? (item.type === "error" ? 6000 : 4000)) / 1000;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 48, scale: 0.94 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 48, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      role="status"
      className={cn(
        "pointer-events-auto relative overflow-hidden flex items-start gap-3 p-4 rounded-2xl border backdrop-blur-2xl",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]",
        s.container
      )}
    >
      <div className={cn("p-2 rounded-xl shrink-0", s.iconBg)}>
        <Icon className={cn("w-4 h-4", s.icon)} />
      </div>

      <div className="flex-1 min-w-0 pr-1">
        <h4 className="text-sm font-semibold text-white leading-snug">{item.title}</h4>
        {item.message ? (
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed break-words">{item.message}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>

      {item.duration !== 0 && (
        <motion.div
          initial={{ scaleX: 1 }}
          animate={{ scaleX: paused ? undefined : 0 }}
          transition={{ duration: durationSec, ease: "linear" }}
          style={{ transformOrigin: "left" }}
          className={cn("absolute bottom-0 left-0 right-0 h-[2px] opacity-75", s.bar)}
        />
      )}
    </motion.div>
  );
}

/** Canonical global toast portal fixed on the right-bottom viewport edge. */
export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();
  const visibleToasts = toasts.slice(-4);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-5 right-5 z-[200] flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] max-w-sm"
    >
      <AnimatePresence mode="popLayout">
        {visibleToasts.map((t) => (
          <ToastItem key={t.id} item={t} onClose={() => removeToast(t.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}
