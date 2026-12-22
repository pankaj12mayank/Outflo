"use client";

import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  TrendingUp,
  Users,
  Mail,
  MousePointerClick,
  MessageSquare,
  Target,
  DollarSign,
  Calendar,
  Download,
  RefreshCw,
  Zap,
  Eye,
  Clock,
  AlertTriangle,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  Globe,
  Sparkles,
  Bot,
  Activity,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { toast } from "@/app/components/toast";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Card3D, AIStatusRibbon } from "@/app/components/global";
import {
  useAnalyticsOverview,
  useLeadAnalytics,
  useCampaignAnalytics,
  useAIAnalytics,
  useSalesAnalytics,
  useActivityFeed,
  useQuickStats,
} from "@/app/hooks/use-analytics";
import { useScrapingStats } from "@/app/hooks/use-scraping";
import { useAIStatus } from "@/app/hooks/use-ai";
import { PageError, PageLoading } from "@/app/components/page-state";
import {
  buildEmailTrendFromOverview,
  buildFunnelFromOverview,
  buildSourcesFromLeadAnalytics,
  buildCampaignPerformance,
  buildAiUsage,
} from "@/app/lib/analytics-charts";

const ANALYTICS_COLOR_STYLES: Record<
  string,
  { bg: string; text: string; glow: "blue" | "emerald" | "indigo" | "amber" | "rose" | "cyan" }
> = {
  cobalt: { bg: "bg-sky-500/15 border border-sky-500/25", text: "text-sky-400", glow: "blue" },
  emerald: { bg: "bg-emerald-500/15 border border-emerald-500/25", text: "text-emerald-400", glow: "emerald" },
  indigo: { bg: "bg-indigo-500/15 border border-indigo-500/25", text: "text-indigo-400", glow: "indigo" },
  amber: { bg: "bg-amber-500/15 border border-amber-500/25", text: "text-amber-400", glow: "amber" },
  cyan: { bg: "bg-cyan-500/15 border border-cyan-500/25", text: "text-cyan-400", glow: "cyan" },
  rose: { bg: "bg-rose-500/15 border border-rose-500/25", text: "text-rose-400", glow: "rose" },
  slate: { bg: "bg-slate-500/15 border border-slate-500/25", text: "text-slate-400", glow: "blue" },
};

function StatCard({ label, value, change, changeType, icon: Icon, color = "cobalt", subValue, delay = 0 }: any) {
  const isPositive = changeType === "up" || changeType === "positive";
  const changeColor = isPositive ? "text-emerald-400" : "text-rose-400";
  const ChangeIcon = isPositive ? ArrowUpRight : ArrowDownRight;
  const st = ANALYTICS_COLOR_STYLES[color] || ANALYTICS_COLOR_STYLES.cobalt;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.28 }}
    >
      <Card3D className="p-5 h-full" glowColor={st.glow} hoverEffect="tilt">
        <div className="flex items-start justify-between mb-4">
          <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center", st.bg)}>
            <Icon className={cn("w-5 h-5", st.text)} />
          </div>
          {change !== undefined && (
            <div className={cn("flex items-center gap-1 text-xs font-mono font-medium", changeColor)}>
              <ChangeIcon className="w-3.5 h-3.5" />
              {change}
            </div>
          )}
        </div>
        <div className="text-3xl font-display font-bold tracking-tight tabular-nums text-white mb-1">
          {value}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm text-slate-400">{label}</div>
          {subValue && <div className="text-[11px] font-mono text-slate-500 truncate">{subValue}</div>}
        </div>
      </Card3D>
    </motion.div>
  );
}

