"use client";

import { useState, useEffect, useCallback } from "react";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { notificationsAPI, emailTemplatesAPI } from "@/app/lib/api";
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
  SoTabs,
  SoTextarea,
  soTableHeadClass,
  soTableRowClass,
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { Select } from "@/app/components/ui/select";
import { ConfirmModal } from "@/app/components/premium/modal";
import {
  Bell,
  BellRing,
  CheckCheck,
  FileCode,
  Mail,
  Plus,
  RefreshCw,
  Edit,
  Trash2,
  Send,
} from "lucide-react";
import { cn } from "@/app/lib/utils";

interface Notification {
  _id: string;
  type: string;
  title: string;
  message: string;
  priority: string;
  is_read: boolean;
  organization_id?: string;
  created_at: string;
}

interface EmailTemplate {
  _id: string;
  name: string;
  subject: string;
  type: string;
  is_active: boolean;
  is_default: boolean;
  body_html?: string;
}

interface EmailLog {
  _id: string;
  recipient_email: string;
  subject: string;
  status: string;
  sent_at?: string;
  error_message?: string;
}

const TYPE_LABELS: Record<string, string> = {
  billing_alert: "Billing Alert",
  smtp_failure: "SMTP Failure",
  subscription_expiry: "Subscription Expiry",
  ai_usage_alert: "AI Usage",
  scraping_failure: "Scraping Failure",
  organization_suspension: "Org Suspension",
  system_alert: "System Alert",
  user_invite: "User Invite",
  task_completed: "Task Completed",
};

const TEMPLATE_TYPE_OPTIONS = [
  { value: "billing_alert", label: "Billing Alert" },
  { value: "smtp_failure", label: "SMTP Failure" },
  { value: "subscription_expiry", label: "Subscription Expiry" },
  { value: "ai_usage_alert", label: "AI Usage Alert" },
  { value: "scraping_failure", label: "Scraping Failure" },
  { value: "system_alert", label: "System Alert" },
  { value: "user_invite", label: "User Invite" },
];

