"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { SoAmbientBackground } from "@/app/system-owner/components/so-ui";

export function SoPageLayout({
  title,
  description,
  actions,
  children,
  icon: Icon,
  backHref,
  backLabel = "Back",
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="relative isolate mx-auto w-full max-w-[1600px] overflow-x-hidden px-2.5 py-4 sm:px-3 sm:py-5 lg:px-4 lg:py-5"
    >
      <SoAmbientBackground />

      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.26, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
        className="relative mb-4 flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-all hover:-translate-x-0.5 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </Link>
          )}
          <div className="flex items-center gap-2.5">
            {Icon && (
              <motion.span
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/25 bg-gradient-to-br from-sky-500/20 to-emerald-500/10 text-sky-300 shadow-[0_0_24px_-8px_rgba(56,189,248,0.55)]"
              >
                <Icon className="h-[18px] w-[18px]" />
              </motion.span>
            )}
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[28px] sm:leading-tight">
              {title}
            </h1>
          </div>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        )}
        <motion.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-x-0 -bottom-px h-px origin-left bg-gradient-to-r from-sky-500/70 via-emerald-500/60 to-transparent"
        />
      </motion.header>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="relative space-y-5"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
