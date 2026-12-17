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
  SoField,
  SoInput,
  SoModal,
  SoSpinner,
  SoTextarea,
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { FileText, Plus, Search, Edit, Copy, Trash2, RefreshCw } from "lucide-react";
import { getAuthHeaders } from "@/app/lib/auth";
import { Select } from "@/app/components/ui/select";
import { ConfirmModal } from "@/app/components/premium/modal";

const CATEGORY_OPTIONS = [
  { value: "general", label: "General" },
  { value: "auth", label: "Authentication" },
  { value: "billing", label: "Billing" },
  { value: "outreach", label: "Outreach" },
  { value: "meetings", label: "Meetings" },
  { value: "notifications", label: "Notifications" },
];

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "draft", label: "Draft" },
];

export default function EmailTemplatesPage() {
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "inactive" | "draft">("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Record<string, unknown> | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/email-engine/templates", {
        headers: getAuthHeaders(),
        params: { status: filter === "all" ? undefined : filter, page_size: 50 },
      });
      setTemplates(res.data?.templates || []);
    } catch {
      toast.error("Failed to load templates");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const executeDelete = async () => {
    if (!confirmDeleteId) return;
    try {
      await api.delete(`/api/v1/email-engine/templates/${confirmDeleteId}`, {
        headers: getAuthHeaders(),
      });
      toast.success("Template deleted");
      setConfirmDeleteId(null);
      loadTemplates();
    } catch {
      toast.error("Failed to delete template");
      setConfirmDeleteId(null);
    }
  };

  const handleDuplicate = async (templateId: string, newName: string) => {
    try {
      await api.post(
        `/api/v1/email-engine/templates/${templateId}/duplicate`,
        { new_name: newName },
        { headers: getAuthHeaders() }
      );
      toast.success("Template duplicated");
      loadTemplates();
    } catch {
      toast.error("Failed to duplicate template");
    }
  };

  const filteredTemplates = templates.filter((t) => {
    const q = search.toLowerCase();
    return (
      String(t.name ?? "").toLowerCase().includes(q) ||
      String(t.category ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <SoPageLayout
      title="Email Templates"
      icon={FileText}
      description="Create, edit and organize reusable HTML email templates for automated workflows."
      actions={
        <SoButton variant="primary" onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4" />
          New template
        </SoButton>
      }
    >
      <SoCard className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <SoInput
              type="text"
              placeholder="Search templates by name or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select
            value={filter}
            onValueChange={(val) => setFilter(val as typeof filter)}
            className="w-full md:w-44"
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
              { value: "draft", label: "Draft" },
            ]}
          />
          <SoButton variant="secondary" size="icon" onClick={loadTemplates} disabled={loading} title="Refresh">
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
          </SoButton>
        </div>
      </SoCard>

      {loading ? (
        <SoSpinner label="Loading templates" />
      ) : filteredTemplates.length === 0 ? (
        <SoEmptyState
          icon={FileText}
          title={templates.length === 0 ? "No templates yet" : "No matching templates"}
          description={
            templates.length === 0
              ? "Create your first email template to use in automated triggers."
              : "Try a different search term or status filter."
          }
          action={
            templates.length === 0 ? (
              <SoButton variant="primary" onClick={() => setShowCreateModal(true)}>
                <Plus className="h-4 w-4" /> New template
              </SoButton>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((raw) => {
            const template = raw as {
              id?: string;
              _id?: string;
              name?: string;
              subject?: string;
              status?: string;
              category?: string;
              variables?: unknown[];
            };
            const id = template.id || template._id || "";
            return (
              <SoCard key={id} className="flex flex-col p-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
                    <FileText className="h-4 w-4" />
                  </span>
                  <SoBadge tone={statusTone(template.status)} dot>
                    {template.status || "draft"}
                  </SoBadge>
                </div>
                <h3 className="font-display text-base font-semibold tracking-tight text-white">
                  {template.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-400">
                  {template.subject || "No subject"}
                </p>
                <div className="mt-3 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  <span className="capitalize">{template.category || "general"}</span>
                  <span>{template.variables?.length || 0} variables</span>
                </div>
                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4">
                  <SoButton
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setEditingTemplate(raw)}
                  >
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </SoButton>
                  <SoButton
                    variant="secondary"
                    size="icon"
                    title="Duplicate template"
                    onClick={() => handleDuplicate(id, `${template.name} Copy`)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </SoButton>
                  <SoButton
                    variant="dangerGhost"
                    size="icon"
                    title="Delete template"
                    onClick={() => setConfirmDeleteId(id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </SoButton>
                </div>
              </SoCard>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CreateTemplateModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            loadTemplates();
          }}
        />
      )}

      {editingTemplate && (
        <EditTemplateModal
          template={editingTemplate as never}
          onClose={() => setEditingTemplate(null)}
          onSuccess={() => {
            setEditingTemplate(null);
            loadTemplates();
          }}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={executeDelete}
        title="Delete Email Template?"
        description="Are you sure you want to delete this template? This action cannot be undone."
        confirmText="Delete Template"
        variant="danger"
      />
    </SoPageLayout>
  );
}

function CreateTemplateModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [form, setForm] = useState({
    name: "",
    subject: "",
    html_content: "",
    text_content: "",
    category: "general",
    trigger_id: "",
  });
  const [triggers, setTriggers] = useState<{ id?: string; _id?: string; name: string; event_type: string }[]>([]);
  const [triggerError, setTriggerError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/api/v1/email-engine/triggers", {
        headers: getAuthHeaders(),
        params: { status: "active", page_size: 50 },
      })
      .then((res) => {
        setTriggers(res.data?.triggers || []);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!form.trigger_id) {
      setTriggerError("Please select a trigger first before creating a template");
      toast.error("Trigger required", "Please select a trigger that will use this template");
      return;
    }
    setTriggerError("");
    if (!form.name || !form.subject || !form.html_content) {
      toast.error("Missing fields", "Please fill in all required fields");
      return;
    }
    setSaving(true);
    try {
      await api.post(
        "/api/v1/email-engine/templates",
        { ...form, status: "draft" },
        { headers: getAuthHeaders() }
      );
      toast.success("Template ready", "Template created — now link it to your selected trigger");
      onSuccess();
    } catch {
      toast.error("Something went wrong", "Could not create the template. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SoModal
      open
      onClose={onClose}
      title="Create email template"
      description="Link the template to a trigger and write the email content."
      size="xl"
      footer={
        <>
          <SoButton variant="secondary" onClick={onClose}>
            Cancel
          </SoButton>
          <SoButton variant="primary" onClick={handleSubmit} loading={saving}>
            {saving ? "Creating..." : "Create template"}
          </SoButton>
        </>
      }
    >
      <div className="space-y-4">
        <SoField label="Select trigger" required hint="A template must be linked to a trigger.">
          <Select
            value={form.trigger_id}
            onValueChange={(val) => {
              setForm({ ...form, trigger_id: val });
              setTriggerError("");
            }}
            placeholder="Choose a trigger for this template..."
            options={[
              { value: "", label: "Choose a trigger for this template..." },
              ...triggers.map((t) => ({
                value: String(t.id || t._id),
                label: `${t.name} (${t.event_type})`,
              })),
            ]}
          />
          {triggerError && <p className="mt-1.5 text-xs text-amber-300">{triggerError}</p>}
        </SoField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Template name" required>
            <SoInput
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Welcome Email"
            />
          </SoField>
          <SoField label="Category">
            <Select
              value={form.category}
              onValueChange={(val) => setForm({ ...form, category: val })}
              options={CATEGORY_OPTIONS}
            />
          </SoField>
        </div>
        <SoField label="Subject" required>
          <SoInput
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Welcome to {{organization_name}}!"
          />
        </SoField>
        <SoField label="HTML content" required hint="Use {{variable_name}} for dynamic content.">
          <SoTextarea
            value={form.html_content}
            onChange={(e) => setForm({ ...form, html_content: e.target.value })}
            rows={8}
            className="font-mono text-xs"
            placeholder="<html><body><h1>Hello {{first_name}}</h1></body></html>"
          />
        </SoField>
        <SoField label="Plain text content">
          <SoTextarea
            value={form.text_content}
            onChange={(e) => setForm({ ...form, text_content: e.target.value })}
            rows={3}
            placeholder="Hello {{first_name}}, ..."
          />
        </SoField>
      </div>
    </SoModal>
  );
}

function EditTemplateModal({
  template,
  onClose,
  onSuccess,
}: {
  template: {
    id?: string;
    _id?: string;
    name?: string;
    subject?: string;
    html_content?: string;
    text_content?: string;
    category?: string;
    status?: string;
  };
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [form, setForm] = useState({
    name: template.name || "",
    subject: template.subject || "",
    html_content: template.html_content || "",
    text_content: template.text_content || "",
    category: template.category || "general",
    status: template.status || "draft",
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await api.put(`/api/v1/email-engine/templates/${template.id || template._id}`, form, {
        headers: getAuthHeaders(),
      });
      toast.success("Template updated");
      onSuccess();
    } catch {
      toast.error("Failed to update template");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SoModal
      open
      onClose={onClose}
      title="Edit template"
      description={template.name}
      size="xl"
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Template name">
            <SoInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </SoField>
          <SoField label="Subject">
            <SoInput value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </SoField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SoField label="Category">
            <Select
              value={form.category}
              onValueChange={(val) => setForm({ ...form, category: val })}
              options={CATEGORY_OPTIONS}
            />
          </SoField>
          <SoField label="Status">
            <Select
              value={form.status}
              onValueChange={(val) => setForm({ ...form, status: val })}
              options={STATUS_OPTIONS}
            />
          </SoField>
        </div>
        <SoField label="HTML content">
          <SoTextarea
            value={form.html_content}
            onChange={(e) => setForm({ ...form, html_content: e.target.value })}
            rows={8}
            className="font-mono text-xs"
          />
        </SoField>
        <SoField label="Plain text content">
          <SoTextarea
            value={form.text_content}
            onChange={(e) => setForm({ ...form, text_content: e.target.value })}
            rows={3}
          />
        </SoField>
      </div>
    </SoModal>
  );
}
