"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Sparkles, Target, Cpu, ArrowRight } from "lucide-react";
import { Card3D } from "@/app/components/global/Card3D";
import { useAISettings } from "@/app/hooks/use-ai-settings";
import { cn } from "@/app/lib/utils";

interface AIStatusRibbonProps {
  compact?: boolean;
  className?: string;
}

export function AIStatusRibbon({ compact = false, className }: AIStatusRibbonProps) {
  const { data: aiSettings, isLoading } = useAISettings();
  const providerName = aiSettings?.provider_name || (aiSettings?.provider_type === "free" ? "Outflo Free AI" : aiSettings?.provider) || "Outflo Free AI";
  const model = isLoading ? "Syncing..." : aiSettings?.model || "outflo-free-v1";
  const isFree = aiSettings?.is_free ?? true;
  const hotThreshold = aiSettings?.scoring?.hot_threshold ?? 75;
  const warmThreshold = aiSettings?.scoring?.warm_threshold ?? 50;
  const autoPers = aiSettings?.features?.auto_personalization ?? true;

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs",
          className
        )}
      >
        <span className="inline-flex items-center gap-1.5 text-sky-300 font-medium">
          <Cpu className="w-3.5 h-3.5 text-emerald-400" />
          <span>{providerName}:</span>
          <span className="font-mono text-white">{model}</span>
          {!isLoading && isFree && (
            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
              FREE
            </span>
          )}
        </span>
        <span className="text-slate-600">•</span>
        <span className="inline-flex items-center gap-1 text-slate-300">
          <Target className="w-3.5 h-3.5 text-amber-400" />
          Hot ≥ {hotThreshold} / Warm ≥ {warmThreshold}
        </span>
        <Link
          href="/app/ai"
          className="ml-auto inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-medium"
        >
          Tune AI & Scoring
          <ArrowRight className="w-3 h-3" />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={className}
    >
      <Card3D className="px-5 py-3.5" glowColor="blue" hoverEffect="lift">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-white">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <Sparkles className="w-4 h-4 text-sky-400" />
              <span>{providerName}:</span>
              <span className="font-mono text-sky-300">{model}</span>
              {!isLoading && isFree && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300 uppercase">
                  Keyless Free
                </span>
              )}
            </span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Target className="w-4 h-4 text-emerald-400" />
              Scoring Tiers:
              <span className="font-mono text-emerald-300">Hot ≥ {hotThreshold}</span>
              <span className="text-slate-500">•</span>
              <span className="font-mono text-amber-300">Warm ≥ {warmThreshold}</span>
            </span>
            <span className="hidden md:inline text-slate-600">|</span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-slate-300">
              Personalization: {autoPers ? "Active" : "Manual"}
            </span>
          </div>
          <Link
            href="/app/ai"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-emerald-300 transition-colors"
          >
            Configure AI & Scoring
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </Card3D>
    </motion.div>
  );
}
