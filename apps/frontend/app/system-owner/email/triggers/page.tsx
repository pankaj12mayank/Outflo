"use client";

import { useState, useEffect, useCallback } from "react";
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
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { Zap, Plus, Edit, Trash2, RefreshCw, Play, Pause, Clock } from "lucide-react";
import { getAuthHeaders } from "@/app/lib/auth";
import { Select } from "@/app/components/ui/select";
import { ConfirmModal } from "@/app/components/premium/modal";

const EVENT_TYPES = [
  { value: "welcome", label: "Welcome", category: "Auth" },
  { value: "email_verification", label: "Email Verification", category: "Auth" },
  { value: "password_reset", label: "Password Reset", category: "Auth" },
  { value: "password_changed", label: "Password Changed", category: "Auth" },
  { value: "suspicious_login", label: "Suspicious Login", category: "Auth" },
  { value: "payment_success", label: "Payment Success", category: "Billing" },
  { value: "payment_failed", label: "Payment Failed", category: "Billing" },
  { value: "invoice_generated", label: "Invoice Generated", category: "Billing" },
  { value: "plan_upgraded", label: "Plan Upgraded", category: "Billing" },
  { value: "plan_downgraded", label: "Plan Downgraded", category: "Billing" },
  { value: "trial_started", label: "Trial Started", category: "Billing" },
  { value: "trial_ending", label: "Trial Ending", category: "Billing" },
  { value: "subscription_cancelled", label: "Subscription Cancelled", category: "Billing" },
  { value: "usage_limit_reached", label: "Usage Limit Reached", category: "Billing" },
  { value: "meeting_scheduled", label: "Meeting Scheduled", category: "Meetings" },
  { value: "meeting_reminder", label: "Meeting Reminder", category: "Meetings" },
  { value: "meeting_cancelled", label: "Meeting Cancelled", category: "Meetings" },
  { value: "post_meeting_followup", label: "Post Meeting Follow-up", category: "Meetings" },
  { value: "cold_outreach", label: "Cold Outreach", category: "Outreach" },
  { value: "follow_up_1", label: "Follow-up 1", category: "Outreach" },
  { value: "follow_up_2", label: "Follow-up 2", category: "Outreach" },
  { value: "final_bump", label: "Final Bump", category: "Outreach" },
  { value: "interested_lead", label: "Interested Lead", category: "AI" },
  { value: "pricing_inquiry", label: "Pricing Inquiry", category: "AI" },
  { value: "meeting_request", label: "Meeting Request", category: "AI" },
  { value: "maybe_later", label: "Maybe Later", category: "AI" },
  { value: "out_of_office", label: "Out of Office", category: "AI" },
];

const PRIORITY_OPTIONS = [
  { value: "1", label: "High" },
  { value: "5", label: "Normal" },
  { value: "10", label: "Low" },
];

type Trigger = {
  id?: string;
  _id?: string;
  name: string;
  event_type: string;
  template_id?: string;
  delay_seconds?: number;
  retry_enabled?: boolean;
  retry_limit?: number;
  priority?: number;
  status?: string;
};

type TemplateRef = { id?: string; _id?: string; name: string };

