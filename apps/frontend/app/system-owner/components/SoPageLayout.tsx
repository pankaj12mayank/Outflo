"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ExternalLink, ShieldCheck } from "lucide-react";

export function SoPageLayout({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="w-full px-4 sm:px-6 py-6 sm:py-8 max-w-full overflow-x-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6 sm:mb-8 pb-5 border-b border-white/[0.06]">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-emerald-400 mb-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            System Owner Console
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white truncate">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">{description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/landing"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-xl bg-white/[0.03] border border-white/10 text-slate-300 hover:text-white hover:bg-white/[0.07] transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
            View site
          </Link>
          {actions}
        </div>
      </div>
      {children}
    </motion.div>
  );
}
