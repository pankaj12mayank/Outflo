"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import api from "@/app/lib/api";
import {
  Zap,
  Users,
  Target,
  BarChart3,
  Shield,
  Mail,
  ArrowRight,
  Check,
  ChevronDown,
  Sparkles,
  Brain,
  TrendingUp,
  Clock,
  Calendar,
  Bot,
  Menu,
  X,
  Play,
  Database,
  WifiOff,
  Cpu,
  Layers,
  Download,
  Monitor,
  CheckCircle2,
} from "lucide-react";
import { ScrollProgress, ScrollReveal, Counter } from "@/app/components/premium/sections";
import { Card3D, OrbitalGlobeCanvas } from "@/app/components/global";
import { cn } from "@/app/lib/utils";

const DEFAULT_CONTENT = {
  hero: {
    badge: "Autonomous Revenue Engine • Powered by SSP",
    title: "Scale Your Outreach with AI That Actually Works",
    subtitle:
      "Stop wasting time on manual outreach. Outflo discovers, personalizes, and automates your entire outbound pipeline — online in the cloud or 100% offline in your desktop vault.",
    cta: "Start Free Trial",
    ctaSecondary: "Explore Autopilot",
    trustText: "No credit card required • 14-day free trial • Works Offline & Online",
  },
  features: [
    {
      icon: "Bot",
      title: "AI-Powered Personalization",
      description: "Hyper-personalized emails at scale using advanced LLMs with zero-config local template fallbacks.",
      active: true,
    },
    {
      icon: "Target",
      title: "Smart Lead Discovery",
      description: "Autonomous scraping & CRM enrichment across directories, domains, and B2B signals.",
      active: true,
    },
    {
      icon: "TrendingUp",
      title: "Behavioral Prediction",
      description: "Real-time propensity scoring ranks prospects most likely to reply and book meetings.",
      active: true,
    },
    {
      icon: "Mail",
      title: "Intelligent Sequencing",
      description: "Multi-step cadence automation with unified inbox triage, replies, and scheduling.",
      active: true,
    },
    {
      icon: "BarChart3",
      title: "Real-Time Analytics",
      description: "Deep conversion funnels, trend charts, and one-click CSV intelligence exports.",
      active: true,
    },
    {
      icon: "Shield",
      title: "True Offline Vault & Security",
      description: "Encrypted LocalDB + IndexedDB sync queue lets you work seamlessly even without internet.",
      active: true,
    },
  ],
  stats: [
    { value: "10M+", label: "Emails Delivered" },
    { value: "500K+", label: "Leads Enriched" },
    { value: "98%", label: "Inbox Placement" },
    { value: "90%", label: "Less Manual Work" },
  ],
  pricing: [
    {
      name: "Starter",
      price: "29",
      features: ["5,000 emails/month", "1,000 lead enrichments", "5 active campaigns", "Offline Desktop Mode"],
      active: true,
    },
    {
      name: "Professional",
      price: "79",
      features: [
        "25,000 emails/month",
        "10,000 enrichments",
        "Unlimited campaigns",
        "AI personalization & Copilot",
        "Priority deliverability guard",
      ],
      popular: true,
      active: true,
    },
    {
      name: "Enterprise",
      price: "199",
      features: [
        "Unlimited emails",
        "Unlimited enrichments",
        "Custom AI providers",
        "Dedicated workspace cluster",
        "RBAC, Audit Logs & API",
      ],
      active: true,
    },
  ],
  faqs: [
    {
      question: "How does Outflo reduce manual outreach work by 90%+?",
      answer:
        "Outflo combines automated prospect scraping, instant lead enrichment, AI sequence drafting, smart follow-up scheduling, and unified reply triage inside one connected workspace.",
      active: true,
    },
    {
      question: "Does Outflo really work completely offline?",
      answer:
        "Yes! Our desktop executable and PWA bundle self-hosted assets, LocalDB storage, and an automatic offline mutation queue so you can manage leads, draft emails, and inspect analytics offline, syncing cleanly when reconnected.",
      active: true,
    },
    {
      question: "What's included in lead enrichment?",
      answer:
        "Every prospect record supports verified work emails, phone numbers, company domain intelligence, propensity score (0–100), and full activity timelines.",
      active: true,
    },
    {
      question: "How does email delivery and SMTP work?",
      answer:
        "Connect any SMTP relay or send provider per workspace. Outflo handles throttling, warmup limits, replies, forwards, and real-time inbox classification.",
      active: true,
    },
    {
      question: "Is Outflo open source and customizable?",
      answer:
        "Yes! Outflo is Powered by SSP and released under the permissive MIT License with full SaaS and local deployment flexibility.",
      active: true,
    },
  ],
  footer: {
    company: "Outflo",
    email: "hello@outflo.com",
    copyright: `© ${new Date().getFullYear()} Outflo. All rights reserved.`,
  },
};

