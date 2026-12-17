"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowUpRight, Loader2, RefreshCw, X } from "lucide-react";
import { cn } from "@/app/lib/utils";

/* ------------------------------------------------------------------ */
/*  Shared System Owner design tokens                                  */
/* ------------------------------------------------------------------ */

const GLOW_PRESETS: Record<string, string> = {
  blue: "rgba(56, 189, 248, 0.16)",
  emerald: "rgba(16, 185, 129, 0.16)",
  indigo: "rgba(99, 102, 241, 0.16)",
  amber: "rgba(245, 158, 11, 0.16)",
  rose: "rgba(244, 63, 94, 0.16)",
  cyan: "rgba(34, 211, 238, 0.16)",
};

export const soButtonClass = (
  variant: "primary" | "secondary" | "ghost" | "danger" | "dangerGhost" = "secondary",
  size: "sm" | "md" | "icon" = "md"
) => {
  const base =
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/40";
  const sizes = {
    sm: "h-9 px-3 text-xs font-semibold",
    md: "h-10 px-4 text-[13px] font-semibold",
    icon: "h-9 w-9 p-0",
  }[size];
  const variants = {
    primary:
      "bg-gradient-to-r from-[#2563eb] to-[#059669] text-white shadow-[0_8px_24px_-10px_rgba(37,99,235,0.8)] hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-12px_rgba(37,99,235,0.95)] hover:brightness-110",
    secondary:
      "border border-white/10 bg-white/[0.04] text-slate-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08] hover:text-white",
    ghost: "border border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-white",
    danger:
      "border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:-translate-y-0.5 hover:bg-rose-500/20 hover:text-rose-200",
    dangerGhost:
      "border border-transparent text-rose-400/80 hover:bg-rose-500/10 hover:text-rose-300",
  }[variant];
  return cn(base, sizes, variants);
};

const inputBase =
  "w-full rounded-xl border border-white/[0.08] bg-[#070a12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-all duration-150 focus:border-sky-400/50 focus:ring-2 focus:ring-sky-500/15 disabled:cursor-not-allowed disabled:opacity-50";

export const soInputClass = cn(inputBase, "h-11");
export const soTextareaClass = cn(inputBase, "min-h-[96px] resize-y leading-relaxed");
export const soTableHeadClass =
  "border-b border-white/[0.07] bg-white/[0.025] text-left text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500";
export const soTableRowClass = "border-b border-white/[0.05] transition-colors hover:bg-white/[0.03]";

/* ------------------------------------------------------------------ */
/*  Buttons                                                            */
/* ------------------------------------------------------------------ */

type SoButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
  size?: "sm" | "md" | "icon";
  loading?: boolean;
};