export default function EmailTriggersPage() {
  const [loading, setLoading] = useState(true);
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [templates, setTemplates] = useState<TemplateRef[]>([]);
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTrigger, setEditingTrigger] = useState<Trigger | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [triggersRes, templatesRes] = await Promise.all([
        api.get("/api/v1/email-engine/triggers", {
          headers: getAuthHeaders(),
          params: { status: filter === "all" ? undefined : filter, page_size: 50 },
        }),
        api.get("/api/v1/email-engine/templates", {
          headers: getAuthHeaders(),
          params: { status: "active", page_size: 50 },
        }),
      ]);
      setTriggers(triggersRes.data?.triggers || []);
      setTemplates(templatesRes.data?.templates || []);
    } catch {
      toast.error("Failed to load triggers");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const executeDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      await api.delete(`/api/v1/email-engine/triggers/${confirmDeleteId}`, {
        headers: getAuthHeaders(),
      });
      toast.success("Trigger deleted");
      setConfirmDeleteId(null);
      loadData();
    } catch {
      toast.error("Failed to delete trigger");
      setConfirmDeleteId(null);
    }
  };

  const handleToggle = async (trigger: Trigger) => {
    const id = trigger.id || trigger._id || "";
    const newStatus = trigger.status === "active" ? "inactive" : "active";
    setBusyId(id);
    try {
      await api.put(
        `/api/v1/email-engine/triggers/${id}`,
        { status: newStatus },
        { headers: getAuthHeaders() }
      );
      toast.success(`Trigger ${newStatus === "active" ? "activated" : "paused"}`);
      loadData();
    } catch {
      toast.error("Failed to update trigger");
    } finally {
      setBusyId(null);
    }
  };

  const getEventLabel = (eventType: string) =>
    EVENT_TYPES.find((e) => e.value === eventType)?.label || eventType;

  const getCategory = (eventType: string) =>
    EVENT_TYPES.find((e) => e.value === eventType)?.category || "Other";

  const categoryTone = (category: string) => {
    switch (category) {
      case "Auth":
        return "sky" as const;
      case "Billing":
        return "emerald" as const;
      case "Meetings":
        return "violet" as const;
      case "Outreach":
        return "amber" as const;
      default:
        return "slate" as const;
    }
  };

  const activeCount = triggers.filter((t) => t.status === "active").length;

  return (
    <SoPageLayout
      title="Email Triggers"
      icon={Zap}
      description="Configure event-driven rules that decide when each email template is sent."
      actions={
        <SoButton variant="primary" onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4" />
          New trigger
        </SoButton>
      }
    >
      <SoCard className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={filter}
            onValueChange={(val) => setFilter(val as typeof filter)}
            className="w-44"
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
          <SoButton variant="secondary" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </SoButton>
          <span className="ml-auto text-xs text-slate-500">
            <span className="font-mono text-emerald-300">{activeCount}</span> active ·{" "}
            <span className="font-mono text-slate-300">{triggers.length}</span> shown
          </span>
        </div>
      </SoCard>

      {loading ? (
        <SoSpinner label="Loading triggers" />
      ) : triggers.length === 0 ? (
        <SoEmptyState
          icon={Zap}
          title="No triggers configured"
          description="Create triggers to automate email delivery based on events like welcome, payments or meetings."
          action={
            <SoButton variant="primary" onClick={() => setShowCreateModal(true)}>
              <Plus className="h-4 w-4" /> New trigger
            </SoButton>
          }
        />
      ) : (
        <div className="space-y-3">
          {triggers.map((trigger) => {
            const id = trigger.id || trigger._id || "";
            const active = trigger.status === "active";
            const linkedTemplate = templates.find(
              (tmpl) => (tmpl.id || tmpl._id) === trigger.template_id
            );
            return (
              <SoCard key={id} className="p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                        active
                          ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-300"
                          : "border-white/10 bg-white/[0.04] text-slate-400"
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-sm font-semibold text-white">{trigger.name}</h3>
                        <SoBadge tone={statusTone(trigger.status || "inactive")} dot>
                          {trigger.status || "inactive"}
                        </SoBadge>
                        <SoBadge tone={categoryTone(getCategory(trigger.event_type))}>
                          {getCategory(trigger.event_type)}
                        </SoBadge>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {getEventLabel(trigger.event_type)}
                        {linkedTemplate ? ` → ${linkedTemplate.name}` : " · No template linked"}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {trigger.delay_seconds && trigger.delay_seconds > 0
                            ? `${trigger.delay_seconds}s delay`
                            : "Immediate"}
                        </span>
                        {trigger.retry_enabled && (
                          <span className="inline-flex items-center gap-1">
                            <RefreshCw className="h-3 w-3" />
                            {trigger.retry_limit ?? 3} retries
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <SoButton
                      variant="secondary"
                      size="sm"
                      onClick={() => handleToggle(trigger)}
                      loading={busyId === id}
                      title={active ? "Pause trigger" : "Activate trigger"}
                    >
                      {busyId === id ? null : active ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      {active ? "Pause" : "Activate"}
                    </SoButton>
                    <SoButton variant="secondary" size="icon" title="Edit trigger" onClick={() => setEditingTrigger(trigger)}>
                      <Edit className="h-3.5 w-3.5" />
                    </SoButton>
                    <SoButton
                      variant="dangerGhost"
                      size="icon"
                      title="Delete trigger"
                      onClick={() => setConfirmDeleteId(id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </SoButton>
                  </div>
                </div>
              </SoCard>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CreateTriggerModal
          templates={templates}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadData();
          }}
        />
      )}

      {editingTrigger && (
        <EditTriggerModal
          trigger={editingTrigger}
          templates={templates}
          onClose={() => setEditingTrigger(null)}
          onSuccess={() => {
            setEditingTrigger(null);
            loadData();
          }}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={executeDelete}
        title="Delete Email Trigger?"
        description="Are you sure you want to delete this trigger? Automated emails for this event will stop."
        confirmText="Delete Trigger"
        variant="danger"
      />
    </SoPageLayout>
  );
}

function CreateTriggerModal({
  templates,
  onClose,
  onSuccess,
}: {
  templates: TemplateRef[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    event_type: "welcome",
    template_id: "",
    delay_seconds: 0,
    retry_enabled: true,
    retry_limit: 3,
    priority: 5,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    if (!form.name || !form.template_id) {
      toast.error("Please fill in required fields");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/v1/email-engine/triggers", form, { headers: getAuthHeaders() });
      toast.success("Trigger created");
      onSuccess();
    } catch {
      toast.error("Failed to create trigger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SoModal
      open
      onClose={onClose}
      title="Create email trigger"
      description="Choose an event, link a template and decide how it should be delivered."
      size="lg"
      footer={
        <>
          <SoButton variant="secondary" onClick={onClose}>
            Cancel
          </SoButton>
          <SoButton variant="primary" onClick={handleSubmit} loading={saving}>
            {saving ? "Creating..." : "Create trigger"}
          </SoButton>
        </>
      }
    >
      <div className="space-y-4">
        <SoField label="Trigger name" required>
          <SoInput
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Welcome Email Trigger"
          />
        </SoField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Event type" required>
            <Select
              value={form.event_type}
              onValueChange={(val) => setForm({ ...form, event_type: val })}
              options={EVENT_TYPES.map((event) => ({
                value: event.value,
                label: `${event.label} (${event.category})`,
              }))}
            />
          </SoField>
          <SoField label="Priority">
            <Select
              value={String(form.priority)}
              onValueChange={(val) => setForm({ ...form, priority: parseInt(val, 10) })}
              options={PRIORITY_OPTIONS}
            />
          </SoField>
        </div>
        <SoField label="Email template" required>
          {templates.length === 0 ? (
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-4 text-sm text-amber-200">
              <p>No active templates available.</p>
              <a href="/system-owner/email/templates" className="mt-1 inline-block text-xs underline">
                Create a template first →
              </a>
            </div>
          ) : (
            <Select
              value={form.template_id}
              onValueChange={(val) => setForm({ ...form, template_id: val })}
              placeholder="Select a template"
              options={[
                { value: "", label: "Select a template" },
                ...templates.map((t) => ({ value: String(t._id || t.id), label: t.name })),
              ]}
            />
          )}
        </SoField>
        <SoField label="Delay (seconds)" hint="0 sends immediately after the event.">
          <SoInput
            type="number"
            min={0}
            value={form.delay_seconds}
            onChange={(e) => setForm({ ...form, delay_seconds: parseInt(e.target.value) || 0 })}
          />
        </SoField>
        <SoCheckRow
          checked={form.retry_enabled}
          onChange={(v) => setForm({ ...form, retry_enabled: v })}
          title="Enable retries"
          description="Retry failed deliveries automatically"
        />
        {form.retry_enabled && (
          <SoField label="Max retry attempts">
            <SoInput
              type="number"
              min={1}
              max={10}
              value={form.retry_limit}
              onChange={(e) => setForm({ ...form, retry_limit: parseInt(e.target.value) || 3 })}
            />
          </SoField>
        )}
      </div>
    </SoModal>
  );
}

function EditTriggerModal({
  trigger,
  templates,
  onClose,
  onSuccess,
}: {
  trigger: Trigger;
  templates: TemplateRef[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    name: trigger.name,
    template_id: trigger.template_id || "",
    delay_seconds: trigger.delay_seconds || 0,
    retry_enabled: trigger.retry_enabled ?? false,
    retry_limit: trigger.retry_limit || 3,
    priority: trigger.priority ?? 5,
    status: trigger.status || "inactive",
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await api.put(`/api/v1/email-engine/triggers/${trigger.id || trigger._id}`, form, {
        headers: getAuthHeaders(),
      });
      toast.success("Trigger updated");
      onSuccess();
    } catch {
      toast.error("Failed to update trigger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SoModal
      open
      onClose={onClose}
      title="Edit trigger"
      description={trigger.name}
      size="lg"
      footer={
        <>
          <SoButton variant="secondary" onClick={onClose}>
            Cancel
          </SoButton>
          <SoButton variant="primary" onClick={handleSubmit} loading={saving}>
            {saving ? "Saving..." : "Save changes"}
          </SoButton>
        </>
      }
    >
      <div className="space-y-4">
        <SoField label="Trigger name">
          <SoInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </SoField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Email template">
            <Select
              value={form.template_id}
              onValueChange={(val) => setForm({ ...form, template_id: val })}
              options={templates.map((t) => ({ value: String(t.id || t._id), label: t.name }))}
            />
          </SoField>
          <SoField label="Status">
            <Select
              value={form.status}
              onValueChange={(val) => setForm({ ...form, status: val })}
              options={[
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
            />
          </SoField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Delay (seconds)">
            <SoInput
              type="number"
              min={0}
              value={form.delay_seconds}
              onChange={(e) => setForm({ ...form, delay_seconds: parseInt(e.target.value) || 0 })}
            />
          </SoField>
          <SoField label="Priority">
            <Select
              value={String(form.priority)}
              onValueChange={(val) => setForm({ ...form, priority: parseInt(val, 10) })}
              options={PRIORITY_OPTIONS}
            />
          </SoField>
        </div>
        <SoCheckRow
          checked={form.retry_enabled}
          onChange={(v) => setForm({ ...form, retry_enabled: v })}
          title="Enable retries"
          description="Retry failed deliveries automatically"
        />
        {form.retry_enabled && (
          <SoField label="Max retry attempts">
            <SoInput
              type="number"
              min={1}
              max={10}
              value={form.retry_limit}
              onChange={(e) => setForm({ ...form, retry_limit: parseInt(e.target.value) || 3 })}
            />
          </SoField>
        )}
      </div>
    </SoModal>
  );
}
