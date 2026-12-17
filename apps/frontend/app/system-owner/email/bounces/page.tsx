"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoEmptyState,
  SoErrorBanner,
  SoSpinner,
  SoStatCard,
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { getAuthHeaders } from "@/app/lib/auth";
import { AlertTriangle, RefreshCw, Mail } from "lucide-react";

interface BounceRow {
  id: string;
  email?: string;
  bounce_type?: string;
  organization_id?: string;
  timestamp?: string;
}

interface BounceStats {
  total: number;
  hard: number;
  soft: number;
  recent: BounceRow[];
}

export default function EmailBouncesPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<BounceStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/api/v1/polls/bounces/stats", {
        headers: getAuthHeaders(),
        params: { limit: 100 },
      });
      setStats(res.data);
    } catch {
      setError("Failed to load bounce stats. Try refreshing in a moment.");
      toast.error("Failed to load bounce stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <SoPageLayout
      title="Bounces"
      icon={AlertTriangle}
      description="Hard and soft bounce records captured from SMTP provider webhooks."
      actions={
        <SoButton variant="secondary" onClick={loadData} disabled={loading}>
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Refresh
        </SoButton>
      }
    >
      {error && <SoErrorBanner message={error} onRetry={loadData} />}

      {loading && !stats ? (
        <SoSpinner label="Loading bounce data" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SoStatCard
              label="Total bounces"
              value={stats?.total ?? 0}
              hint="All recorded bounces"
              icon={Mail}
              tone="slate"
            />
            <SoStatCard
              label="Hard bounces"
              value={stats?.hard ?? 0}
              hint="Permanent delivery failures"
              icon={AlertTriangle}
              tone="rose"
            />
            <SoStatCard
              label="Soft bounces"
              value={stats?.soft ?? 0}
              hint="Temporary delivery failures"
              icon={AlertTriangle}
              tone="amber"
            />
          </div>

          <SoCard padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-500/10 text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">Recent bounces</h2>
                  <p className="text-xs text-slate-500">Latest provider bounce events</p>
                </div>
              </div>
              <SoBadge tone="slate">{stats?.recent?.length ?? 0} shown</SoBadge>
            </div>

            {!stats?.recent?.length ? (
              <div className="p-5">
                <SoEmptyState
                  icon={Mail}
                  title="No bounces recorded"
                  description="Bounce webhooks from your SMTP provider will appear here when they are received."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="border-b border-white/[0.07] bg-white/[0.025] text-left text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Organization</th>
                      <th className="px-5 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recent.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.025]"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            <span className="truncate text-slate-200">{row.email || "—"}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <SoBadge tone={statusTone(row.bounce_type || "hard")}>
                            {row.bounce_type || "hard"}
                          </SoBadge>
                        </td>
                        <td className="max-w-[160px] truncate px-5 py-3.5 font-mono text-xs text-slate-400">
                          {row.organization_id || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-400">
                          {row.timestamp ? new Date(row.timestamp).toLocaleString() : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SoCard>
        </>
      )}
    </SoPageLayout>
  );
}