function SimpleBarChart({ data, height = 200 }: { data: any[]; height?: number }) {
  const max = Math.max(
    1,
    ...data.map((d) => Math.max(0, ...Object.values(d).filter((v): v is number => typeof v === "number")))
  );
  const colors = ["#38bdf8", "#10b981", "#6366f1", "#f59e0b", "#f43f5e"];

  return (
    <div className="space-y-2" style={{ height }}>
      <div className="flex items-end gap-2.5 h-full">
        {data.map((item, i) => {
          const keys = Object.keys(item).filter(
            (k) => k !== "name" && k !== "day" && k !== "hour" && k !== "feature" && k !== "percentage"
          );
          return (
            <div key={i} className="flex-1 flex flex-col gap-1.5 h-full">
              <div className="flex-1 flex items-end gap-1">
                {keys.map((key, j) => {
                  const value = Number(item[key]) || 0;
                  const heightPercent = max > 0 ? Math.max(4, (value / max) * 100) : 4;
                  return (
                    <motion.div
                      key={key}
                      initial={{ height: 0, opacity: 0.4 }}
                      animate={{ height: `${heightPercent}%`, opacity: 1 }}
                      transition={{ delay: i * 0.04 + j * 0.02, duration: 0.45, ease: "easeOut" }}
                      className="flex-1 rounded-t-md hover:brightness-125 transition-all cursor-pointer"
                      style={{ backgroundColor: colors[j % colors.length] }}
                      title={`${key}: ${value}`}
                    />
                  );
                })}
              </div>
              <div className="text-[11px] font-mono text-center text-slate-500 truncate">
                {item.name || item.day || item.hour || item.feature || ""}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DonutChart({ data, size = 180 }: { data: any[]; size?: number }) {
  const total = Math.max(1, data.reduce((sum, d) => sum + (Number(d.value) || 0), 0));
  const center = size / 2;
  const radius = size / 2 - 16;
  let currentAngle = -90;
  const palette = ["#38bdf8", "#10b981", "#6366f1", "#f59e0b", "#06b6d4"];

  const paths = data.map((item, i) => {
    const val = Number(item.value) || 0;
    const percentage = val / total;
    const angle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + angle;
    currentAngle = endAngle;

    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    const x1 = center + radius * Math.cos(startRad);
    const y1 = center + radius * Math.sin(startRad);
    const x2 = center + radius * Math.cos(endRad);
    const y2 = center + radius * Math.sin(endRad);
    const largeArc = angle > 180 ? 1 : 0;

    return {
      d: `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`,
      color: item.color || palette[i % palette.length],
      name: item.name,
      value: val,
      percentage: (percentage * 100).toFixed(1),
    };
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <motion.svg
        width={size}
        height={size}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35 }}
      >
        {paths.map((path, i) => (
          <path key={i} d={path.d} fill={path.color} className="hover:opacity-90 transition-opacity" />
        ))}
        <circle cx={center} cy={center} r={radius * 0.6} fill="#050811" />
      </motion.svg>
      <div className="space-y-2.5 flex-1 w-full">
        {paths.map((item, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
            <span className="text-sm text-slate-300 truncate">{item.name}</span>
            <span className="text-xs font-mono font-semibold text-white ml-auto tabular-nums">
              {item.percentage}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FunnelChart({ data }: { data: any[] }) {
  const maxValue = Math.max(1, data[0]?.value || 1);
  const colors = ["#2563eb", "#0ea5e9", "#10b981", "#6366f1"];

  return (
    <div className="space-y-3.5">
      {data.map((item, i) => {
        const widthPercent = Math.max(8, ((Number(item.value) || 0) / maxValue) * 100);
        return (
          <div key={item.name} className="relative">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm text-slate-300">{item.name}</span>
              <span className="text-xs font-mono font-semibold text-white tabular-nums">
                {(Number(item.value) || 0).toLocaleString()} ({item.percentage}%)
              </span>
            </div>
            <div className="h-7 rounded-xl bg-white/[0.04] border border-white/[0.06] overflow-hidden p-0.5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${widthPercent}%` }}
                transition={{ delay: i * 0.08, duration: 0.5, ease: "easeOut" }}
                className="h-full rounded-lg flex items-center justify-end pr-2.5"
                style={{ background: `linear-gradient(90deg, ${colors[i % colors.length]}, #059669)` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActivityItem({ activity, index }: { activity: any; index: number }) {
  const icons: Record<string, any> = {
    campaign_created: Target,
    email_sent: Mail,
    lead_added: Users,
    meeting_booked: Calendar,
    ai_generated: Sparkles,
  };
  const Icon = icons[activity.type] || Activity;
  const colors: Record<string, string> = {
    campaign_created: "indigo",
    email_sent: "cobalt",
    lead_added: "emerald",
    meeting_booked: "amber",
    ai_generated: "cyan",
  };
  const st = ANALYTICS_COLOR_STYLES[colors[activity.type] || "slate"];

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/[0.04] transition-colors"
    >
      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", st.bg)}>
        <Icon className={cn("w-4 h-4", st.text)} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-white">{activity.title}</div>
        <div className="text-xs text-slate-400 truncate">{activity.description}</div>
      </div>
      <div className="text-[11px] font-mono text-slate-500 shrink-0 whitespace-nowrap">
        {activity.timestamp}
      </div>
    </motion.div>
  );
}

export default function AnalyticsPage() {
  const queryClient = useQueryClient();
  const [datePreset, setDatePreset] = useState("last_30_days");
  const dateParams = { preset: datePreset };
  const { data: overview, isLoading: overviewLoading, isError: overviewError, error: overviewErr, refetch: refetchOverview } =
    useAnalyticsOverview(dateParams);
  const { data: leadAnalytics } = useLeadAnalytics(dateParams);
  const { data: campaignAnalytics } = useCampaignAnalytics(dateParams);
  const { data: aiAnalytics } = useAIAnalytics(dateParams);
  const { data: salesAnalytics } = useSalesAnalytics(dateParams);
  const { data: activityFeed } = useActivityFeed(8);
  const { data: quickStats } = useQuickStats();
  const { data: scrapingStats } = useScrapingStats();
  const { data: aiStatus } = useAIStatus();

  const chartData = useMemo(
    () => ({
      emailTrend: buildEmailTrendFromOverview(overview),
      funnel: buildFunnelFromOverview(overview),
      sources: buildSourcesFromLeadAnalytics(leadAnalytics),
      campaignPerformance: buildCampaignPerformance(campaignAnalytics),
      aiUsage: buildAiUsage(aiAnalytics),
    }),
    [overview, leadAnalytics, campaignAnalytics, aiAnalytics]
  );

  const emails = (overview as Record<string, unknown>)?.emails as Record<string, number> | undefined;
  const sent = emails?.sent ?? 0;
  const openRate = sent ? `${Math.round(((emails?.opened ?? 0) / sent) * 1000) / 10}%` : "0%";
  const replyRate = sent ? `${Math.round(((emails?.replied ?? 0) / sent) * 1000) / 10}%` : "0%";
  const clickRate = sent ? `${Math.round(((emails?.clicked ?? 0) / sent) * 1000) / 10}%` : "0%";

  const totalLeads = (overview as any)?.leads?.total ?? (leadAnalytics as any)?.total ?? quickStats?.total_leads ?? 0;
  const sourceCount = ((leadAnalytics as any)?.sources as unknown[])?.length ?? 0;
  const activeCampaigns = (overview as any)?.campaigns?.active ?? quickStats?.active_campaigns ?? 0;
  const emailsSentToday = (quickStats as any)?.emails_sent_today ?? 0;
  const salesOverview = (overview as any)?.sales as Record<string, number> | undefined;
  const meetingsBooked = salesOverview?.meetings_booked ?? 0;
  const positiveReplies = salesOverview?.positive_replies ?? 0;
  const dealsWon = (salesAnalytics as any)?.won ?? 0;
  const dealsTotal = (salesAnalytics as any)?.total_deals ?? 0;
  const pipelineValue = (salesAnalytics as any)?.value ?? 0;
  const aiGenerations = (aiAnalytics as any)?.total_generations ?? 0;
  const aiEnrichments = (aiAnalytics as any)?.total_enrichments ?? 0;
  const scrapingJobs = (scrapingStats as any)?.total_jobs ?? 0;
  const scrapingCompleted = (scrapingStats as any)?.completed ?? 0;
  const scrapingFailed = (scrapingStats as any)?.failed ?? 0;
  const scrapingSuccessRate =
    scrapingJobs > 0 ? `${Math.round((scrapingCompleted / scrapingJobs) * 1000) / 10}%` : "–";
  const aiStatusData = aiStatus as { status?: string; healthy?: boolean } | undefined;
  const aiAvailable =
    aiStatusData?.status === "available" || aiStatusData?.healthy === true;

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "campaigns", label: "Campaigns", icon: Target },
    { id: "leads", label: "Leads", icon: Users },
    { id: "sales", label: "Sales", icon: DollarSign },
    { id: "ai", label: "AI Engine", icon: Bot },
    { id: "system", label: "System", icon: Activity },
  ];

  const presets = [
    { id: "today", label: "Today" },
    { id: "yesterday", label: "Yesterday" },
    { id: "last_7_days", label: "7 Days" },
    { id: "last_30_days", label: "30 Days" },
    { id: "this_month", label: "This Month" },
    { id: "this_quarter", label: "This Quarter" },
  ];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["analytics"] });
      await refetchOverview();
      toast.success("Analytics refreshed");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExport = () => {
    const rows = [
      ["Metric", "Value", "Period", "Tab"],
      ["Emails Sent", String(sent), datePreset, activeTab],
      ["Open Rate", openRate, datePreset, activeTab],
      ["Reply Rate", replyRate, datePreset, activeTab],
      ["Click Rate", clickRate, datePreset, activeTab],
      ["Total Leads", String(totalLeads), datePreset, activeTab],
      ["Active Campaigns", String(activeCampaigns), datePreset, activeTab],
      ["Meetings Booked", String(meetingsBooked), datePreset, activeTab],
      ["Deals Won", String(dealsWon), datePreset, activeTab],
      ["Pipeline Value", `$${pipelineValue}`, datePreset, activeTab],
      ["AI Generations", String(aiGenerations), datePreset, activeTab],
      ["AI Enrichments", String(aiEnrichments), datePreset, activeTab],
      ["Scraping Jobs", String(scrapingJobs), datePreset, activeTab],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `outflo-analytics-${activeTab}-${datePreset}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success("Analytics exported", `Saved CSV for ${activeTab}`);
  };

  const systemHealthBars = [
    { name: "Completed", completed: scrapingCompleted, failed: 0 },
    { name: "Failed", completed: 0, failed: scrapingFailed },
    { name: "Active", completed: Math.max(0, scrapingJobs - scrapingCompleted - scrapingFailed), failed: 0 },
  ];

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      {overviewError && (
        <PageError
          message={(overviewErr as any)?.response?.data?.detail || "Could not load analytics overview."}
          onRetry={() => refetchOverview()}
        />
      )}
      {overviewLoading && !overview && <PageLoading label="Loading analytics..." />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight mb-1">Analytics</h1>
          <p className="text-sm text-slate-400">Real-time intelligence across campaigns, pipeline, AI, and engine health</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
            {isRefreshing ? "Syncing..." : "Refresh"}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExport}>
            <Download className="w-4 h-4 text-emerald-400" />
            Export CSV
          </Button>
        </div>
      </div>

      <AIStatusRibbon compact />

      {/* Period Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {presets.map((preset) => {
          const isActive = datePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setDatePreset(preset.id)}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border",
                isActive
                  ? "bg-gradient-to-r from-blue-600/20 to-emerald-600/15 text-sky-300 border-sky-500/35 shadow-sm shadow-sky-500/10"
                  : "text-slate-400 border-transparent hover:text-white hover:bg-white/[0.04]"
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      {/* Main Obsidian Tab Container */}
      <div className="glass-obsidian rounded-[20px] overflow-hidden">
        <div className="border-b border-white/[0.06] bg-white/[0.02]">
          <div className="flex items-center gap-1.5 p-2.5 overflow-x-auto">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  data-testid={`analytics-tab-${tab.id}`}
                  className={cn(
                    "relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all",
                    isActive
                      ? "text-white"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="analyticsActiveTabBg"
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-600/25 to-emerald-600/20 border border-sky-500/30"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    />
                  )}
                  <Icon className={cn("w-4 h-4 relative z-10", isActive && "text-emerald-400")} />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${datePreset}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-6"
            >
              {(activeTab === "overview" || activeTab === "campaigns") && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Emails Sent" value={sent.toLocaleString()} icon={Mail} color="cobalt" subValue="Outreach volume" delay={0} />
                    <StatCard label="Open Rate" value={openRate} icon={Eye} color="cyan" subValue={`${emails?.opened ?? 0} opened`} delay={0.04} />
                    <StatCard label="Reply Rate" value={replyRate} icon={MessageSquare} color="emerald" subValue={`${emails?.replied ?? 0} replied`} delay={0.08} />
                    <StatCard label="Click Rate" value={clickRate} icon={MousePointerClick} color="amber" subValue={`${emails?.clicked ?? 0} clicked`} delay={0.12} />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card3D className="lg:col-span-2 p-5" glowColor="blue" hoverEffect="lift">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-display font-bold flex items-center gap-2 text-white">
                          <TrendingUp className="w-5 h-5 text-sky-400" />
                          Email Trend
                        </h3>
                        <div className="flex items-center gap-3 text-xs text-slate-400">
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-sky-400" />Sent</span>
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400" />Opened</span>
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-indigo-400" />Replied</span>
                        </div>
                      </div>
                      {chartData.emailTrend.length > 0 ? (
                        <SimpleBarChart data={chartData.emailTrend} height={220} />
                      ) : (
                        <p className="text-sm text-slate-500 py-16 text-center">No email activity in this period yet.</p>
                      )}
                    </Card3D>

                    <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                      <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                        <Target className="w-5 h-5 text-emerald-400" />
                        Conversion Funnel
                      </h3>
                      {chartData.funnel.length > 0 ? (
                        <FunnelChart data={chartData.funnel} />
                      ) : (
                        <p className="text-sm text-slate-500 py-16 text-center">No funnel data yet.</p>
                      )}
                    </Card3D>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card3D className="p-5" glowColor="indigo" hoverEffect="lift">
                      <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                        <BarChart3 className="w-5 h-5 text-indigo-400" />
                        Campaign Performance
                      </h3>
                      {chartData.campaignPerformance.length > 0 ? (
                        <SimpleBarChart data={chartData.campaignPerformance} height={200} />
                      ) : (
                        <p className="text-sm text-slate-500 py-16 text-center">No campaigns yet.</p>
                      )}
                    </Card3D>

                    <Card3D className="p-5" glowColor="cyan" hoverEffect="lift">
                      <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                        <Globe className="w-5 h-5 text-sky-400" />
                        Lead Sources
                      </h3>
                      {chartData.sources.length > 0 ? (
                        <DonutChart data={chartData.sources} size={180} />
                      ) : (
                        <p className="text-sm text-slate-500 py-16 text-center">No lead sources yet.</p>
                      )}
                    </Card3D>
                  </div>
                </>
              )}

              {(activeTab === "overview" || activeTab === "leads") && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Total Leads" value={Number(totalLeads).toLocaleString()} icon={Users} color="cobalt" subValue="CRM database" delay={0} />
                    <StatCard label="Lead Sources" value={String(sourceCount)} icon={Globe} color="emerald" subValue="Active channels" delay={0.04} />
                    <StatCard label="Active Campaigns" value={String(activeCampaigns)} icon={Target} color="amber" subValue="Running sequences" delay={0.08} />
                    <StatCard label="Sent Today" value={String(emailsSentToday)} icon={Mail} color="indigo" subValue="Daily throughput" delay={0.12} />
                  </div>
                  {activeTab === "leads" && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
                        <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                          <Globe className="w-5 h-5 text-sky-400" />
                          Acquisition Source Distribution
                        </h3>
                        {chartData.sources.length > 0 ? (
                          <DonutChart data={chartData.sources} size={190} />
                        ) : (
                          <div className="py-12 text-center text-sm text-slate-500">
                            Import or scrape leads to visualize source attribution breakdown.
                          </div>
                        )}
                      </Card3D>
                      <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                        <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                          <TrendingUp className="w-5 h-5 text-emerald-400" />
                          Lead Engagement Pipeline
                        </h3>
                        <FunnelChart
                          data={[
                            { name: "Total Leads", value: Number(totalLeads), percentage: 100 },
                            { name: "Contacted", value: sent, percentage: Number(totalLeads) ? Math.min(100, Math.round((sent / Number(totalLeads)) * 100)) : 0 },
                            { name: "Opened", value: emails?.opened ?? 0, percentage: sent ? Math.round(((emails?.opened ?? 0) / sent) * 100) : 0 },
                            { name: "Replied", value: emails?.replied ?? 0, percentage: sent ? Math.round(((emails?.replied ?? 0) / sent) * 100) : 0 },
                          ]}
                        />
                      </Card3D>
                    </div>
                  )}
                </>
              )}

              {(activeTab === "overview" || activeTab === "sales") && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Meetings Booked" value={String(meetingsBooked)} icon={Calendar} color="cobalt" subValue="Booked slots" delay={0} />
                    <StatCard label="Positive Replies" value={String(positiveReplies)} icon={MessageSquare} color="emerald" subValue="Qualified interest" delay={0.04} />
                    <StatCard label="Deals Won" value={String(dealsWon)} icon={CheckCircle} color="amber" subValue={`${dealsTotal} total deals`} delay={0.08} />
                    <StatCard label="Pipeline Value" value={`$${Number(pipelineValue).toLocaleString()}`} icon={DollarSign} color="cyan" subValue="Estimated revenue" delay={0.12} />
                  </div>

                  <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                    <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                      <DollarSign className="w-5 h-5 text-emerald-400" />
                      Sales Conversion Funnel
                    </h3>
                    {Number(totalLeads) > 0 ? (
                      <FunnelChart
                        data={[
                          { name: "Leads", value: Number(totalLeads), percentage: 100 },
                          { name: "Meetings Booked", value: meetingsBooked, percentage: Math.round((meetingsBooked / Number(totalLeads)) * 1000) / 10 },
                          { name: "Positive Replies", value: positiveReplies, percentage: Math.round((positiveReplies / Number(totalLeads)) * 1000) / 10 },
                          { name: "Deals Won", value: dealsWon, percentage: Math.round((dealsWon / Number(totalLeads)) * 1000) / 10 },
                        ]}
                      />
                    ) : (
                      <p className="text-sm text-slate-500 py-14 text-center">No sales funnel data yet.</p>
                    )}
                  </Card3D>
                </>
              )}

              {(activeTab === "overview" || activeTab === "ai") && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="AI Generations" value={aiGenerations.toLocaleString()} icon={Sparkles} color="indigo" subValue="Copy & sequences" delay={0} />
                    <StatCard label="Enrichments" value={aiEnrichments.toLocaleString()} icon={Zap} color="cyan" subValue="Lead profiles" delay={0.04} />
                    <StatCard label="Combined Usage" value={(aiGenerations + aiEnrichments).toLocaleString()} icon={Bot} color="emerald" subValue="Total AI ops" delay={0.08} />
                    <StatCard label="Window" value={datePreset.replace(/_/g, " ")} icon={Clock} color="amber" subValue="Active timeframe" delay={0.12} />
                  </div>

                  <Card3D className="p-5" glowColor="indigo" hoverEffect="lift">
                    <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                      <Bot className="w-5 h-5 text-indigo-400" />
                      AI Usage by Feature
                    </h3>
                    {chartData.aiUsage.length > 0 ? (
                      <SimpleBarChart data={chartData.aiUsage} height={220} />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4">
                        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                          <div className="text-xs font-mono text-slate-400 mb-1">Email Copywriting</div>
                          <div className="text-xl font-bold text-white">{aiGenerations}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                          <div className="text-xs font-mono text-slate-400 mb-1">Lead Scoring & Enrichment</div>
                          <div className="text-xl font-bold text-emerald-400">{aiEnrichments}</div>
                        </div>
                        <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                          <div className="text-xs font-mono text-slate-400 mb-1">Local Fallback Mode</div>
                          <div className="text-xl font-bold text-sky-400">Ready</div>
                        </div>
                      </div>
                    )}
                  </Card3D>
                </>
              )}

              {(activeTab === "overview" || activeTab === "system") && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <StatCard label="Scraping Jobs" value={scrapingJobs.toLocaleString()} icon={Globe} color="cobalt" subValue="Total dispatched" delay={0} />
                    <StatCard label="Completed" value={scrapingCompleted.toLocaleString()} icon={CheckCircle} color="emerald" subValue="Verified jobs" delay={0.04} />
                    <StatCard label="Success Rate" value={scrapingSuccessRate} icon={Target} color="amber" subValue="Job completion" delay={0.08} />
                    <StatCard label="Failed Jobs" value={scrapingFailed.toLocaleString()} icon={AlertTriangle} color="rose" subValue="Retry candidates" delay={0.12} />
                  </div>
                  {activeTab === "system" && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
                        <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                          <ShieldCheck className="w-5 h-5 text-emerald-400" />
                          Job Execution Breakdown
                        </h3>
                        {scrapingJobs > 0 ? (
                          <SimpleBarChart data={systemHealthBars} height={180} />
                        ) : (
                          <p className="text-sm text-slate-500 py-14 text-center">No scraping jobs recorded yet.</p>
                        )}
                      </Card3D>
                      <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                        <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                          <Activity className="w-5 h-5 text-sky-400" />
                          Engine Diagnostics
                        </h3>
                        <div className="space-y-3 text-sm">
                          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            <span className="text-slate-300">AI Provider</span>
                            <Badge
                              className={cn(
                                aiStatusData
                                  ? aiAvailable
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                  : "bg-slate-500/15 text-slate-400 border-slate-500/30"
                              )}
                            >
                              {aiStatusData ? (aiAvailable ? "Connected" : "Offline") : "Unknown"}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            <span className="text-slate-300">Scraping Queue Health</span>
                            <span className="font-mono text-white font-semibold">{scrapingSuccessRate}</span>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            <span className="text-slate-300">Offline Sync & LocalDB</span>
                            <Badge className="bg-slate-500/15 text-slate-400 border-slate-500/30">Static</Badge>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            <span className="text-slate-300">Outreach Sequence Worker</span>
                            <Badge className="bg-slate-500/15 text-slate-400 border-slate-500/30">Static</Badge>
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-3">
                          Static labels have no live health signal on this page.
                        </p>
                      </Card3D>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
          <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
            <Activity className="w-5 h-5 text-sky-400" />
            Recent Activity
          </h3>
          <div className="space-y-1">
            {(Array.isArray(activityFeed) && activityFeed.length > 0
              ? activityFeed.map((a: Record<string, unknown>) => ({
                  id: String(a.id),
                  type: String(a.type || "info"),
                  title: String(a.type || "Activity").replace(/_/g, " "),
                  description: String(a.description || ""),
                  timestamp: a.created_at ? new Date(String(a.created_at)).toLocaleString() : "",
                }))
              : []
            ).map((activity, i) => (
              <ActivityItem key={activity.id} activity={activity} index={i} />
            ))}
            {(!activityFeed || (Array.isArray(activityFeed) && activityFeed.length === 0)) && (
              <p className="text-sm text-slate-500 text-center py-6">No recent activity.</p>
            )}
          </div>
        </Card3D>

        <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
          <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            Alerts & Insights
          </h3>
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-white">Deliverability Monitor</div>
                <div className="text-xs text-slate-400">Open rate tracking at {openRate} across {sent} sent emails.</div>
              </div>
              <Badge
                className={
                  sent > 0
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                    : "bg-slate-500/15 text-slate-400 border-slate-500/30"
                }
              >
                {sent > 0 ? "Tracking" : "No data"}
              </Badge>
            </div>
            <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-white">CRM Lead Coverage</div>
                <div className="text-xs text-slate-400">{totalLeads} leads active across {sourceCount} discovery channels.</div>
              </div>
              <Badge className="bg-sky-500/15 text-sky-300 border-sky-500/30">Live</Badge>
            </div>
          </div>
        </Card3D>
      </div>
    </div>
  );
}