export default function NotificationsPage() {
  useSystemOwnerAuth();
  const [activeTab, setActiveTab] = useState<"notifications" | "templates" | "logs">("notifications");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyLogId, setBusyLogId] = useState<string | null>(null);

  const [templateForm, setTemplateForm] = useState({
    name: "",
    subject: "",
    type: "system_alert",
    is_active: true,
    is_default: false,
    body_html: "",
  });

  const fetchData = useCallback(async () => {
    const [notifData, templateData, logData] = await Promise.all([
      notificationsAPI.list({ limit: 50 }),
      emailTemplatesAPI.list(undefined),
      notificationsAPI.listEmailLogs({ limit: 50 }),
    ]);
    const withId = (item: Record<string, unknown>) => ({
      ...item,
      _id: String(item?._id || item?.id || ""),
    });
    const toList = (data: unknown): Record<string, unknown>[] =>
      Array.isArray(data) ? data : (data as { items?: Record<string, unknown>[] })?.items || [];
    setNotifications(toList(notifData).map(withId) as unknown as Notification[]);
    setTemplates(toList(templateData).map(withId) as unknown as EmailTemplate[]);
    setEmailLogs(toList(logData).map(withId) as unknown as EmailLog[]);
  }, []);

  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("system_owner_token") : null;
    if (token) {
      fetchData().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [fetchData]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await fetchData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCreateTemplate = async () => {
    await emailTemplatesAPI.create(templateForm);
    toast.success("Template created");
    setShowTemplateDialog(false);
    setTemplateForm({ name: "", subject: "", type: "system_alert", is_active: true, is_default: false, body_html: "" });
    fetchData();
  };

  const handleUpdateTemplate = async () => {
    if (!selectedTemplate?._id) return;
    await emailTemplatesAPI.update(selectedTemplate._id, templateForm);
    toast.success("Template updated");
    setShowTemplateDialog(false);
    setSelectedTemplate(null);
    fetchData();
  };

  const executeDeleteTemplate = async () => {
    if (!confirmDeleteId) return;
    try {
      await emailTemplatesAPI.delete(confirmDeleteId);
      toast.success("Template deleted");
    } catch {
      toast.error("Failed to delete template");
    } finally {
      setConfirmDeleteId(null);
      fetchData();
    }
  };

  const handleEditTemplate = (template: EmailTemplate) => {
    setTemplateForm({
      name: template.name,
      subject: template.subject,
      type: template.type,
      is_active: template.is_active,
      is_default: template.is_default,
      body_html: template.body_html || "",
    });
    setSelectedTemplate(template);
    setShowTemplateDialog(true);
  };

  const handleRetryEmail = async (logId: string) => {
    setBusyLogId(logId);
    try {
      await notificationsAPI.retryEmailLog(logId);
      toast.success("Email retried");
      fetchData();
    } catch {
      toast.error("Retry failed");
    } finally {
      setBusyLogId(null);
    }
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      await notificationsAPI.markRead(id);
      fetchData();
    } catch {
      toast.error("Could not mark as read");
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationsAPI.markAllRead();
      toast.success("All notifications marked as read");
      fetchData();
    } catch {
      toast.error("Could not mark all as read");
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const failedLogs = emailLogs.filter((l) => l.status === "failed").length;

  if (loading) {
    return (
      <SoPageLayout
        title="Notifications"
        icon={Bell}
        description="Monitor platform alerts, system email templates, and delivery logs."
      >
        <SoSpinner label="Loading notifications" />
      </SoPageLayout>
    );
  }

  return (
    <SoPageLayout
      title="Notifications"
      icon={Bell}
      description="Monitor platform alerts, manage system email templates, and inspect delivery logs."
      actions={
        <>
          <SoButton variant="secondary" onClick={refresh} disabled={refreshing}>
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
            Refresh
          </SoButton>
          <SoButton variant="secondary" onClick={handleMarkAllAsRead} disabled={unreadCount === 0}>
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </SoButton>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SoStatCard
          label="Unread alerts"
          value={unreadCount}
          hint={`${notifications.length} total notifications`}
          icon={BellRing}
          tone={unreadCount > 0 ? "amber" : "emerald"}
        />
        <SoStatCard
          label="Email templates"
          value={templates.length}
          hint={`${templates.filter((t) => t.is_active).length} active`}
          icon={FileCode}
          tone="sky"
        />
        <SoStatCard
          label="Email logs"
          value={emailLogs.length}
          hint={failedLogs > 0 ? `${failedLogs} failed delivery` : "No failed deliveries"}
          icon={Send}
          tone={failedLogs > 0 ? "rose" : "emerald"}
        />
      </div>

      <SoTabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { value: "notifications", label: "Notifications", count: notifications.length, icon: Bell },
          { value: "templates", label: "Email Templates", count: templates.length, icon: FileCode },
          { value: "logs", label: "Email Logs", count: emailLogs.length, icon: Mail },
        ]}
      />

      {activeTab === "notifications" && (
        <SoCard padded={false} className="overflow-hidden">
          {notifications.length === 0 ? (
            <div className="p-5">
              <SoEmptyState
                icon={Bell}
                title="No notifications"
                description="Platform alerts and system notifications will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className={soTableHeadClass}>
                  <tr>
                    <th className="px-5 py-3 font-semibold">Type</th>
                    <th className="px-5 py-3 font-semibold">Title</th>
                    <th className="px-5 py-3 font-semibold">Message</th>
                    <th className="px-5 py-3 font-semibold">Priority</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {notifications.map((notif, index) => (
                    <tr
                      key={notif._id || `notif-${index}`}
                      className={cn(soTableRowClass, "last:border-0", !notif.is_read && "bg-sky-500/[0.025]")}
                    >
                      <td className="px-5 py-3.5">
                        <SoBadge tone="slate">{TYPE_LABELS[notif.type] || notif.type}</SoBadge>
                      </td>
                      <td className="px-5 py-3.5 font-medium text-white">{notif.title}</td>
                      <td className="max-w-md truncate px-5 py-3.5 text-slate-400">{notif.message}</td>
                      <td className="px-5 py-3.5">
                        <SoBadge
                          tone={notif.priority === "urgent" ? "rose" : notif.priority === "high" ? "amber" : "sky"}
                        >
                          {notif.priority}
                        </SoBadge>
                      </td>
                      <td className="px-5 py-3.5">
                        <SoBadge tone={notif.is_read ? "slate" : "sky"} dot>
                          {notif.is_read ? "Read" : "Unread"}
                        </SoBadge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {new Date(notif.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {!notif.is_read && (
                          <SoButton variant="secondary" size="sm" onClick={() => handleMarkAsRead(notif._id)}>
                            Mark read
                          </SoButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SoCard>
      )}

      {activeTab === "templates" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <SoButton
              variant="primary"
              onClick={() => {
                setSelectedTemplate(null);
                setTemplateForm({ name: "", subject: "", type: "system_alert", is_active: true, is_default: false, body_html: "" });
                setShowTemplateDialog(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create template
            </SoButton>
          </div>
          <SoCard padded={false} className="overflow-hidden">
            {templates.length === 0 ? (
              <div className="p-5">
                <SoEmptyState
                  icon={FileCode}
                  title="No notification templates"
                  description="Create a system template to standardize platform alert emails."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className={soTableHeadClass}>
                    <tr>
                      <th className="px-5 py-3 font-semibold">Name</th>
                      <th className="px-5 py-3 font-semibold">Subject</th>
                      <th className="px-5 py-3 font-semibold">Type</th>
                      <th className="px-5 py-3 font-semibold">Default</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((template, index) => (
                      <tr key={template._id || `template-${index}`} className={cn(soTableRowClass, "last:border-0")}>
                        <td className="px-5 py-3.5 font-medium text-white">{template.name}</td>
                        <td className="max-w-xs truncate px-5 py-3.5 text-slate-400">{template.subject}</td>
                        <td className="px-5 py-3.5">
                          <SoBadge tone="slate">{TYPE_LABELS[template.type] || template.type}</SoBadge>
                        </td>
                        <td className="px-5 py-3.5">
                          {template.is_default ? <SoBadge tone="sky">Default</SoBadge> : <span className="text-slate-600">—</span>}
                        </td>
                        <td className="px-5 py-3.5">
                          <SoBadge tone={template.is_active ? "emerald" : "slate"} dot>
                            {template.is_active ? "Active" : "Inactive"}
                          </SoBadge>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <SoButton variant="secondary" size="sm" onClick={() => handleEditTemplate(template)}>
                              <Edit className="h-3.5 w-3.5" /> Edit
                            </SoButton>
                            <SoButton
                              variant="dangerGhost"
                              size="icon"
                              title="Delete template"
                              onClick={() => setConfirmDeleteId(template._id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </SoButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SoCard>
        </div>
      )}

      {activeTab === "logs" && (
        <SoCard padded={false} className="overflow-hidden">
          {emailLogs.length === 0 ? (
            <div className="p-5">
              <SoEmptyState
                icon={Mail}
                title="No email logs"
                description="System email delivery attempts will be recorded here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className={soTableHeadClass}>
                  <tr>
                    <th className="px-5 py-3 font-semibold">Recipient</th>
                    <th className="px-5 py-3 font-semibold">Subject</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Sent at</th>
                    <th className="px-5 py-3 font-semibold">Error</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {emailLogs.map((log, index) => (
                    <tr key={log._id || `log-${index}`} className={cn(soTableRowClass, "last:border-0")}>
                      <td className="px-5 py-3.5 text-slate-200">{log.recipient_email}</td>
                      <td className="max-w-xs truncate px-5 py-3.5 text-slate-400">{log.subject}</td>
                      <td className="px-5 py-3.5">
                        <SoBadge tone={statusTone(log.status)} dot>
                          {log.status}
                        </SoBadge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {log.sent_at ? new Date(log.sent_at).toLocaleString() : "—"}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3.5 text-xs text-rose-300/80">{log.error_message || "—"}</td>
                      <td className="px-5 py-3.5 text-right">
                        {log.status === "failed" && (
                          <SoButton
                            variant="secondary"
                            size="sm"
                            onClick={() => handleRetryEmail(log._id)}
                            loading={busyLogId === log._id}
                          >
                            Retry
                          </SoButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SoCard>
      )}

      <SoModal
        open={showTemplateDialog}
        onClose={() => setShowTemplateDialog(false)}
        title={selectedTemplate ? "Edit template" : "Create template"}
        description="System notification email content and routing."
        size="xl"
        footer={
          <>
            <SoButton variant="secondary" onClick={() => setShowTemplateDialog(false)}>
              Cancel
            </SoButton>
            <SoButton
              variant="primary"
              onClick={selectedTemplate ? handleUpdateTemplate : handleCreateTemplate}
            >
              {selectedTemplate ? "Update template" : "Create template"}
            </SoButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SoField label="Template name">
              <SoInput
                value={templateForm.name}
                onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                placeholder="System alert email"
              />
            </SoField>
            <SoField label="Type">
              <Select
                value={templateForm.type}
                onValueChange={(val) => setTemplateForm({ ...templateForm, type: val })}
                options={TEMPLATE_TYPE_OPTIONS}
              />
            </SoField>
          </div>
          <SoField label="Subject">
            <SoInput
              value={templateForm.subject}
              onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })}
              placeholder="Alert: {{title}}"
            />
          </SoField>
          <SoField label="Body HTML">
            <SoTextarea
              value={templateForm.body_html}
              onChange={(e) => setTemplateForm({ ...templateForm, body_html: e.target.value })}
              rows={8}
              className="font-mono text-xs"
              placeholder="<h1>{{title}}</h1><p>{{message}}</p>"
            />
          </SoField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SoCheckRow
              checked={templateForm.is_active}
              onChange={(v) => setTemplateForm({ ...templateForm, is_active: v })}
              title="Active"
              description="Show this template to notification delivery"
            />
            <SoCheckRow
              checked={templateForm.is_default}
              onChange={(v) => setTemplateForm({ ...templateForm, is_default: v })}
              title="Default template"
              description="Use when no specific template is selected"
            />
          </div>
        </div>
      </SoModal>

      <ConfirmModal
        isOpen={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={executeDeleteTemplate}
        title="Delete Template?"
        description="This notification template will be permanently removed."
        confirmText="Delete Template"
        variant="danger"
      />
    </SoPageLayout>
  );
}
