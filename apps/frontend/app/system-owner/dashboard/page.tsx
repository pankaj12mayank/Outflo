"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  CreditCard,
  DollarSign,
  FileText,
  HeartPulse,
  Layers,
  Mail,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { Card3D } from "@/app/components/global";
import { SoAmbientBackground } from "@/app/system-owner/components/so-ui";
import api from "@/app/lib/api";

interface DashboardData {
  overview?: {
    total_users?: number;
    total_organizations?: number;
    total_leads?: number;
    total_campaigns?: number;
    active_campaigns?: number;
    emails_sent?: number;
    total_meetings?: number;
    scraping_jobs?: number;
    scraping_completed?: number;
    workers_active?: number;
  };
  subscriptions?: {
    mrr?: number;
    arr?: number;
    total_subscriptions?: number;
    avg_subscription_value?: number;
  };
  revenue?: {
    total_revenue?: number;
    total_new_subscriptions?: number;
    avg_revenue_per_day?: number;
    daily_breakdown?: Array<{ date: string; revenue: number; new_subscriptions?: number }>;
  };
  ai_usage?: {
    total_generations?: number;
    today_generations?: number;
    today_tokens?: number;
    weekly_generations?: number;
    weekly_tokens?: number;
    model_usage?: Array<{ model: string; count: number; tokens: number }>;
  };
  smtp?: {
    total_configs?: number;
    active_configs?: number;
    emails_sent_24h?: number;
    emails_failed_24h?: number;
    bounce_rate?: number;
    delivery_rate?: number;
  };
  scraping?: {
    total_jobs?: number;
    jobs_24h?: number;
    completed_24h?: number;
    failed_24h?: number;
    success_rate?: number;
  };
  workers?: {
    active_workers?: number;
    pending_tasks?: number;
    completed_1h?: number;
    failed_1h?: number;
    success_rate?: number;
  };
  queue?: {
    total_tasks_24h?: number;
  };
  campaigns?: {
    total_campaigns?: number;
    active_campaigns?: number;
    total_recipients?: number;
    emails_sent?: number;
    open_rate?: number;
    click_rate?: number;
    reply_rate?: number;
  };
  leads?: {
    total_leads?: number;
    leads_30d?: number;
    sources?: Array<{ source: string; count: number }>;
  };
  meetings?: {
    total_meetings?: number;
    meetings_30d?: number;
    completed_30d?: number;
    completion_rate?: number;
  };
  generated_at?: string;
}

function formatNumber(value: number | undefined): string {
  if (!value) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

function formatCurrency(value: number | undefined): string {
  if (!value) return "$0";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function clampPercent(value: number | undefined): number {
  if (!value || Number.isNaN(value)) return 0;
  return Math.min(Math.max(value, 0), 100);
}

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-white/[0.06] ${className || ""}`} />;
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  loading,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "sky" | "emerald" | "amber" | "violet";
  loading?: boolean;
}) {
  const tones = {
    sky: {
      icon: "text-sky-300",
      box: "bg-sky-500/15 border-sky-400/25",
      glow: "blue",
    },
    emerald: {
      icon: "text-emerald-300",
      box: "bg-emerald-500/15 border-emerald-400/25",
      glow: "emerald",
    },
    amber: {
      icon: "text-amber-300",
      box: "bg-amber-500/15 border-amber-400/25",
      glow: "amber",
    },
    violet: {
      icon: "text-violet-300",
      box: "bg-violet-500/15 border-violet-400/25",
      glow: "indigo",
    },
  }[tone];

  if (loading) {
    return (
      <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.03] p-5">
        <Skeleton className="mb-5 h-11 w-11 rounded-xl" />
        <Skeleton className="mb-2 h-8 w-24" />
        <Skeleton className="h-4 w-32" />
      </div>
    );
  }

  return (
    <Card3D className="h-full p-5 sm:p-6" glowColor={tones.glow} hoverEffect="lift">
      <div className="mb-4 flex items-start justify-between">
        <div className={`flex h-11 w-11 items-center justify-center rounded-xl border ${tones.box}`}>
          <Icon className={`h-5 w-5 ${tones.icon}`} />
        </div>
        <ArrowUpRight className="h-4 w-4 text-slate-600" />
      </div>
      <div className="font-display text-2xl font-bold tabular-nums text-white sm:text-3xl">
        {value}
      </div>
      <div className="mt-1 text-sm font-medium text-slate-200">{label}</div>
      <div className="mt-0.5 text-xs text-slate-500">{hint}</div>
    </Card3D>
  );
}

function ProgressRow({
  label,
  value,
  suffix = "%",
  barClass = "from-sky-500 to-emerald-400",
}: {
  label: string;
  value: number;
  suffix?: string;
  barClass?: string;
}) {
  const pct = clampPercent(value);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-xs font-semibold text-white">
          {value.toFixed(1)}
          {suffix}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barClass} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function MiniMetric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-slate-500">
        <Icon className="h-3.5 w-3.5 text-sky-400" />
        {label}
      </div>
      <div className="font-display text-xl font-bold tabular-nums text-white">{value}</div>
    </div>
  );
}

function ServiceCard({
  title,
  icon: Icon,
  status,
  statusTone,
  primaryLabel,
  primaryValue,
  stats,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  status: string;
  statusTone: "good" | "warn" | "muted";
  primaryLabel: string;
  primaryValue: string;
  stats: Array<{ label: string; value: string }>;
}) {
  const statusClasses = {
    good: "bg-emerald-500/10 text-emerald-300 border-emerald-400/20",
    warn: "bg-amber-500/10 text-amber-300 border-amber-400/20",
    muted: "bg-slate-500/10 text-slate-400 border-slate-400/20",
  }[statusTone];

  return (
    <Card3D className="h-full p-5" glowColor="blue" hoverEffect="lift">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
            <Icon className="h-4 w-4" />
          </span>
          <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-semibold ${statusClasses}`}>
          {status}
        </span>
      </div>
      <div className="mb-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
          {primaryLabel}
        </div>
        <div className="font-display text-2xl font-bold tabular-nums text-white">
          {primaryValue}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-white/[0.05] bg-white/[0.025] px-3 py-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">{stat.label}</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200">{stat.value}</div>
          </div>
        ))}
      </div>
    </Card3D>
  );
}

