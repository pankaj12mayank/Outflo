"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Database,
  Mail,
  Cpu,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Trash2,
  ShieldAlert,
} from "lucide-react";
import api from "@/app/lib/api";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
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
import { cn } from "@/app/lib/utils";
import { ConfirmModal } from "@/app/components/premium/modal";

type PlatformStatus = {
  api: { status: string; version: string; env: string };
  mongodb: { healthy?: boolean; status?: string; error?: string };
  smtp: { configured: boolean; config_count: number; has_default: boolean };
  ai?: { provider: string; model: string; healthy: boolean };
};

export default function SystemHealthPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useSystemOwnerAuth();
  const [status, setStatus] = useState<PlatformStatus | null>(null);
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [checking, setChecking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [purging, setPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/api/v1/system-owner/platform/status");
      setStatus(res.data);
    } catch {
      setStatus(null);
      setError("Could not load platform status. Sign in again as system owner.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (isAuthenticated) load();
  }, [authLoading, isAuthenticated, router, load]);

  const runHealthCheck = async () => {
    setError(null);
    setChecking(true);
    try {
      const res = await api.post("/api/v1/system-owner/platform/health-check");
      setHealth(res.data);
    } catch {
      setError("Health check failed");
    } finally {
      setChecking(false);
    }
  };

  const executePurgeDemoData = async () => {
    setConfirmPurgeOpen(false);
    setPurging(true);
    setError(null);
    try {
      const res = await api.post("/api/v1/system-owner/platform/purge-demo-data");
      setPurgeResult(res.data?.purged || {});
      await runHealthCheck();
      await load();
    } catch {
      setError("Failed to purge demo data");
    } finally {
      setPurging(false);
    }
  };

  const apiOk = status?.api?.status === "ok";
  const dbOk = status?.mongodb?.healthy === true;
  const smtpOk = Boolean(status?.smtp?.has_default);
  const aiOk = Boolean(status?.ai?.healthy);
  const healthyCount = [apiOk, dbOk, smtpOk, aiOk].filter(Boolean).length;

  return (
    <SoPageLayout
      title="System Health"
      icon={Activity}
      description="Live status of the API, database, SMTP and AI services. Run deep checks and clear CRM demo data safely."
      actions={
        <SoButton variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </SoButton>
      }
    >
      {error && <SoErrorBanner message={error} onRetry={load} />}

      {loading && !status ? (
        <SoSpinner label="Checking services" />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SoStatCard
              label="Services healthy"
              value={`${healthyCount} / 4`}
              hint={healthyCount === 4 ? "All systems operational" : "Some services need attention"}
              icon={Activity}
              tone={healthyCount === 4 ? "emerald" : healthyCount >= 2 ? "amber" : "rose"}
            />
            <SoStatCard
              label="API"
              value={status?.api?.version || "—"}
              hint={status?.api?.env ? `${status.api.env} environment` : "API status"}
              icon={Activity}
              tone={apiOk ? "emerald" : "rose"}
            />
            <SoStatCard
              label="SMTP"
              value={status?.smtp?.configured ? `${status.smtp.config_count} config${status.smtp.config_count === 1 ? "" : "s"}` : "Not set"}
              hint={status?.smtp?.has_default ? "Default sender ready" : "No default sender"}
              icon={Mail}
              tone={smtpOk ? "emerald" : "amber"}
            />
            <SoStatCard
              label="AI routing"
              value={status?.ai?.provider || "—"}
              hint={status?.ai?.model || "No model configured"}
              icon={Cpu}
              tone={aiOk ? "emerald" : "rose"}
            />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <SoCard>
              <SoSectionHeader
                title="Service status"
                description="Current health of each core dependency"
                icon={ShieldAlert}
                actions={
                  <SoButton variant="secondary" size="sm" onClick={runHealthCheck} loading={checking}>
                    {!checking && <Activity className="h-3.5 w-3.5" />}
                    Run full health check
                  </SoButton>
                }
              />
              <div className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07]">
                <StatusRow
                  ok={apiOk}
                  icon={Activity}
                  label="API"
                  detail={`Version ${status?.api?.version || "—"} · ${status?.api?.env || "—"}`}
                />
                <StatusRow
                  ok={dbOk}
                  icon={Database}
                  label="Database"
                  detail={status?.mongodb?.status || status?.mongodb?.error || "Unknown"}
                />
                <StatusRow
                  ok={smtpOk}
                  icon={Mail}
                  label="SMTP"
                  detail={status?.smtp?.configured ? `${status.smtp.config_count} configuration(s) · default ${status.smtp.has_default ? "set" : "missing"}` : "Not configured"}
                />
                <StatusRow
                  ok={aiOk}
                  icon={Cpu}
                  label={status?.ai?.provider || "AI"}
                  detail={`${status?.ai?.model || "—"} · ${aiOk ? "online" : "offline"}`}
                />
              </div>

              {health && (
                <div className="mt-5">
                  <p className="mb-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Latest health check result
                  </p>
                  <pre className="max-h-56 overflow-auto rounded-xl border border-white/[0.07] bg-[#070a12] p-4 font-mono text-xs leading-relaxed text-slate-300">
                    {JSON.stringify(health, null, 2)}
                  </pre>
                </div>
              )}
            </SoCard>

            <SoCard>
              <SoSectionHeader
                title="Reset dashboard CRM data"
                description="Clears leads, campaigns, emails, scraping jobs and activity logs so the dashboard reflects only new real usage. Organizations and user accounts are not touched."
                icon={Trash2}
              />
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-4 text-xs leading-relaxed text-amber-200/90">
                This permanently removes existing CRM records across the platform. Use it once when you want a clean
                baseline for the System Owner dashboard. It does not delete organizations or user accounts.
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <SoButton
                  variant="danger"
                  onClick={() => setConfirmPurgeOpen(true)}
                  disabled={purging}
                >
                  {purging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  {purging ? "Purging…" : "Purge CRM demo data"}
                </SoButton>
              </div>

              {purgeResult && (
                <div className="mt-5">
                  <p className="mb-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Last purge result
                  </p>
                  <pre className="overflow-auto rounded-xl border border-white/[0.07] bg-[#070a12] p-4 font-mono text-xs leading-relaxed text-slate-300">
                    {JSON.stringify(purgeResult, null, 2)}
                  </pre>
                </div>
              )}
            </SoCard>
          </div>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-500">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/80" />
            If you see a &quot;Session mismatch&quot; error, sign out and sign in again as the system owner account only.
          </p>
        </>
      )}

      <ConfirmModal
        isOpen={confirmPurgeOpen}
        onClose={() => setConfirmPurgeOpen(false)}
        onConfirm={executePurgeDemoData}
        title="Purge All CRM Demo Data?"
        description="Delete all leads, campaigns, emails, scraping jobs, and related CRM activity? Organizations and users are kept."
        confirmText="Purge CRM Data"
        variant="danger"
        isLoading={purging}
      />
    </SoPageLayout>
  );
}

function StatusRow({
  ok,
  icon: Icon,
  label,
  detail,
}: {
  ok?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  detail: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
          ok
            ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300"
            : "border-rose-400/20 bg-rose-500/10 text-rose-300"
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium capitalize text-white">{label}</div>
        <div className="truncate text-xs text-slate-500">{detail}</div>
      </div>
      <SoBadge tone={ok ? "emerald" : "rose"} dot>
        {ok ? "Healthy" : "Issue"}
      </SoBadge>
      {ok ? (
        <CheckCircle2 className="hidden h-4 w-4 text-emerald-400 sm:block" />
      ) : (
        <XCircle className="hidden h-4 w-4 text-rose-400 sm:block" />
      )}
    </div>
  );
}