interface LandingContent {
  hero: { badge: string; title: string; subtitle: string; cta: string; ctaSecondary: string; trustText: string };
  features: { icon: string; title: string; description: string; active: boolean }[];
  stats: { value: string; label: string }[];
  pricing: { name: string; price: string; features: string[]; popular?: boolean; active: boolean }[];
  faqs: { question: string; answer: string; active: boolean }[];
  footer: { company: string; email: string; copyright: string };
}

const ICONS = {
  Bot,
  Target,
  TrendingUp,
  Mail,
  BarChart3,
  Shield,
  Sparkles,
  Brain,
  Users,
  Zap,
  Clock,
  Calendar,
} as const;

interface WindowsInstallerInfo {
  available_locally: boolean;
  filename: string;
  size_bytes: number | null;
  size_mb: number | null;
  version: string;
  sha256: string | null;
  download_url: string;
  github_release_url: string;
}

export default function LandingPage() {
  const [content, setContent] = useState<LandingContent>(DEFAULT_CONTENT);
  const [installerInfo, setInstallerInfo] = useState<WindowsInstallerInfo>({
    available_locally: false,
    filename: "Outflo-Windows-x64.zip",
    size_bytes: null,
    size_mb: null,
    version: "1.1.1",
    sha256: null,
    download_url: "/api/v1/downloads/windows-installer",
    github_release_url: "https://github.com/pankaj12mayank/Outflo/releases/latest/download/Outflo-Windows-x64.zip",
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetchContent();
  }, []);

  const fetchContent = async () => {
    try {
      const [cmsRes, plansRes, dlRes] = await Promise.allSettled([
        api.get("/api/v1/cms/landing/content", { skipGlobalErrorToast: true } as any),
        api.get("/api/v1/plans/landing", { skipGlobalErrorToast: true } as any),
        api.get("/api/v1/downloads/windows-installer/info", { skipGlobalErrorToast: true } as any),
      ]);
      if (cmsRes.status === "fulfilled" && cmsRes.value.data?.content) {
        const cms = cmsRes.value.data.content as Partial<LandingContent>;
        // Merge with defaults: a partial CMS document must never blank out
        // sections (this is what previously broke the footer).
        const merged: LandingContent = {
          ...DEFAULT_CONTENT,
          ...cms,
          hero: { ...DEFAULT_CONTENT.hero, ...(cms.hero || {}) },
          footer: { ...DEFAULT_CONTENT.footer, ...(cms.footer || {}) },
          features: cms.features?.length ? cms.features : DEFAULT_CONTENT.features,
          stats: cms.stats?.length ? cms.stats : DEFAULT_CONTENT.stats,
          pricing: cms.pricing?.length ? cms.pricing : DEFAULT_CONTENT.pricing,
          faqs: cms.faqs?.length ? cms.faqs : DEFAULT_CONTENT.faqs,
        };
        const pricing =
          plansRes.status === "fulfilled" ? plansRes.value.data?.pricing : undefined;
        if (pricing?.length) {
          merged.pricing = pricing;
        }
        setContent(merged);
      }
      if (dlRes.status === "fulfilled" && dlRes.value.data?.filename) {
        setInstallerInfo(dlRes.value.data);
      }
    } catch {
      // Fallback to static offline landing content silently
    }
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#050508] text-white overflow-x-hidden selection:bg-sky-500/30 selection:text-sky-200">
      <ScrollProgress />

      {/* Top Sticky Frosted Navigation Bar */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-[72px] bg-[#08080c]/88 backdrop-blur-2xl border-b border-white/[0.07]">
        <div className="w-full max-w-[1600px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link href="/landing" className="flex items-center gap-3 group shrink-0">
            <img
              src="/icon.svg"
              alt="Outflo"
              className="w-10 h-10 rounded-xl shadow-[0_6px_22px_rgba(37,99,235,0.42)] group-hover:scale-105 transition-transform"
            />
            <div>
              <span className="text-xl font-display font-bold tracking-tight block leading-none text-white">
                Outflo
              </span>
              <span className="text-[10px] font-mono text-sky-400/90 uppercase tracking-widest">
                Powered by SSP
              </span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <button
              type="button"
              onClick={() => scrollToSection("architecture")}
              className="text-sm text-slate-300 hover:text-white transition-colors font-medium"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("features")}
              className="text-sm text-slate-300 hover:text-white transition-colors font-medium"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("pricing")}
              className="text-sm text-slate-300 hover:text-white transition-colors font-medium"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("download")}
              className="text-sm text-emerald-300 hover:text-emerald-200 transition-colors font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Desktop .exe
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("faq")}
              className="text-sm text-slate-300 hover:text-white transition-colors font-medium"
            >
              FAQ
            </button>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="px-4 py-2 text-sm text-slate-300 hover:text-white font-medium transition-colors rounded-xl hover:bg-white/[0.05]"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-5 py-2.5 bg-gradient-to-r from-[#2563eb] to-[#059669] hover:from-[#1d4ed8] hover:to-[#047857] rounded-xl text-sm font-semibold text-white shadow-[0_8px_24px_-4px_rgba(37,99,235,0.5)] hover:shadow-[0_12px_30px_-4px_rgba(16,185,129,0.5)] hover:-translate-y-0.5 transition-all"
            >
              Start Free
            </Link>
          </div>

          <button
            type="button"
            aria-label="Toggle mobile menu"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 hover:bg-white/5 rounded-xl transition-colors"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-t border-white/10 bg-[#08080c]/98 backdrop-blur-2xl overflow-hidden"
            >
              <div className="px-6 py-5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    scrollToSection("architecture");
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2.5 text-slate-300 hover:text-white text-base"
                >
                  Architecture
                </button>
                <button
                  type="button"
                  onClick={() => {
                    scrollToSection("features");
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2.5 text-slate-300 hover:text-white text-base"
                >
                  Features
                </button>
                <button
                  type="button"
                  onClick={() => {
                    scrollToSection("pricing");
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2.5 text-slate-300 hover:text-white text-base"
                >
                  Pricing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    scrollToSection("download");
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2.5 text-emerald-300 hover:text-emerald-200 text-base font-medium"
                >
                  Download Windows .exe
                </button>
                <button
                  type="button"
                  onClick={() => {
                    scrollToSection("faq");
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2.5 text-slate-300 hover:text-white text-base"
                >
                  FAQ
                </button>
                <div className="pt-3 border-t border-white/10 flex flex-col gap-2.5">
                  <Link href="/login" className="block py-2.5 text-slate-300 hover:text-white text-base">
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="block px-5 py-3 bg-gradient-to-r from-[#2563eb] to-[#059669] rounded-xl text-center font-semibold text-white"
                  >
                    Start Free
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero Section with 3D WebGL Earth Globe Backdrop */}
      <section className="pt-36 pb-24 px-4 sm:px-6 relative overflow-hidden isolate">
        <OrbitalGlobeCanvas opacity={0.94} variant="hero" />
        <div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(circle at 38% 45%, rgba(5, 5, 8, 0.72) 0%, rgba(5, 5, 8, 0.35) 55%, rgba(5, 5, 8, 0.1) 100%)",
          }}
        />

        <div className="w-full max-w-6xl mx-auto text-center relative z-20 drop-shadow-[0_2px_24px_rgba(0,0,0,0.85)]">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/[0.05] border border-white/15 backdrop-blur-xl mb-8">
            <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Engine Live
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="text-xs text-slate-300 font-medium">{content.hero.badge}</span>
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-[74px] font-display font-extrabold mb-7 leading-[1.03] tracking-[-0.045em] text-white">
            Scale Your Outreach with{" "}
            <span className="text-gradient-emerald">AI That Actually Works</span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-300 mb-10 max-w-2xl mx-auto leading-relaxed">
            {content.hero.subtitle}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
            <Link
              href="/register"
              className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-[#2563eb] to-[#059669] hover:from-[#1d4ed8] hover:to-[#047857] rounded-xl font-bold text-base text-white text-center shadow-[0_12px_36px_-8px_rgba(37,99,235,0.55)] hover:shadow-[0_16px_42px_-8px_rgba(16,185,129,0.55)] transition-all hover:-translate-y-0.5 flex items-center justify-center gap-3"
            >
              {content.hero.cta}
              <ArrowRight className="w-5 h-5" />
            </Link>
            <button
              type="button"
              onClick={() => scrollToSection("download")}
              className="w-full sm:w-auto px-7 py-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-emerald-400/35 hover:border-emerald-400/60 font-semibold text-base text-white transition-all flex items-center justify-center gap-2.5 backdrop-blur-xl shadow-[0_10px_28px_-10px_rgba(16,185,129,0.35)]"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              Download Windows .exe
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("architecture")}
              className="w-full sm:w-auto px-7 py-4 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/20 hover:border-sky-400/40 font-semibold text-base text-white transition-all flex items-center justify-center gap-2.5 backdrop-blur-xl"
            >
              <Play className="w-4 h-4 text-sky-400 fill-sky-400" />
              {content.hero.ctaSecondary}
            </button>
          </div>

          <p className="text-sm font-mono text-slate-400">{content.hero.trustText}</p>
        </div>

        {/* Hero KPI Bento Row */}
        <div className="w-full max-w-6xl mx-auto mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
          {content.stats.map((stat, i) => (
            <Card3D
              key={stat.label}
              className="p-6 text-center"
              glowColor={i % 2 === 0 ? "blue" : "emerald"}
              hoverEffect="tilt"
            >
              <div className="text-3xl md:text-4xl font-display font-extrabold text-gradient-emerald tabular-nums mb-1">
                <Counter
                  end={parseInt(stat.value.replace(/[^0-9]/g, "")) || 0}
                  duration={700}
                  startOnVisible={false}
                  suffix={stat.value.replace(/[0-9]/g, "")}
                />
              </div>
              <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">{stat.label}</div>
            </Card3D>
          ))}
        </div>
      </section>

      {/* Bento Intelligence Architecture Showcase */}
      <section id="architecture" className="py-20 px-4 sm:px-6 relative">
        <div className="w-full max-w-[1600px] mx-auto">
          <ScrollReveal animation="slide-up" className="text-center mb-14">
            <span className="inline-block text-xs font-mono uppercase tracking-[0.2em] text-emerald-400 mb-3">
              Command Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-4">
              Built like an autonomous mission cockpit
            </h2>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">
              Every outreach workflow — prospecting, enrichment, sequences, unified inbox, and offline sync — wired cleanly into one zero-friction engine.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card3D className="lg:col-span-7 p-7 flex flex-col justify-between" glowColor="blue" hoverEffect="lift">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/25 text-xs font-mono text-sky-300 mb-5">
                  <Cpu className="w-3.5 h-3.5" />
                  AUTONOMOUS PIPELINE ENGINE
                </div>
                <h3 className="text-2xl font-display font-bold text-white mb-3">
                  Eliminate 90%+ of repetitive outbound tasks
                </h3>
                <p className="text-slate-400 leading-relaxed mb-6">
                  Scrape B2B accounts, enrich emails and job titles, score buyer intent automatically, and launch multi-step personalized cadences that pause the instant a prospect replies.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.07]">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="text-xs font-mono text-slate-500">Sync Latency</div>
                  <div className="text-lg font-bold text-sky-300">&lt; 50ms Local</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="text-xs font-mono text-slate-500">Reply Action</div>
                  <div className="text-lg font-bold text-emerald-400">Auto-Route</div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="text-xs font-mono text-slate-500">Desktop App</div>
                  <div className="text-lg font-bold text-indigo-300">Win x64 .exe</div>
                </div>
              </div>
            </Card3D>

            <Card3D className="lg:col-span-5 p-7 flex flex-col justify-between" glowColor="emerald" hoverEffect="lift">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-xs font-mono text-emerald-300 mb-5">
                  <WifiOff className="w-3.5 h-3.5" />
                  100% OFFLINE RESILIENT
                </div>
                <h3 className="text-2xl font-display font-bold text-white mb-3">
                  Runs smoothly online & offline
                </h3>
                <p className="text-slate-400 leading-relaxed mb-6">
                  Zero external CDN dependencies. Self-hosted typography, encrypted JSON LocalDB, PWA App Shell cache, and background mutation queueing mean Outflo never stalls.
                </p>
              </div>
              <div className="space-y-2.5">
                {[
                  { icon: Database, label: "LocalDB + MongoDB dual storage engine" },
                  { icon: Layers, label: "Zero-config Windows desktop & Docker bundle" },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-sm text-slate-300"
                  >
                    <item.icon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </Card3D>
          </div>
        </div>
      </section>

      {/* Features Bento Grid */}
      <section id="features" className="py-24 px-4 sm:px-6 relative">
        <div className="w-full max-w-[1600px] mx-auto">
          <ScrollReveal animation="slide-up" className="text-center mb-16">
            <span className="inline-block text-xs font-mono uppercase tracking-[0.2em] text-sky-400 mb-3">
              Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-4">
              Everything you need to scale outreach
            </h2>
            <p className="text-slate-400 text-lg max-w-2xl mx-auto">
              Crafted with precision telemetry, frosted glass aesthetics, and connected workflows
            </p>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.features
              .filter((f) => f.active)
              .map((feature, i) => {
                const IconComponent = ICONS[feature.icon as keyof typeof ICONS] ?? Bot;
                const glow = i % 3 === 0 ? "blue" : i % 3 === 1 ? "emerald" : "indigo";
                return (
                  <ScrollReveal key={feature.title} animation="slide-up" delay={i * 45}>
                    <Card3D className="p-7 h-full" glowColor={glow} hoverEffect="tilt">
                      <div
                        className={cn(
                          "w-12 h-12 rounded-2xl flex items-center justify-center mb-5 border",
                          glow === "blue"
                            ? "bg-sky-500/15 border-sky-500/25 text-sky-400"
                            : glow === "emerald"
                            ? "bg-emerald-500/15 border-emerald-500/25 text-emerald-400"
                            : "bg-indigo-500/15 border-indigo-500/25 text-indigo-400"
                        )}
                      >
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <h3 className="text-xl font-display font-bold mb-2.5 text-white">{feature.title}</h3>
                      <p className="text-slate-400 text-sm leading-relaxed">{feature.description}</p>
                    </Card3D>
                  </ScrollReveal>
                );
              })}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 px-4 sm:px-6">
        <div className="w-full max-w-[1600px] mx-auto">
          <ScrollReveal animation="slide-up" className="text-center mb-16">
            <span className="inline-block text-xs font-mono uppercase tracking-[0.2em] text-emerald-400 mb-3">
              Transparent Plans
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-4">
              Simple, predictable pricing
            </h2>
            <p className="text-slate-400 text-lg">Choose the workspace capacity that fits your growth team</p>
          </ScrollReveal>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {content.pricing
              .filter((p) => p.active)
              .map((plan, i) => (
                <ScrollReveal key={plan.name} animation="slide-up" delay={i * 75} className="flex">
                  <Card3D
                    className={cn(
                      "p-8 flex flex-col w-full relative",
                      plan.popular && "border-sky-500/40 shadow-[0_20px_60px_-15px_rgba(37,99,235,0.3)]"
                    )}
                    glowColor={plan.popular ? "emerald" : "blue"}
                    hoverEffect="lift"
                  >
                    {plan.popular && (
                      <div className="mb-4 inline-flex self-start items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#2563eb] to-[#059669] text-xs font-bold uppercase tracking-wider text-white">
                        <Sparkles className="w-3.5 h-3.5" />
                        Most Popular
                      </div>
                    )}
                    <div className="mb-7">
                      <h3 className="text-xl font-display font-bold text-white mb-2">{plan.name}</h3>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl md:text-5xl font-display font-extrabold text-white tabular-nums">
                          ${plan.price}
                        </span>
                        <span className="text-slate-400 text-sm">/month</span>
                      </div>
                    </div>
                    <ul className="space-y-3.5 mb-8 flex-1">
                      {plan.features.map((feature, j) => (
                        <li key={j} className="flex items-start gap-3 text-sm text-slate-300">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      href="/register"
                      className={cn(
                        "block w-full py-3.5 rounded-xl font-semibold text-center transition-all text-sm",
                        plan.popular
                          ? "bg-gradient-to-r from-[#2563eb] to-[#059669] text-white shadow-lg shadow-blue-600/25 hover:brightness-110"
                          : "bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white"
                      )}
                    >
                      Get Started
                    </Link>
                  </Card3D>
                </ScrollReveal>
              ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-24 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal animation="slide-up" className="text-center mb-14">
            <span className="inline-block text-xs font-mono uppercase tracking-[0.2em] text-sky-400 mb-3">
              Questions & Answers
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-slate-400 text-lg">Everything you need to know about running Outflo</p>
          </ScrollReveal>

          <div className="space-y-3.5">
            {content.faqs
              .filter((f) => f.active)
              .map((faq, i) => {
                const isOpen = openFaq === i;
                return (
                  <div
                    key={i}
                    className={cn(
                      "glass-obsidian rounded-[20px] overflow-hidden transition-all",
                      isOpen && "border-sky-500/30"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <span className="font-display font-semibold text-base sm:text-lg text-white">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={cn(
                          "w-5 h-5 text-slate-400 shrink-0 transition-transform duration-300",
                          isOpen && "rotate-180 text-emerald-400"
                        )}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <div className="px-6 pb-6 pt-1 text-slate-400 text-sm sm:text-base leading-relaxed border-t border-white/[0.05]">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* Windows Desktop Installer Section */}
      <section id="download" className="py-20 px-4 sm:px-6 scroll-mt-20">
        <div className="w-full max-w-6xl mx-auto">
          <Card3D className="p-8 sm:p-12 relative overflow-hidden" glowColor="blue" hoverEffect="lift">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-500/10 border border-blue-400/25 text-xs font-mono text-sky-300 uppercase tracking-wider">
                  <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                  Windows x64 Desktop Vault • v{installerInfo.version}
                </div>

                <h2 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-white">
                  Run <span className="text-gradient-emerald">Outflo.exe</span> 100% Locally &amp; Offline
                </h2>

                <p className="text-slate-300 text-base leading-relaxed">
                  Install the native Windows bundle powered by the same Obsidian Glass UI, AI Scoring Engine, and LocalDB SQLite vault — no cloud lock-in or external database required.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {[
                    "1. Extract Outflo-Windows-x64.zip",
                    "2. Launch Outflo.exe (Zero Setup)",
                    "3. Works Offline & PWA Mode",
                  ].map((step) => (
                    <div
                      key={step}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs font-medium text-slate-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <a
                    href={installerInfo.download_url}
                    download={installerInfo.filename}
                    className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-gradient-to-r from-[#2563eb] to-[#059669] hover:from-[#1d4ed8] hover:to-[#047857] rounded-xl font-bold text-sm sm:text-base text-white whitespace-nowrap shrink-0 shadow-[0_12px_34px_-8px_rgba(37,99,235,0.55)] hover:shadow-[0_16px_40px_-8px_rgba(16,185,129,0.5)] transition-all hover:-translate-y-0.5"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Download Outflo.exe (.zip)</span>
                    {installerInfo.size_mb ? (
                      <span className="text-xs font-mono bg-black/25 px-2 py-0.5 rounded-md whitespace-nowrap">
                        {installerInfo.size_mb} MB
                      </span>
                    ) : null}
                  </a>
                  <a
                    href={installerInfo.github_release_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 font-semibold text-sm text-slate-200 hover:text-white whitespace-nowrap shrink-0 transition-all"
                  >
                    GitHub Releases
                    <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />
                  </a>
                </div>

                {installerInfo.sha256 ? (
                  <p className="text-[11px] font-mono text-slate-500 break-all">
                    SHA-256: {installerInfo.sha256}
                  </p>
                ) : null}
              </div>

              <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-[#070910]/90 border border-white/10 shadow-inner">
                <div className="relative mb-4">
                  <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-blue-600/30 to-emerald-500/30 blur-2xl" />
                  <img
                    src="/icon.svg"
                    alt="Outflo Desktop App Icon"
                    className="relative w-24 h-24 rounded-2xl shadow-[0_18px_45px_rgba(37,99,235,0.45)] border border-white/15"
                  />
                </div>
                <div className="text-center space-y-1">
                  <div className="text-lg font-display font-bold text-white">Outflo.exe</div>
                  <div className="text-xs font-mono text-emerald-400">
                    {installerInfo.available_locally
                      ? "Verified Local Installer Ready"
                      : "Official Windows Release Asset"}
                  </div>
                  <div className="text-[11px] text-slate-400 pt-1">
                    FastAPI + Next.js Standalone + SQLite LocalDB
                  </div>
                </div>
              </div>
            </div>
          </Card3D>
        </div>
      </section>

      {/* Bottom CTA Card */}
      <section className="py-20 px-4 sm:px-6">
        <div className="w-full max-w-6xl mx-auto">
          <Card3D className="p-10 sm:p-16 text-center" glowColor="emerald" hoverEffect="lift">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold tracking-tight mb-5 text-white">
              Ready to launch your <span className="text-gradient-emerald">autonomous engine</span>?
            </h2>
            <p className="text-lg text-slate-400 mb-9 max-w-2xl mx-auto">
              Deploy locally in seconds or scale globally in the cloud — build pipeline effortlessly with Outflo.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2.5 px-8 py-4 bg-gradient-to-r from-[#2563eb] to-[#059669] hover:from-[#1d4ed8] hover:to-[#047857] rounded-xl font-bold text-base text-white shadow-xl shadow-blue-600/25 transition-all hover:-translate-y-0.5"
              >
                Start Your Free Trial
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 font-semibold text-base text-white transition-all"
              >
                Open Workspace Vault
              </Link>
            </div>
          </Card3D>
        </div>
      </section>

      {/* Obsidian Multi-Column Footer */}
      <footer className="py-12 px-4 sm:px-6 bg-[#09090e] border-t border-white/[0.06]">
        <div className="w-full max-w-[1600px] mx-auto grid grid-cols-2 gap-x-6 gap-y-9 md:grid-cols-6 items-start">
          <div className="col-span-2 min-w-0 space-y-3">
            <div className="flex items-center gap-3">
              <img src="/icon.svg" alt="Outflo" className="w-9 h-9 rounded-xl shadow-md shrink-0" />
              <span className="text-lg font-display font-bold text-white truncate">{content.footer.company}</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md" suppressHydrationWarning>
              {content.footer.copyright}
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.07] text-xs font-mono text-emerald-400">
              Powered by SSP • MIT License
            </div>
          </div>

          <div className="min-w-0 space-y-2.5 text-sm">
            <div className="font-semibold text-white">Platform</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <Link href="/login" className="hover:text-white transition-colors">Workspace Login</Link>
              <Link href="/register" className="hover:text-white transition-colors">Create Workspace</Link>
              <Link href="/offline" className="hover:text-white transition-colors">Offline Status</Link>
              <a href={installerInfo.download_url} download={installerInfo.filename} className="hover:text-emerald-300 transition-colors">
                Download Windows .exe
              </a>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5 text-sm">
            <div className="font-semibold text-white">Product</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <button
                type="button"
                onClick={() => scrollToSection("features")}
                className="text-left hover:text-white transition-colors"
              >
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("pricing")}
                className="text-left hover:text-white transition-colors"
              >
                Pricing Plans
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5 text-sm">
            <div className="font-semibold text-white">Contact</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <a href={`mailto:${content.footer.email}`} className="hover:text-white transition-colors break-all">
                {content.footer.email}
              </a>
            </div>
          </div>

          <div className="min-w-0 space-y-2.5 text-sm">
            <div className="font-semibold text-white">Legal</div>
            <div className="flex flex-col gap-2 text-slate-400">
              <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
              <Link href="/cookies" className="hover:text-white transition-colors">Cookies</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