export function SoButton({
  variant = "secondary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: SoButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(soButtonClass(variant, size), className)}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Surface / card                                                     */
/* ------------------------------------------------------------------ */

export function SoAmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <motion.div
        className="absolute -left-24 -top-8 h-72 w-72 rounded-full bg-sky-500/[0.08] blur-3xl"
        animate={{ opacity: [0.55, 0.95, 0.55], scale: [1, 1.12, 1] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -right-20 top-36 h-80 w-80 rounded-full bg-emerald-500/[0.065] blur-3xl"
        animate={{ opacity: [0.45, 0.85, 0.45], scale: [1.08, 1, 1.08] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}
      />
      <motion.div
        className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-indigo-500/[0.05] blur-3xl"
        animate={{ opacity: [0.4, 0.75, 0.4], scale: [1, 1.1, 1] }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut", delay: 2.4 }}
      />
    </div>
  );
}

/**
 * System Owner card surface with the same 3D lift + mouse-tracking spotlight
 * used across the dashboard. Children stay direct children so `flex`/`grid`
 * layout classes on the card keep working.
 */
export function SoCard({
  className,
  children,
  padded = true,
  glowColor = "blue",
  hoverEffect = "lift",
}: {
  className?: string;
  children: React.ReactNode;
  padded?: boolean;
  glowColor?: string;
  hoverEffect?: "tilt" | "lift" | "none";
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [transform, setTransform] = React.useState(
    "perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0px)"
  );
  const [spot, setSpot] = React.useState({ x: 50, y: 50, opacity: 0 });

  const resolvedGlow = GLOW_PRESETS[glowColor] || glowColor;
  const intensity = hoverEffect === "lift" ? 2 : hoverEffect === "tilt" ? 4.5 : 0;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    if (intensity > 0) {
      const rotY = (px - 0.5) * intensity * 2;
      const rotX = (0.5 - py) * intensity * 2;
      const z = hoverEffect === "lift" ? 6 : 4;
      setTransform(
        `perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(${z}px)`
      );
    }
    setSpot({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleLeave = () => {
    setTransform("perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0px)");
    setSpot((s) => ({ ...s, opacity: 0 }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{ transform }}
      className={cn(
        "card-3d-surface relative overflow-hidden hover:border-sky-400/30",
        padded && "p-5 sm:p-6",
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 -z-10 rounded-[20px] transition-opacity duration-300"
        style={{
          opacity: spot.opacity,
          background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, ${resolvedGlow}, transparent 70%)`,
        }}
      />
      {children}
    </div>
  );
}

export function SoSectionHeader({
  title,
  description,
  icon: Icon,
  actions,
  className,
}: {
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
            <Icon className="h-4 w-4" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold tracking-tight text-white">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

type Tone = "sky" | "emerald" | "amber" | "rose" | "violet" | "slate";

export function SoStatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "sky",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: Tone;
}) {
  const tones: Record<Tone, { box: string; glow: string }> = {
    sky: { box: "border-sky-400/25 bg-sky-500/15 text-sky-300", glow: "blue" },
    emerald: { box: "border-emerald-400/25 bg-emerald-500/15 text-emerald-300", glow: "emerald" },
    amber: { box: "border-amber-400/25 bg-amber-500/15 text-amber-300", glow: "amber" },
    rose: { box: "border-rose-400/25 bg-rose-500/15 text-rose-300", glow: "rose" },
    violet: { box: "border-violet-400/25 bg-violet-500/15 text-violet-300", glow: "indigo" },
    slate: { box: "border-white/10 bg-white/[0.05] text-slate-300", glow: "blue" },
  };
  const toneStyles = tones[tone];
  return (
    <SoCard className="h-full p-5 sm:p-6" glowColor={toneStyles.glow}>
      <div className="mb-4 flex items-start justify-between">
        <span className={cn("flex h-11 w-11 items-center justify-center rounded-xl border", toneStyles.box)}>
          {Icon && <Icon className="h-5 w-5" />}
        </span>
        <ArrowUpRight className="h-4 w-4 text-slate-600" />
      </div>
      <div className="font-display text-2xl font-bold tabular-nums tracking-tight text-white sm:text-3xl">
        {value}
      </div>
      <div className="mt-1 text-sm font-medium text-slate-200">{label}</div>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </SoCard>
  );
}

/* ------------------------------------------------------------------ */
/*  Badge                                                              */
/* ------------------------------------------------------------------ */

export function SoBadge({
  tone = "slate",
  dot,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const tones: Record<Tone, string> = {
    sky: "border-sky-400/25 bg-sky-500/10 text-sky-300",
    emerald: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
    amber: "border-amber-400/25 bg-amber-500/10 text-amber-300",
    rose: "border-rose-400/25 bg-rose-500/10 text-rose-300",
    violet: "border-violet-400/25 bg-violet-500/10 text-violet-300",
    slate: "border-white/10 bg-white/[0.04] text-slate-400",
  };
  const dots: Record<Tone, string> = {
    sky: "bg-sky-400",
    emerald: "bg-emerald-400",
    amber: "bg-amber-400",
    rose: "bg-rose-400",
    violet: "bg-violet-400",
    slate: "bg-slate-500",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize",
        tones[tone],
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} />}
      {children}
    </span>
  );
}

export function statusTone(status?: string): Tone {
  switch ((status || "").toLowerCase()) {
    case "active":
    case "sent":
    case "delivered":
    case "completed":
    case "connected":
    case "healthy":
    case "ok":
    case "success":
      return "emerald";
    case "pending":
    case "warning":
    case "draft":
    case "degraded":
      return "amber";
    case "failed":
    case "error":
    case "bounced":
    case "suspended":
    case "blocked":
      return "rose";
    case "inactive":
    case "paused":
      return "slate";
    default:
      return "sky";
  }
}

/* ------------------------------------------------------------------ */
/*  Form controls                                                      */
/* ------------------------------------------------------------------ */

export function SoField({
  label,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-slate-300">
        {label}
        {required && <span className="ml-0.5 text-rose-400">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const SoInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function SoInput({ className, ...props }, ref) {
  return <input ref={ref} {...props} className={cn(soInputClass, className)} />;
});

export function SoTextarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(soTextareaClass, className)} />;
}

export function SoCheckRow({
  checked,
  onChange,
  title,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  title: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4 transition-colors hover:border-white/15 hover:bg-white/[0.04]",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 shrink-0 rounded border-white/20 bg-white/5 accent-sky-500"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white">{title}</span>
        {description && <span className="mt-0.5 block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  );
}

export function SoSwitch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-emerald-400/40 bg-gradient-to-r from-[#2563eb] to-[#059669]"
          : "border-white/10 bg-white/[0.06]"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Tabs                                                               */
/* ------------------------------------------------------------------ */

export function SoTabs<T extends string>({
  value,
  onChange,
  items,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  items: Array<{
    value: T;
    label: string;
    count?: number;
    icon?: React.ComponentType<{ className?: string }>;
  }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.025] p-1",
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium transition-all",
              active
                ? "bg-gradient-to-r from-[#2563eb]/25 to-[#059669]/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ring-1 ring-sky-400/25"
                : "text-slate-400 hover:bg-white/[0.04] hover:text-white"
            )}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-mono",
                  active ? "bg-white/10 text-sky-200" : "bg-white/[0.05] text-slate-500"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Empty / error / loading states                                     */
/* ------------------------------------------------------------------ */

export function SoEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <SoCard className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
          <Icon className="h-5 w-5" />
        </span>
      )}
      <h3 className="font-display text-base font-semibold text-white">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </SoCard>
  );
}

export function SoErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] px-4 py-3.5">
      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
      <p className="min-w-0 flex-1 text-sm text-rose-200">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/25 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/15"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function SoSpinner({ label }: { label?: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center gap-3">
      <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
      {label && <p className="text-xs font-mono uppercase tracking-wider text-slate-500">{label}</p>}
    </div>
  );
}

export function SoSkeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-white/[0.05]", className)} />;
}

/* ------------------------------------------------------------------ */
/*  Modal                                                              */
/* ------------------------------------------------------------------ */

export function SoModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "2xl";
}) {
  const widths = {
    sm: "max-w-sm",
    md: "max-w-lg",
    lg: "max-w-xl",
    xl: "max-w-2xl",
    "2xl": "max-w-3xl",
  }[size];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-start justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "relative my-6 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0a0e1a] shadow-[0_32px_72px_-16px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]",
              widths
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold tracking-tight text-white">{title}</h3>
                {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-5 py-5">{children}</div>
            {footer && (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.07] bg-white/[0.02] px-5 py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
