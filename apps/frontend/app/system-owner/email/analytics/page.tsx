"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoErrorBanner,
  SoSectionHeader,
  SoSpinner,
  SoStatCard,
} from "@/app/system-owner/components/so-ui";
import { Select } from "@/app/components/ui/select";
import { getAuthHeaders } from "@/app/lib/auth";
import {
  BarChart3,
  Send,
  Eye,
  MousePointer,
  RefreshCw,
  Zap,
  XCircle,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";

type Analytics = {
  total_sent?: number;
  total_delivered?: number;
  total_opened?: number;
  total_clicked?: number;
  total_bounced?: number;
  total_unsubscribed?: number;
  delivery_rate?: number;
  open_rate?: number;
  click_rate?: number;
  bounce_rate?: number;
};

export default function EmailAnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [failureStats, setFailureStats] = useState<{
    total?: number;
    failures?: { type: string; count: number }[];
  } | null>(null);
  const [retryStats, setRetryStats] = useState<{
    total_retries?: number;
    successful_retries?: number;
  } | null>(null);
  const [days, setDays] = useState(30);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [analyticsRes, failuresRes, retriesRes] = await Promise.all([
        api.get("/api/v1/email-engine/analytics", { headers, params: { days } }),
        api.get("/api/v1/email-engine/analytics/failures", { headers, params: { days } }),
        api.get("/api/v1/email-engine/analytics/retries", { headers, params: { days } }),
      ]);
      setAnalytics(analyticsRes.data);
      setFailureStats(failuresRes.data);
      setRetryStats(retriesRes.data);
    } catch {
      setError("Failed to load email analytics. Try again in a moment.");
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <SoPageLayout
      title="Email Analytics"
      icon={BarChart3}
      description="Track delivery performance, engagement and failures across outgoing email."
      actions={
        <>
          <Select
            value={String(days)}
            onValueChange={(val) => setDays(parseInt(val, 10))}
            className="w-40"
            aria-label="Date window"
            options={[
              { value: "7", label: "Last 7 days" },
              { value: "14", label: "Last 14 days" },
              { value: "30", label: "Last 30 days" },
              { value: "60", label: "Last 60 days" },
              { value: "90", label: "Last 90 days" },
            ]}
          />
          <SoButton variant="secondary" onClick={loadData} disabled={loading}>
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </SoButton>
        </>
      }
    >
      {error && <SoErrorBanner message={error} onRetry={loadData} />}

      {loading && !analytics ? (
        <SoSpinner label="Loading analytics" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SoStatCard
              label="Total sent"
              value={analytics?.total_sent ?? 0}
              hint={`Delivery rate ${analytics?.delivery_rate ?? 0}%`}
              icon={Send}
              tone="sky"
            />
            <SoStatCard
              label="Delivered"
              value={analytics?.total_delivered ?? 0}
              hint="Successfully accepted by recipients"
              icon={CheckCircle}
              tone="emerald"
            />
            <SoStatCard
              label="Opened"
              value={analytics?.total_opened ?? 0}
              hint={`Open rate ${analytics?.open_rate ?? 0}%`}
              icon={Eye}
              tone="violet"
            />
            <SoStatCard
              label="Clicked"
              value={analytics?.total_clicked ?? 0}
              hint={`Click rate ${analytics?.click_rate ?? 0}%`}
              icon={MousePointer}
              tone="amber"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SoStatCard
              label="Bounced"
              value={analytics?.total_bounced ?? 0}
              hint={`Bounce rate ${analytics?.bounce_rate ?? 0}%`}
              icon={XCircle}
              tone={(analytics?.total_bounced ?? 0) > 0 ? "rose" : "emerald"}
            />
            <SoStatCard
              label="Unsubscribed"
              value={analytics?.total_unsubscribed ?? 0}
              hint="Recipients who opted out"
              icon={AlertTriangle}
              tone="amber"
            />
            <SoStatCard
              label="Total retries"
              value={retryStats?.total_retries ?? 0}
              hint="Delivery retry attempts"
              icon={Zap}
              tone="sky"
            />
            <SoStatCard
              label="Successful retries"
              value={retryStats?.successful_retries ?? 0}
              hint="Recovered after retry"
              icon={CheckCircle}
              tone="emerald"
            />
          </div>

          <SoCard>
            <SoSectionHeader
              title="Failure breakdown"
              description={`Error categories recorded in the last ${days} days`}
              icon={AlertTriangle}
              actions={<SoBadge tone="slate">{failureStats?.total ?? 0} total failures</SoBadge>}
            />
            {!failureStats?.failures?.length ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-10 text-center text-sm text-slate-500">
                No delivery failures recorded for this period.
              </div>
            ) : (
              <div className="space-y-2.5">
                {failureStats.failures.map((failure, index) => {
                  const pct =
                    failureStats.total && failureStats.total > 0
                      ? ((failure.count / failureStats.total) * 100).toFixed(1)
                      : "0";
                  return (
                    <div
                      key={index}
                      className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-500/10 text-rose-300">
                          <XCircle className="h-4 w-4" />
                        </span>
                        <span className="truncate text-sm font-medium capitalize text-white">
                          {failure.type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="font-mono text-xs text-slate-500">{pct}%</span>
                        <span className="font-display text-lg font-bold tabular-nums text-rose-300">
                          {failure.count}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SoCard>
        </>
      )}
    </SoPageLayout>
  );
}
