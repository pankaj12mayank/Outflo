"use client";

import { useEffect, useState, useCallback } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoEmptyState,
  SoErrorBanner,
  SoField,
  SoInput,
  SoSpinner,
  SoStatCard,
  SoSwitch,
  SoTabs,
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { getAuthHeaders } from "@/app/lib/auth";
import { RefreshCw, CreditCard, History, Save, Wallet } from "lucide-react";

interface GatewaySettings {
  stripe?: { enabled?: boolean; publishable_key?: string; secret_key?: string };
  razorpay?: { enabled?: boolean; key_id?: string; key_secret?: string };
}

interface BillingHistoryItem {
  id?: string;
  _id?: string;
  event_type?: string;
  organization_name?: string;
  email?: string;
  amount?: number;
  status?: string;
  created_at?: string;
}

export default function PaymentsPage() {
  const [loading, setLoading] = useState(true);
  const [gateways, setGateways] = useState<GatewaySettings | null>(null);
  const [history, setHistory] = useState<BillingHistoryItem[]>([]);
  const [tab, setTab] = useState<"gateways" | "history">("gateways");
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [stripeKey, setStripeKey] = useState("");
  const [stripeSecret, setStripeSecret] = useState("");
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [razorpayKey, setRazorpayKey] = useState("");
  const [razorpaySecret, setRazorpaySecret] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const results = await Promise.allSettled([
        api.get("/api/v1/system-owner/payments/settings", { headers: getAuthHeaders() }),
        api.get("/api/v1/system-owner/billing/history", { headers: getAuthHeaders(), params: { limit: 100 } }),
      ]);

      const settingsResult = results[0];
      if (settingsResult.status === "fulfilled") {
        const data = settingsResult.value.data?.gateways || {};
        setGateways(data);
        setStripeEnabled(data.stripe?.enabled || false);
        setStripeKey(data.stripe?.publishable_key || "");
        setStripeSecret(data.stripe?.secret_key || "");
        setRazorpayEnabled(data.razorpay?.enabled || false);
        setRazorpayKey(data.razorpay?.key_id || "");
        setRazorpaySecret(data.razorpay?.key_secret || "");
      } else {
        setGateways({ stripe: { enabled: false }, razorpay: { enabled: false } });
      }

      const historyResult = results[1];
      if (historyResult.status === "fulfilled") {
        setHistory(historyResult.value.data?.history || []);
      } else {
        setHistory([]);
      }
    } catch (err: unknown) {
      console.error("Billing load error:", err);
      setLoadError("Failed to load billing data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveSettings = async () => {
    setSaving(true);
    try {
      await api.put(
        "/api/v1/system-owner/payments/settings",
        {
          stripe: { enabled: stripeEnabled, publishable_key: stripeKey, secret_key: stripeSecret },
          razorpay: { enabled: razorpayEnabled, key_id: razorpayKey, key_secret: razorpaySecret },
        },
        { headers: getAuthHeaders() }
      );
      toast.success("Settings saved");
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { detail?: string } } };
      toast.error("Save failed", errObj.response?.data?.detail || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleGatewayToggle = async (provider: "stripe" | "razorpay", enabled: boolean) => {
    try {
      if (provider === "stripe") {
        setStripeEnabled(enabled);
        await api.put(
          "/api/v1/system-owner/payments/settings",
          { stripe: { enabled } },
          { headers: getAuthHeaders() }
        );
      } else {
        setRazorpayEnabled(enabled);
        await api.put(
          "/api/v1/system-owner/payments/settings",
          { razorpay: { enabled } },
          { headers: getAuthHeaders() }
        );
      }
      toast.success(`${provider} ${enabled ? "enabled" : "disabled"}`);
    } catch {
      toast.error("Failed to update gateway");
      if (provider === "stripe") setStripeEnabled(!enabled);
      else setRazorpayEnabled(!enabled);
    }
  };

  const activeGateways = [stripeEnabled, razorpayEnabled].filter(Boolean).length;
  const completedVolume = history
    .filter((h) => h.status === "completed" && h.amount != null)
    .reduce((sum, h) => sum + Number(h.amount), 0);

  return (
    <SoPageLayout
      title="Billing & Payments"
      icon={Wallet}
      description="Configure payment gateways and review subscription billing events across all organizations."
      actions={
        <SoButton variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          Refresh
        </SoButton>
      }
    >
      {loadError && <SoErrorBanner message={loadError} onRetry={load} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SoStatCard
          label="Active gateways"
          value={`${activeGateways} / 2`}
          hint={gateways ? "Stripe & Razorpay" : "Loading settings"}
          icon={CreditCard}
          tone={activeGateways > 0 ? "emerald" : "slate"}
        />
        <SoStatCard
          label="Billing events"
          value={history.length}
          hint="Last 100 recorded events"
          icon={History}
          tone="sky"
        />
        <SoStatCard
          label="Completed volume"
          value={`$${completedVolume.toFixed(2)}`}
          hint="Sum of completed events shown"
          icon={Wallet}
          tone="violet"
        />
      </div>

      <SoTabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "gateways", label: "Gateways", icon: CreditCard },
          { value: "history", label: "Billing history", icon: History, count: history.length },
        ]}
      />

      {loading ? (
        <SoSpinner label="Loading billing data" />
      ) : tab === "gateways" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <SoCard>
              <div className="mb-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Stripe</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Accept international card payments</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <SoBadge tone={stripeEnabled ? "emerald" : "slate"} dot>
                    {stripeEnabled ? "Enabled" : "Disabled"}
                  </SoBadge>
                  <SoSwitch
                    checked={stripeEnabled}
                    onChange={(v) => handleGatewayToggle("stripe", v)}
                    label="Enable Stripe"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <SoField label="Publishable key">
                  <SoInput
                    value={stripeKey}
                    onChange={(e) => setStripeKey(e.target.value)}
                    placeholder="pk_live_xxxxxxxxxxxx"
                  />
                </SoField>
                <SoField label="Secret key">
                  <SoInput
                    type="password"
                    value={stripeSecret}
                    onChange={(e) => setStripeSecret(e.target.value)}
                    placeholder="sk_live_xxxxxxxxxxxx"
                  />
                </SoField>
              </div>
            </SoCard>

            <SoCard>
              <div className="mb-5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-300">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">Razorpay</h2>
                    <p className="mt-0.5 text-xs text-slate-500">Accept UPI, cards and net banking</p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <SoBadge tone={razorpayEnabled ? "emerald" : "slate"} dot>
                    {razorpayEnabled ? "Enabled" : "Disabled"}
                  </SoBadge>
                  <SoSwitch
                    checked={razorpayEnabled}
                    onChange={(v) => handleGatewayToggle("razorpay", v)}
                    label="Enable Razorpay"
                  />
                </div>
              </div>
              <div className="space-y-4">
                <SoField label="Key ID">
                  <SoInput
                    value={razorpayKey}
                    onChange={(e) => setRazorpayKey(e.target.value)}
                    placeholder="rzp_live_xxxxxxxxxxxx"
                  />
                </SoField>
                <SoField label="Key secret">
                  <SoInput
                    type="password"
                    value={razorpaySecret}
                    onChange={(e) => setRazorpaySecret(e.target.value)}
                    placeholder="xxxxxxxxxxxxxxxxxxxxxxxx"
                  />
                </SoField>
              </div>
            </SoCard>
          </div>

          <div className="flex justify-end">
            <SoButton variant="primary" onClick={saveSettings} loading={saving}>
              {!saving && <Save className="h-4 w-4" />}
              Save gateway settings
            </SoButton>
          </div>
        </div>
      ) : history.length === 0 ? (
        <SoEmptyState
          icon={History}
          title="No billing history"
          description="Billing events will appear here when organizations subscribe to plans."
        />
      ) : (
        <SoCard padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="border-b border-white/[0.07] bg-white/[0.025] text-left text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item, index) => (
                  <tr
                    key={item.id || item._id || index}
                    className="border-b border-white/[0.05] last:border-0 hover:bg-white/[0.025]"
                  >
                    <td className="px-5 py-4 font-medium capitalize text-white">
                      {(item.event_type || "Billing event").replace(/_/g, " ")}
                    </td>
                    <td className="px-5 py-4">
                      <div className="text-slate-200">{item.organization_name || "Unknown organization"}</div>
                      {item.email && <div className="text-xs text-slate-500">{item.email}</div>}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-400">
                      {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
                    </td>
                    <td className="px-5 py-4 text-right font-mono text-emerald-300">
                      {item.amount != null && !Number.isNaN(Number(item.amount))
                        ? `$${Number(item.amount).toFixed(2)}`
                        : "—"}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <SoBadge tone={statusTone(item.status)}>{item.status || "pending"}</SoBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SoCard>
      )}
    </SoPageLayout>
  );
}