const QUICK_ACTIONS = [
  { href: "/system-owner/organizations", label: "Organizations", description: "Members & plans", icon: Building2 },
  { href: "/system-owner/plans", label: "Pricing Plans", description: "Limits & features", icon: Layers },
  { href: "/system-owner/payments", label: "Billing", description: "Gateways & history", icon: Wallet },
  { href: "/system-owner/smtp", label: "SMTP", description: "Delivery server", icon: Mail },
  { href: "/system-owner/email", label: "Email Engine", description: "Queue & triggers", icon: Zap },
  { href: "/system-owner/cms", label: "Landing Page", description: "Public site content", icon: FileText },
  { href: "/system-owner/notifications", label: "Notifications", description: "Alerts & logs", icon: Bell },
  { href: "/system-owner/ai-providers", label: "AI Providers", description: "Models & keys", icon: Cpu },
];

export default function SystemOwnerDashboard() {
  const { user } = useSystemOwnerAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("system_owner_token") : null;
      const response = await api.get("/api/v1/system-owner-dashboard/comprehensive", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      setData(response.data || {});
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      setError("Failed to load dashboard data. Check your system owner session and retry.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const overview = data?.overview || {};
  const subscriptions = data?.subscriptions || {};
  const revenue = data?.revenue || {};
  const campaigns = data?.campaigns || {};
  const leads = data?.leads || {};
  const meetings = data?.meetings || {};
  const smtp = data?.smtp || {};
  const workers = data?.workers || {};
  const scraping = data?.scraping || {};
  const aiUsage = data?.ai_usage || {};
  const queue = data?.queue || {};

  const dailyRevenue = revenue.daily_breakdown || [];
  const maxRevenue = Math.max(...dailyRevenue.map((d) => d.revenue || 0), 1);
  const leadSources = leads.sources || [];

  const deliveryRate = smtp.delivery_rate ?? 0;
  const smtpHealthy = (smtp.active_configs ?? 0) > 0;
  const smtpTone: "good" | "warn" | "muted" = !smtpHealthy
    ? "muted"
    : deliveryRate >= 95
      ? "good"
      : "warn";

  const workerSuccess = workers.success_rate ?? 0;
  const scrapingSuccess = scraping.success_rate ?? 0;

  return (
    <div className="relative isolate mx-auto w-full max-w-[1600px] space-y-5 overflow-x-hidden px-2.5 py-4 sm:px-3 sm:py-5 lg:px-4 lg:py-5">
      <SoAmbientBackground />
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-sky-400/20 bg-sky-500/10 px-2.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-sky-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Control Plane • Live Overview
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Welcome back, {user?.full_name?.split(" ")[0] || "System Owner"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Everything happening across organizations, revenue, campaigns, and infrastructure in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/system-owner/health"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0f172a]/70 px-3.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white"
          >
            <HeartPulse className="h-3.5 w-3.5 text-emerald-400" />
            System Health
          </Link>
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#059669] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_-8px_rgba(37,99,235,0.7)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-500/25 bg-red-500/[0.08] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="text-sm font-medium text-red-200">{error}</p>
              {lastUpdated && (
                <p className="mt-0.5 text-xs text-red-300/70">
                  Showing last successful snapshot from {lastUpdated.toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchData(true)}
            className="shrink-0 rounded-xl border border-red-400/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Organizations"
          value={formatNumber(overview.total_organizations)}
          hint={`${formatNumber(overview.total_users)} total users`}
          icon={Building2}
          tone="sky"
          loading={loading && !data}
        />
        <StatCard
          label="Total Users"
          value={formatNumber(overview.total_users)}
          hint={`${formatNumber(overview.total_organizations)} active orgs`}
          icon={Users}
          tone="violet"
          loading={loading && !data}
        />
        <StatCard
          label="Total Leads"
          value={formatNumber(overview.total_leads)}
          hint={`${formatNumber(leads.leads_30d)} captured in last 30 days`}
          icon={Target}
          tone="amber"
          loading={loading && !data}
        />
        <StatCard
          label="Active Campaigns"
          value={formatNumber(overview.active_campaigns)}
          hint={`${formatNumber(campaigns.total_campaigns ?? overview.total_campaigns)} campaigns total`}
          icon={Zap}
          tone="emerald"
          loading={loading && !data}
        />
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.03] p-6 xl:col-span-2">
            <Skeleton className="mb-5 h-6 w-48" />
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-48 rounded-xl" />
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.03] p-6">
            <Skeleton className="mb-5 h-6 w-36" />
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-xl" />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Revenue + System pulse */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <Card3D className="p-5 sm:p-6 xl:col-span-2" glowColor="blue" hoverEffect="lift">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <DollarSign className="h-5 w-5 text-emerald-400" />
                    Revenue & Subscriptions
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Recurring revenue from active organization plans
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-emerald-300">
                  <TrendingUp className="h-3 w-3" />
                  Last 30 days
                </span>
              </div>

              <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <MiniMetric label="MRR" value={formatCurrency(subscriptions.mrr)} icon={DollarSign} />
                <MiniMetric label="ARR" value={formatCurrency(subscriptions.arr)} icon={TrendingUp} />
                <MiniMetric
                  label="Subscriptions"
                  value={formatNumber(subscriptions.total_subscriptions)}
                  icon={CreditCard}
                />
                <MiniMetric
                  label="Avg / Sub"
                  value={formatCurrency(subscriptions.avg_subscription_value)}
                  icon={BarChart3}
                />
              </div>

              {dailyRevenue.length > 0 ? (
                <>
                  <div className="flex h-44 items-end gap-1.5 sm:gap-2">
                    {dailyRevenue.slice(-14).map((day, i) => (
                      <div key={`${day.date}-${i}`} className="group flex h-full min-w-0 flex-1 flex-col items-center gap-2">
                        <div className="relative flex w-full flex-1 items-end">
                          <div
                            title={`${day.date}: ${formatCurrency(day.revenue)}`}
                            className="w-full rounded-t-md bg-gradient-to-t from-sky-600/45 via-sky-400/60 to-emerald-300/75 transition-all duration-300 group-hover:from-sky-500 group-hover:to-emerald-300"
                            style={{
                              height: `${Math.max(((day.revenue || 0) / maxRevenue) * 100, 4)}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">
                          {new Date(day.date).getDate()}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs text-slate-500">
                    <span>
                      New subscriptions:{" "}
                      <span className="font-mono font-semibold text-slate-300">
                        {formatNumber(revenue.total_new_subscriptions)}
                      </span>
                    </span>
                    <span>
                      Avg revenue / day:{" "}
                      <span className="font-mono font-semibold text-slate-300">
                        {formatCurrency(revenue.avg_revenue_per_day)}
                      </span>
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] text-center">
                  <DollarSign className="mb-2 h-8 w-8 text-slate-600" />
                  <p className="text-sm font-medium text-slate-400">No revenue activity yet</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Active plan subscriptions will appear here as organizations upgrade.
                  </p>
                </div>
              )}
            </Card3D>

            <Card3D className="p-5 sm:p-6" glowColor="emerald" hoverEffect="lift">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                    <Activity className="h-5 w-5 text-sky-400" />
                    System Pulse
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">Live service health snapshot</p>
                </div>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: "Email delivery",
                    value: `${deliveryRate.toFixed(1)}%`,
                    hint: `${formatNumber(smtp.emails_sent_24h)} sent · ${formatNumber(smtp.emails_failed_24h)} failed (24h)`,
                    ok: smtpHealthy && deliveryRate >= 95,
                    muted: !smtpHealthy,
                    href: "/system-owner/smtp",
                  },
                  {
                    label: "Background workers",
                    value: `${workerSuccess.toFixed(1)}%`,
                    hint: `${formatNumber(workers.active_workers)} active · ${formatNumber(workers.pending_tasks)} pending`,
                    ok: workerSuccess >= 90 || (workers.pending_tasks ?? 0) === 0,
                    muted: false,
                    href: "/system-owner/health",
                  },
                  {
                    label: "Scraping engine",
                    value: `${scrapingSuccess.toFixed(1)}%`,
                    hint: `${formatNumber(scraping.jobs_24h)} jobs in last 24h`,
                    ok: scrapingSuccess >= 90 || (scraping.jobs_24h ?? 0) === 0,
                    muted: (scraping.jobs_24h ?? 0) === 0,
                    href: "/system-owner/health",
                  },
                  {
                    label: "AI generations",
                    value: formatNumber(aiUsage.today_generations),
                    hint: `${formatNumber(aiUsage.weekly_generations)} this week · ${formatNumber(aiUsage.today_tokens)} tokens today`,
                    ok: true,
                    muted: (aiUsage.total_generations ?? 0) === 0,
                    href: "/system-owner/ai-providers",
                  },
                ].map((row) => (
                  <Link
                    key={row.label}
                    href={row.href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 transition-colors hover:border-sky-400/25 hover:bg-white/[0.05]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            row.muted ? "bg-slate-500" : row.ok ? "bg-emerald-400" : "bg-amber-400"
                          }`}
                        />
                        {row.label}
                      </div>
                      <div className="mt-1 truncate text-[11px] text-slate-500">{row.hint}</div>
                    </div>
                    <div className="shrink-0 font-mono text-sm font-bold text-white">{row.value}</div>
                  </Link>
                ))}
              </div>

              <Link
                href="/system-owner/health"
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-sky-400/30 hover:text-white"
              >
                Open full health report
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Card3D>
          </div>

          {/* Campaigns / Leads / Meetings */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card3D className="h-full p-5 sm:p-6" glowColor="blue" hoverEffect="lift">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Target className="h-5 w-5 text-sky-400" />
                  Campaign Performance
                </h2>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  {formatNumber(campaigns.active_campaigns)} live
                </span>
              </div>
              <div className="mb-5 grid grid-cols-2 gap-3">
                <MiniMetric
                  label="Campaigns"
                  value={formatNumber(campaigns.total_campaigns)}
                  icon={Target}
                />
                <MiniMetric
                  label="Emails Sent"
                  value={formatNumber(campaigns.emails_sent ?? overview.emails_sent)}
                  icon={Send}
                />
              </div>
              <div className="space-y-4">
                <ProgressRow
                  label="Open rate"
                  value={campaigns.open_rate ?? 0}
                  barClass="from-sky-500 to-cyan-400"
                />
                <ProgressRow
                  label="Click rate"
                  value={campaigns.click_rate ?? 0}
                  barClass="from-violet-500 to-fuchsia-400"
                />
                <ProgressRow
                  label="Reply rate"
                  value={campaigns.reply_rate ?? 0}
                  barClass="from-emerald-500 to-lime-400"
                />
              </div>
            </Card3D>

            <Card3D className="h-full p-5 sm:p-6" glowColor="amber" hoverEffect="lift">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Users className="h-5 w-5 text-amber-300" />
                  Lead Generation
                </h2>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  30d
                </span>
              </div>
              <div className="mb-5 grid grid-cols-2 gap-3">
                <MiniMetric label="Total Leads" value={formatNumber(leads.total_leads)} icon={Users} />
                <MiniMetric label="New (30d)" value={formatNumber(leads.leads_30d)} icon={TrendingUp} />
              </div>
              {leadSources.length > 0 ? (
                <div className="space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    Top sources
                  </div>
                  {leadSources.slice(0, 4).map((source) => {
                    const total = leadSources.reduce((sum, s) => sum + (s.count || 0), 0) || 1;
                    const pct = ((source.count || 0) / total) * 100;
                    return (
                      <div key={source.source}>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="truncate pr-2 capitalize text-slate-300">
                            {source.source.replace(/_/g, " ")}
                          </span>
                          <span className="font-mono text-slate-400">{formatNumber(source.count)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
                            style={{ width: `${Math.max(pct, 3)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-28 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] text-center">
                  <Users className="mb-1.5 h-6 w-6 text-slate-600" />
                  <p className="text-xs text-slate-500">No lead sources in the last 30 days</p>
                </div>
              )}
            </Card3D>

            <Card3D className="h-full p-5 sm:p-6" glowColor="indigo" hoverEffect="lift">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Clock className="h-5 w-5 text-violet-300" />
                  Meetings Pipeline
                </h2>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  Bookings
                </span>
              </div>
              <div className="mb-5 grid grid-cols-2 gap-3">
                <MiniMetric label="Total Meetings" value={formatNumber(meetings.total_meetings)} icon={Clock} />
                <MiniMetric label="Last 30d" value={formatNumber(meetings.meetings_30d)} icon={Activity} />
              </div>
              <div className="space-y-4">
                <ProgressRow
                  label="Completion rate (30d)"
                  value={meetings.completion_rate ?? 0}
                  barClass="from-violet-500 to-indigo-400"
                />
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 text-xs">
                  <span className="text-slate-400">Completed in 30 days</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {formatNumber(meetings.completed_30d)}
                  </span>
                </div>
              </div>
            </Card3D>
          </div>

          {/* Operations */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ServiceCard
              title="Email Delivery"
              icon={Mail}
              status={!smtpHealthy ? "Not configured" : deliveryRate >= 95 ? "Healthy" : "Degraded"}
              statusTone={smtpTone}
              primaryLabel="Delivery rate"
              primaryValue={`${deliveryRate.toFixed(1)}%`}
              stats={[
                { label: "Active SMTP", value: `${smtp.active_configs ?? 0}/${smtp.total_configs ?? 0}` },
                { label: "Sent 24h", value: formatNumber(smtp.emails_sent_24h) },
                { label: "Failed 24h", value: formatNumber(smtp.emails_failed_24h) },
                { label: "Bounce rate", value: `${(smtp.bounce_rate ?? 0).toFixed(1)}%` },
              ]}
            />
            <ServiceCard
              title="Task Workers"
              icon={Server}
              status={(workers.pending_tasks ?? 0) > 0 ? "Processing" : "Idle"}
              statusTone={(workers.failed_1h ?? 0) > 0 ? "warn" : "good"}
              primaryLabel="Worker success rate"
              primaryValue={`${workerSuccess.toFixed(1)}%`}
              stats={[
                { label: "Active", value: formatNumber(workers.active_workers) },
                { label: "Pending", value: formatNumber(workers.pending_tasks) },
                { label: "Completed 1h", value: formatNumber(workers.completed_1h) },
                { label: "Tasks 24h", value: formatNumber(queue.total_tasks_24h) },
              ]}
            />
            <ServiceCard
              title="Scraping Engine"
              icon={Target}
              status={(scraping.jobs_24h ?? 0) > 0 ? "Healthy" : "Idle"}
              statusTone={(scraping.failed_24h ?? 0) > 0 ? "warn" : "good"}
              primaryLabel="Success rate"
              primaryValue={`${scrapingSuccess.toFixed(1)}%`}
              stats={[
                { label: "Total jobs", value: formatNumber(scraping.total_jobs) },
                { label: "Jobs 24h", value: formatNumber(scraping.jobs_24h) },
                { label: "Completed 24h", value: formatNumber(scraping.completed_24h) },
                { label: "Failed 24h", value: formatNumber(scraping.failed_24h) },
              ]}
            />
            <ServiceCard
              title="AI Usage"
              icon={Cpu}
              status={(aiUsage.today_generations ?? 0) > 0 ? "Active" : "Idle"}
              statusTone="good"
              primaryLabel="Generations today"
              primaryValue={formatNumber(aiUsage.today_generations)}
              stats={[
                { label: "This week", value: formatNumber(aiUsage.weekly_generations) },
                { label: "Total", value: formatNumber(aiUsage.total_generations) },
                { label: "Tokens today", value: formatNumber(aiUsage.today_tokens) },
                { label: "Tokens week", value: formatNumber(aiUsage.weekly_tokens) },
              ]}
            />
          </div>
        </>
      )}

      {/* Quick actions */}
      <Card3D className="p-5 sm:p-6" glowColor="blue" hoverEffect="lift">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
              <Zap className="h-5 w-5 text-sky-400" />
              Quick Access
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Jump straight into platform controls</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition-all hover:border-sky-400/30 hover:bg-white/[0.055]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition-colors group-hover:border-sky-400/25 group-hover:bg-sky-500/10 group-hover:text-sky-300">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-white">{action.label}</span>
                  <span className="block truncate text-[11px] text-slate-500">{action.description}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </Card3D>

      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500/70" />
          System Owner Console · Outflo
        </span>
        {data?.generated_at && (
          <span className="font-mono">
            Snapshot generated {new Date(data.generated_at).toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}
