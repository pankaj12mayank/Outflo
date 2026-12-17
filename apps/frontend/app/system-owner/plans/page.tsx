"use client";

import { useState, useEffect, useCallback } from "react";
import { Edit2, RefreshCw, Eye, EyeOff, Layers, Power, Save } from "lucide-react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoCheckRow,
  SoEmptyState,
  SoField,
  SoInput,
  SoModal,
  SoSpinner,
  SoStatCard,
} from "@/app/system-owner/components/so-ui";
import { getAuthHeaders } from "@/app/lib/auth";

type Plan = {
  id: string;
  name: string;
  description: string;
  price_monthly: number;
  price_yearly: number;
  is_default: boolean;
  is_popular: boolean;
  show_on_landing?: boolean;
  status: string;
  features?: { feature_key: string; enabled: boolean; limit?: number }[];
};

export default function SystemOwnerPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    price_monthly: 0,
    price_yearly: 0,
    is_popular: false,
    show_on_landing: true,
    team_members_limit: 1,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/plans", { headers: getAuthHeaders() });
      setPlans(res.data.plans || []);
    } catch {
      toast.error("Failed to load plans");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ensureTemplates = async () => {
    setSeeding(true);
    try {
      await api.post("/api/v1/plans/seed-templates", {}, { headers: getAuthHeaders() });
      toast.success("Plans ready", "Free, Starter, Pro, Enterprise templates loaded");
      load();
    } catch {
      toast.error("Could not seed plans");
    } finally {
      setSeeding(false);
    }
  };

  const teamLimit = (plan: Plan) => {
    const f = plan.features?.find((x) => x.feature_key === "team_members");
    return f?.limit ?? 1;
  };

  const openEdit = (plan: Plan) => {
    setEditing(plan);
    setForm({
      name: plan.name,
      description: plan.description || "",
      price_monthly: plan.price_monthly,
      price_yearly: plan.price_yearly,
      is_popular: plan.is_popular,
      show_on_landing: plan.show_on_landing === true,
      team_members_limit: teamLimit(plan),
    });
  };

  const savePlan = async () => {
    if (!editing) return;
    setSaving(true);
    const features = (editing.features || []).map((f) =>
      f.feature_key === "team_members" ? { ...f, enabled: true, limit: form.team_members_limit } : f
    );
    const limits = features
      .filter((f) => f.feature_key === "team_members")
      .map(() => ({
        resource: "team_members",
        limit: form.team_members_limit,
        unit: "members",
      }));

    try {
      await api.put(
        `/api/v1/plans/${editing.id}`,
        {
          name: form.name,
          description: form.description,
          price_monthly: form.price_monthly,
          price_yearly: form.price_yearly,
          is_popular: form.is_popular,
          show_on_landing: form.show_on_landing,
          features,
          limits: limits.length ? limits : undefined,
          status: editing.status || "active",
        },
        { headers: getAuthHeaders() }
      );
      toast.success("Plan updated", `${form.name} settings saved successfully`);
      setEditing(null);
      load();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error("Something went wrong", err.response?.data?.detail || "Could not update plan. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggleLanding = async (plan: Plan) => {
    if (plan.status !== "active") {
      toast.error("Hold on", "Only active plans can be shown on the landing page");
      return;
    }
    const newState = plan.show_on_landing !== true;
    try {
      await api.put(
        `/api/v1/plans/${plan.id}`,
        { show_on_landing: newState },
        { headers: getAuthHeaders() }
      );
      toast.success(
        newState ? "Plan is now visible" : "Plan hidden from landing",
        `${plan.name} ${newState ? "will appear" : "won't appear"} on the landing page`
      );
      load();
    } catch {
      toast.error("Update failed", "Something went wrong while updating the plan");
    }
  };

  const toggleActive = async (plan: Plan) => {
    const activating = plan.status !== "active";
    try {
      await api.put(
        `/api/v1/plans/${plan.id}`,
        {
          status: activating ? "active" : "inactive",
          show_on_landing: activating ? plan.show_on_landing === true : false,
        },
        { headers: getAuthHeaders() }
      );
      toast.success(
        activating ? "Plan is now active" : "Plan has been deactivated",
        `${plan.name} is ${activating ? "live and ready to use" : "no longer available"}`
      );
      load();
    } catch {
      toast.error("Update failed", "Something went wrong while updating the plan");
    }
  };

  const activeCount = plans.filter((p) => p.status === "active").length;
  const onLandingCount = plans.filter((p) => p.status === "active" && p.show_on_landing === true).length;

  return (
    <SoPageLayout
      title="Pricing Plans"
      icon={Layers}
      description="Edit pricing, team limits and which plans appear on the public landing page."
      actions={
        <SoButton variant="secondary" onClick={ensureTemplates} loading={seeding}>
          {!seeding && <RefreshCw className="h-4 w-4" />}
          Reset templates
        </SoButton>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SoStatCard label="Total plans" value={plans.length} icon={Layers} tone="sky" />
        <SoStatCard label="Active plans" value={activeCount} hint="Available to organizations" icon={Power} tone="emerald" />
        <SoStatCard label="Visible on landing" value={onLandingCount} hint="Active + shown publicly" icon={Eye} tone="violet" />
      </div>

      {loading ? (
        <SoSpinner label="Loading plans" />
      ) : plans.length === 0 ? (
        <SoEmptyState
          icon={Layers}
          title="No plans yet"
          description="Load the default Free, Starter, Pro and Enterprise plan templates to get started."
          action={
            <SoButton variant="primary" onClick={ensureTemplates} loading={seeding}>
              Load default plans
            </SoButton>
          }
        />
      ) : (
        <div className="grid gap-4">
          {plans.map((plan) => {
            const active = plan.status === "active";
            return (
              <SoCard key={plan.id} className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-semibold tracking-tight text-white">{plan.name}</h2>
                      {plan.is_default && <SoBadge tone="sky">Default</SoBadge>}
                      {plan.is_popular && <SoBadge tone="emerald">Popular</SoBadge>}
                      <SoBadge tone={active ? "emerald" : "slate"} dot>
                        {active ? "Active" : "Inactive"}
                      </SoBadge>
                      {active && plan.show_on_landing === true && <SoBadge tone="violet">On landing</SoBadge>}
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                      {plan.description || "No description"}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                      <span className="font-display text-xl font-bold tabular-nums text-white">
                        ${plan.price_monthly}
                        <span className="ml-1 text-xs font-medium text-slate-500">/ month</span>
                      </span>
                      <span className="text-xs text-slate-500">
                        Yearly <span className="font-mono text-slate-300">${plan.price_yearly}</span>
                      </span>
                      <span className="text-xs text-slate-500">
                        Team limit <span className="font-mono text-slate-300">{teamLimit(plan)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <SoButton
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleLanding(plan)}
                      disabled={!active}
                    >
                      {plan.show_on_landing === true ? (
                        <>
                          <Eye className="h-3.5 w-3.5" /> On landing
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" /> Off landing
                        </>
                      )}
                    </SoButton>
                    <SoButton variant="secondary" size="sm" onClick={() => toggleActive(plan)}>
                      <Power className="h-3.5 w-3.5" />
                      {active ? "Deactivate" : "Activate"}
                    </SoButton>
                    <SoButton variant="primary" size="sm" onClick={() => openEdit(plan)}>
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </SoButton>
                  </div>
                </div>
              </SoCard>
            );
          })}
        </div>
      )}

      <SoModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit ${editing.name}` : "Edit plan"}
        description="Update pricing, landing visibility and team limits."
        size="lg"
        footer={
          <>
            <SoButton variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </SoButton>
            <SoButton variant="primary" onClick={savePlan} loading={saving}>
              {!saving && <Save className="h-4 w-4" />}
              Save changes
            </SoButton>
          </>
        }
      >
        <div className="space-y-4">
          <SoField label="Plan name">
            <SoInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </SoField>
          <SoField label="Description">
            <SoInput
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </SoField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SoField label="Monthly price (USD)">
              <SoInput
                type="number"
                min={0}
                value={form.price_monthly}
                onChange={(e) => setForm({ ...form, price_monthly: Number(e.target.value) })}
              />
            </SoField>
            <SoField label="Yearly price (USD)">
              <SoInput
                type="number"
                min={0}
                value={form.price_yearly}
                onChange={(e) => setForm({ ...form, price_yearly: Number(e.target.value) })}
              />
            </SoField>
          </div>
          <SoField label="Max team members" hint="Applied as the plan's team_members limit.">
            <SoInput
              type="number"
              min={1}
              value={form.team_members_limit}
              onChange={(e) => setForm({ ...form, team_members_limit: Number(e.target.value) })}
            />
          </SoField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SoCheckRow
              checked={form.is_popular}
              onChange={(v) => setForm({ ...form, is_popular: v })}
              title="Mark as popular"
              description="Highlights this plan on the landing page"
            />
            <SoCheckRow
              checked={form.show_on_landing}
              onChange={(v) => setForm({ ...form, show_on_landing: v })}
              title="Show on landing page"
              description="Requires the plan to be active"
              disabled={editing?.status !== "active"}
            />
          </div>
        </div>
      </SoModal>
    </SoPageLayout>
  );
}
