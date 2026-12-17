"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/app/lib/api";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoStatCard,
  soButtonClass,
} from "@/app/system-owner/components/so-ui";
import { getAuthHeaders } from "@/app/lib/auth";
import {
  RefreshCw,
  Mail,
  FileCode,
  Radio,
  ListOrdered,
  BarChart3,
  AlertTriangle,
  Send,
  Eye,
  XCircle,
  CheckCircle2,
  ArrowRight,
  Zap,
} from "lucide-react";

type HubStats = {
  templates: number;
  activeTemplates: number;
  triggers: number;
  activeTriggers: number;
  pending: number;
  failed: number;
  bounces: number;
  sent: number;
  openRate: number;
  deliveryRate: number;
};

const EMPTY_STATS: HubStats = {
  templates: 0,
  activeTemplates: 0,
  triggers: 0,
  activeTriggers: 0,
  pending: 0,
  failed: 0,
  bounces: 0,
  sent: 0,
  openRate: 0,
  deliveryRate: 0,
};

export default function EmailOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<HubStats>(EMPTY_STATS);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [templatesRes, triggersRes, pendingRes, failedRes, bouncesRes, analyticsRes] =
        await Promise.allSettled([
          api.get("/api/v1/email-engine/templates", { headers, params: { page_size: 100 } }),
          api.get("/api/v1/email-engine/triggers", { headers, params: { page_size: 100 } }),
          api.get("/api/v1/email-engine/queue/pending", { headers }),
          api.get("/api/v1/email-engine/queue/failed", { headers }),
          api.get("/api/v1/polls/bounces/stats", { headers, params: { limit: 1 } }),
          api.get("/api/v1/email-engine/analytics", { headers, params: { days: 30 } }),
        ]);

      const templates = templatesRes.status === "fulfilled" ? templatesRes.value.data?.templates || [] : [];
      const triggers = triggersRes.status === "fulfilled" ? triggersRes.value.data?.triggers || [] : [];
      const pending = pendingRes.status === "fulfilled" ? pendingRes.value.data?.emails || [] : [];
      const failed = failedRes.status === "fulfilled" ? failedRes.value.data?.emails || [] : [];
      const bounceStats = bouncesRes.status === "fulfilled" ? bouncesRes.value.data : null;
      const analytics = analyticsRes.status === "fulfilled" ? analyticsRes.value.data : null;

      if (
        templatesRes.status === "rejected" &&
        triggersRes.status === "rejected" &&
        analyticsRes.status === "rejected"
      ) {
        setError("Could not load email engine data. Try refreshing or sign in again.");
      }

      setStats({
        templates: templates.length,
        activeTemplates: templates.filter((t: { status?: string }) => t.status === "active").length,
        triggers: triggers.length,
        activeTriggers: triggers.filter((t: { status?: string }) => t.status === "active").length,
        pending: pending.length,
        failed: failed.length,
        bounces: bounceStats?.total ?? 0,
        sent: analytics?.total_sent ?? 0,
        openRate: analytics?.open_rate ?? 0,
        deliveryRate: analytics?.delivery_rate ?? 0,
      });
    } catch {
      setError("Could not load email engine data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const modules = [
    {
      href: "/system-owner/smtp",
      label: "SMTP & Sender",
      description: "Delivery server, credentials and test email",
      icon: Mail,
      tone: "border-sky-400/20 bg-sky-500/10 text-sky-300",
      meta: "Connection settings",
    },
    {
      href: "/system-owner/email/templates",
      label: "Email Templates",
      description: "Reusable HTML email layouts with variables",
      icon: FileCode,
      tone: "border-violet-400/20 bg-violet-500/10 text-violet-300",
      meta: `${stats.templates} template${stats.templates === 1 ? "" : "s"}`,
    },
    {
      href: "/system-owner/email/triggers",
      label: "Email Triggers",
      description: "Event rules that decide when emails are sent",
      icon: Radio,
      tone: "border-emerald-400/20 bg-emerald-500/10 text-emerald-300",
      meta: `${stats.triggers} trigger${stats.triggers === 1 ? "" : "s"}`,
    },
    {
      href: "/system-owner/email/queue",
      label: "Delivery Queue",
      description: "Pending and failed messages waiting for retry",
      icon: ListOrdered,
      tone: "border-amber-400/20 bg-amber-500/10 text-amber-300",
      meta: `${stats.pending} pending · ${stats.failed} failed`,
    },
    {
      href: "/system-owner/email/analytics",
      label: "Email Analytics",
      description: "Delivery, open, click and bounce performance",
      icon: BarChart3,
      tone: "border-sky-400/20 bg-sky-500/10 text-sky-300",
      meta: "Last 30 days",
    },
    {
      href: "/system-owner/email/bounces",
      label: "Bounces",
      description: "Hard and soft bounce records from providers",
      icon: AlertTriangle,
      tone: "border-rose-400/20 bg-rose-500/10 text-rose-300",
      meta: `${stats.bounces} bounce${stats.bounces === 1 ? "" : "s"}`,
    },
  ];

  return (
    <SoPageLayout
      title="Email Overview"
      icon={Zap}
      description="One place to manage sending infrastructure, templates, automation triggers and delivery health."
      actions={
        <SoButton variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Refresh
        </SoButton>
      }
    >
      {error && (
        <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] px-4 py-3.5 text-sm text-amber-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SoStatCard
          label="Sent (30 days)"
          value={stats.sent}
          hint={`Delivery rate ${stats.deliveryRate}%`}
          icon={Send}
          tone="sky"
        />
        <SoStatCard
          label="Open rate (30 days)"
          value={`${stats.openRate}%`}
          hint="Opened vs delivered"
          icon={Eye}
          tone="violet"
        />
        <SoStatCard
          label="Queue pending"
          value={stats.pending}
          hint="Waiting to be processed"
          icon={ListOrdered}
          tone={stats.pending > 0 ? "amber" : "emerald"}
        />
        <SoStatCard
          label="Queue failed"
          value={stats.failed}
          hint={stats.failed > 0 ? "Retry from delivery queue" : "No failed emails"}
          icon={XCircle}
          tone={stats.failed > 0 ? "rose" : "emerald"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link key={mod.href} href={mod.href} className="group block">
              <SoCard className="h-full transition-all duration-150 group-hover:border-white/15 group-hover:bg-white/[0.045]">
                <div className="flex items-start justify-between gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${mod.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-sky-300" />
                </div>
                <h2 className="mt-4 font-display text-base font-semibold tracking-tight text-white">
                  {mod.label}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">{mod.description}</p>
                <div className="mt-4">
                  <SoBadge tone="slate">{mod.meta}</SoBadge>
                </div>
              </SoCard>
            </Link>
          );
        })}
      </div>

      <SoCard className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display text-sm font-semibold text-white">Recommended setup order</h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Connect SMTP first, then create templates and link them to triggers so every event sends reliably.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/system-owner/smtp" className={soButtonClass("primary", "sm")}>
            <Mail className="h-3.5 w-3.5" />
            Configure SMTP
          </Link>
          <Link href="/system-owner/email/templates" className={soButtonClass("secondary", "sm")}>
            <FileCode className="h-3.5 w-3.5" />
            Templates
          </Link>
          <Link href="/system-owner/email/triggers" className={soButtonClass("secondary", "sm")}>
            <Radio className="h-3.5 w-3.5" />
            Triggers
          </Link>
        </div>
      </SoCard>
    </SoPageLayout>
  );
}
