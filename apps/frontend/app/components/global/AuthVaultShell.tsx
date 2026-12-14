"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Zap, ShieldCheck, WifiOff, Cpu, Layers } from "lucide-react";
import { Card3D, OrbitalGlobeCanvas } from "@/app/components/global";
import { cn } from "@/app/lib/utils";

interface AuthVaultShellProps {
  children: React.ReactNode;
  headline?: string;
  subtitle?: string;
  maxWidthClass?: string;
  wideVault?: boolean;
}

const SAFEGUARDS = [
  {
    icon: WifiOff,
    title: "True Offline Vault",
    desc: "LocalDB & background sync queue keep every workflow operational.",
    tone: "text-emerald-400 bg-emerald-500/15 border-emerald-500/25",
  },
  {
    icon: ShieldCheck,
    title: "Workspace RBAC",
    desc: "Scoped JWT sessions & role-based team guardrails built in.",
    tone: "text-sky-400 bg-sky-500/15 border-sky-500/25",
  },
  {
    icon: Cpu,
    title: "AI Revenue Copilot",
    desc: "Personalized outreach cadences with instant local fallbacks.",
    tone: "text-indigo-400 bg-indigo-500/15 border-indigo-500/25",
  },
  {
    icon: Layers,
    title: "Web, PWA & Win x64",
    desc: "Consistent workspace across cloud, browser PWA, and Outflo.exe.",
    tone: "text-amber-400 bg-amber-500/15 border-amber-500/25",
  },
];

export function AuthVaultShell({
  children,
  headline = "Autonomous Outreach Vault",
  subtitle = "Sign in to orchestrate lead discovery, AI sequences, unified inbox replies, and offline-resilient campaign telemetry.",
  maxWidthClass = "max-w-5xl",
  wideVault = false,
}: AuthVaultShellProps) {
  return (
    <div className="min-h-screen bg-[#050508] text-white relative overflow-hidden flex items-center justify-center p-4 sm:p-8">
      <OrbitalGlobeCanvas opacity={0.62} variant="vault" />
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 22%, rgba(37, 99, 235, 0.14) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(5, 150, 105, 0.12) 0%, transparent 45%)",
        }}
      />

      <div
        className={cn(
          "relative z-10 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center",
          maxWidthClass
        )}
      >
        {/* Left Safeguards & Architecture Column */}
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
          className={cn(
            "hidden lg:flex flex-col gap-6",
            wideVault ? "lg:col-span-5" : "lg:col-span-6"
          )}
        >
          <Link href="/landing" className="inline-flex items-center gap-3 self-start group">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center shadow-[0_8px_24px_rgba(37,99,235,0.45)] group-hover:scale-105 transition-transform">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-display font-bold tracking-tight block leading-none">
                Outflo
              </span>
              <span className="text-[10px] font-mono text-sky-400 uppercase tracking-widest">
                Powered by SSP
              </span>
            </div>
          </Link>

          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs font-mono text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              ENCRYPTED WORKSPACE ACCESS
            </div>
            <h2 className="text-3xl xl:text-4xl font-display font-extrabold tracking-tight leading-[1.1] text-white">
              {headline}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed max-w-md">{subtitle}</p>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {SAFEGUARDS.map((item) => (
              <Card3D key={item.title} className="p-4" glowColor="blue" hoverEffect="lift">
                <div
                  className={cn(
                    "w-9 h-9 rounded-xl border flex items-center justify-center mb-3",
                    item.tone
                  )}
                >
                  <item.icon className="w-4 h-4" />
                </div>
                <div className="text-sm font-semibold text-white mb-1">{item.title}</div>
                <div className="text-xs text-slate-400 leading-relaxed">{item.desc}</div>
              </Card3D>
            ))}
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-slate-500">
            <span>Powered by SSP</span>
            <span>•</span>
            <span>MIT Licensed</span>
            <span>•</span>
            <Link href="/landing" className="text-sky-400 hover:text-sky-300 transition-colors">
              Overview →
            </Link>
          </div>
        </motion.div>

        {/* Right Frosted Obsidian Auth Vault */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06 }}
          className={cn("w-full", wideVault ? "lg:col-span-7" : "lg:col-span-6")}
        >
          <div className="glass-obsidian rounded-[24px] p-6 sm:p-8 shadow-[0_24px_80px_-16px_rgba(0,0,0,0.88)]">
            <div className="lg:hidden flex items-center justify-between mb-6 pb-4 border-b border-white/[0.07]">
              <Link href="/landing" className="inline-flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center">
                  <Zap className="w-4 h-4 text-white" />
                </div>
                <div>
                  <span className="text-lg font-display font-bold leading-none block">Outflo</span>
                  <span className="text-[10px] font-mono text-sky-400 uppercase tracking-widest">
                    Powered by SSP
                  </span>
                </div>
              </Link>
              <Link href="/landing" className="text-xs text-slate-400 hover:text-white">
                Home
              </Link>
            </div>
            {children}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
