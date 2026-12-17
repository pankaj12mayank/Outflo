"use client";

import { useState, useEffect, useCallback } from "react";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { getAuthHeaders } from "@/app/lib/auth";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoCheckRow,
  SoField,
  SoInput,
  SoSectionHeader,
  SoSpinner,
  SoStatCard,
} from "@/app/system-owner/components/so-ui";
import { Save, Mail, Send, Eye, EyeOff, Server, ShieldCheck, Inbox } from "lucide-react";

type SmtpConfig = {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  password?: string;
  from_email: string;
  from_name: string;
  use_tls: boolean;
  is_default: boolean;
  is_active: boolean;
};

export default function SystemOwnerSmtpPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [configs, setConfigs] = useState<SmtpConfig[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<"unknown" | "connected" | "failed">("unknown");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: "Primary SMTP",
    host: "",
    port: 587,
    username: "",
    password: "",
    from_email: "",
    from_name: "Outflo",
    use_tls: true,
    is_default: true,
  });
  const [testTo, setTestTo] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/v1/smtp/configs", { headers: getAuthHeaders() });
      setConfigs(res.data || []);
      const def = (res.data as SmtpConfig[])?.find((c) => c.is_default);
      if (def) {
        setEditingId(def.id);
        setForm({
          name: def.name,
          host: def.host,
          port: def.port,
          username: def.username,
          password: "",
          from_email: def.from_email,
          from_name: def.from_name,
          use_tls: def.use_tls ?? true,
          is_default: true,
        });
        setConnectionStatus(def.is_active ? "connected" : "unknown");
      }
    } catch {
      toast.error("Failed to load SMTP configs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form, is_active: true };
      if (editingId) {
        await api.put(`/api/v1/smtp/configs/${editingId}`, payload, { headers: getAuthHeaders() });
        toast.success("SMTP configuration saved");
        setConnectionStatus("connected");
      } else {
        const res = await api.post("/api/v1/smtp/configs", payload, { headers: getAuthHeaders() });
        setEditingId(res.data.id);
        toast.success("SMTP configuration created");
        setConnectionStatus("connected");
      }
      load();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error("Save failed", err.response?.data?.detail || "Could not save configuration");
      setConnectionStatus("failed");
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    if (!testTo) {
      toast.error("Enter a test email address");
      return;
    }
    setTesting(true);
    try {
      await api.post(
        "/api/v1/system-owner/platform/test-email",
        { recipient: testTo, subject: "Outflo SMTP test", body: "SMTP is working." },
        { headers: getAuthHeaders() }
      );
      toast.success("Test email sent successfully!", `Delivered to ${testTo}`);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error("Test failed", err.response?.data?.detail || "Could not send test email");
    } finally {
      setTesting(false);
    }
  };

  const statusBadge = (
    <SoBadge
      tone={connectionStatus === "connected" ? "emerald" : connectionStatus === "failed" ? "rose" : "slate"}
      dot
    >
      {connectionStatus === "connected" ? "Connected" : connectionStatus === "failed" ? "Failed" : "Not configured"}
    </SoBadge>
  );

  if (loading) {
    return (
      <SoPageLayout
        title="SMTP & Sender"
        icon={Mail}
        description="Configure the outgoing mail server and sender identity used for platform emails."
      >
        <SoSpinner label="Loading SMTP settings" />
      </SoPageLayout>
    );
  }

  return (
    <SoPageLayout
      title="SMTP & Sender"
      icon={Mail}
      description="Configure the outgoing mail server and sender identity used for platform emails. No .env edits required."
      actions={
        <>
          {statusBadge}
          <SoButton variant="primary" onClick={save} loading={saving}>
            {!saving && <Save className="h-4 w-4" />}
            Save configuration
          </SoButton>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SoStatCard
          label="Connection"
          value={connectionStatus === "connected" ? "Connected" : connectionStatus === "failed" ? "Failed" : "Not set"}
          hint={form.host || "No host configured"}
          icon={Server}
          tone={connectionStatus === "connected" ? "emerald" : connectionStatus === "failed" ? "rose" : "slate"}
        />
        <SoStatCard
          label="Encryption"
          value={form.use_tls ? "TLS / SSL" : "None"}
          hint={`Port ${form.port || "—"}`}
          icon={ShieldCheck}
          tone={form.use_tls ? "emerald" : "amber"}
        />
        <SoStatCard
          label="Sender"
          value={form.from_name || "—"}
          hint={form.from_email || "From email not set"}
          icon={Inbox}
          tone="sky"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SoCard>
          <SoSectionHeader
            title="Server settings"
            description="Host and authentication for your SMTP provider"
            icon={Server}
          />
          <div className="space-y-4">
            <SoField label="Configuration name">
              <SoInput
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="My SMTP Server"
              />
            </SoField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
              <SoField label="SMTP host">
                <SoInput
                  value={form.host}
                  onChange={(e) => setForm({ ...form, host: e.target.value })}
                  placeholder="smtp.example.com"
                />
              </SoField>
              <SoField label="Port">
                <SoInput
                  type="number"
                  value={form.port}
                  onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
                  placeholder="587"
                />
              </SoField>
            </div>
            <SoField label="Username">
              <SoInput
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="user@example.com"
              />
            </SoField>
            <SoField
              label="Password"
              hint={editingId ? "Leave blank to keep the current saved password." : undefined}
            >
              <div className="relative">
                <SoInput
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={editingId ? "Leave blank to keep current" : "Enter password"}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </SoField>
          </div>
        </SoCard>

        <div className="space-y-6">
          <SoCard>
            <SoSectionHeader
              title="Sender settings"
              description="How recipients see your emails"
              icon={Mail}
            />
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SoField label="From name">
                  <SoInput
                    value={form.from_name}
                    onChange={(e) => setForm({ ...form, from_name: e.target.value })}
                    placeholder="Outflo"
                  />
                </SoField>
                <SoField label="From email">
                  <SoInput
                    type="email"
                    value={form.from_email}
                    onChange={(e) => setForm({ ...form, from_email: e.target.value })}
                    placeholder="noreply@example.com"
                  />
                </SoField>
              </div>
              <SoCheckRow
                checked={form.use_tls}
                onChange={(v) => setForm({ ...form, use_tls: v })}
                title="Use TLS / SSL"
                description="Recommended for secure email delivery"
              />
              <SoCheckRow
                checked={form.is_default}
                onChange={(v) => setForm({ ...form, is_default: v })}
                title="Set as default sender"
                description="Use this configuration for all outgoing emails"
              />
            </div>
          </SoCard>

          <SoCard>
            <SoSectionHeader
              title="Send test email"
              description="Verify the saved configuration delivers mail"
              icon={Send}
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              <SoInput
                type="email"
                placeholder="recipient@example.com"
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                className="flex-1"
              />
              <SoButton variant="secondary" onClick={sendTest} loading={testing} className="sm:w-auto">
                {!testing && <Send className="h-4 w-4" />}
                {testing ? "Sending..." : "Send test"}
              </SoButton>
            </div>
            {configs.length > 1 && (
              <p className="mt-4 text-xs text-slate-500">
                <span className="font-mono text-slate-300">{configs.length}</span> SMTP configurations stored in the database.
              </p>
            )}
          </SoCard>
        </div>
      </div>
    </SoPageLayout>
  );
}
