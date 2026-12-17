"use client";

import { useContext, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api, { aiAPI } from "@/app/lib/api";
import { AuthContext } from "@/app/hooks/useAuth";
import { SystemOwnerAuthContext } from "@/app/hooks/useSystemOwnerAuth";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Cpu,
  Edit3,
  Eye,
  EyeOff,
  Globe2,
  KeyRound,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Server,
  Sparkles,
  Star,
  Trash2,
  Zap,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { toast } from "@/app/components/toast";
import { Select } from "@/app/components/ui/select";
import { ConfirmModal } from "@/app/components/premium/modal";
import { AIStatusRibbon } from "@/app/components/global";
import { motion } from "framer-motion";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoCheckRow,
  SoEmptyState,
  SoField,
  SoInput,
  SoModal,
  SoSectionHeader,
  SoSpinner,
  soTableHeadClass,
  soTableRowClass,
} from "@/app/system-owner/components/so-ui";

const PROVIDER_TYPES = [
  { value: "free", label: "Outflo Free AI (Keyless)", defaultBaseUrl: "https://text.pollinations.ai" },
  { value: "openai", label: "OpenAI", defaultBaseUrl: "https://api.openai.com/v1" },
  { value: "anthropic", label: "Anthropic", defaultBaseUrl: "https://api.anthropic.com/v1" },
  { value: "custom", label: "Custom (OpenAI-compatible)", defaultBaseUrl: "" },
];

const FREE_MODELS: ProviderModel[] = [
  { name: "outflo-free-v1", provider: "free" },
  { name: "outflo-free-pro", provider: "free" },
  { name: "pollinations-openai-free", provider: "free" },
];

type Scope = "organization" | "platform";

type ProviderModel = { name: string; provider?: string };

type AIProvider = {
  id: string;
  name: string;
  provider_type: string;
  base_url?: string | null;
  api_key_configured: boolean;
  api_key_hint?: string | null;
  is_active: boolean;
  is_default: boolean;
  models: ProviderModel[];
  selected_model?: string | null;
  organization_id?: string | null;
  created_at: string;
  updated_at: string;
};

type OrganizationOption = { id: string; name: string };

type ProviderForm = {
  name: string;
  provider_type: string;
  base_url: string;
  api_key: string;
  models: ProviderModel[];
  selected_model: string;
  is_active: boolean;
  is_default: boolean;
  organization_id: string;
};

const EMPTY_FORM: ProviderForm = {
  name: "",
  provider_type: "openai",
  base_url: PROVIDER_TYPES[0].defaultBaseUrl,
  api_key: "",
  models: [],
  selected_model: "",
  is_active: true,
  is_default: false,
  organization_id: "",
};

function normalizeModels(raw: unknown): ProviderModel[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const models: ProviderModel[] = [];
  for (const item of raw) {
    let name = "";
    let provider: string | undefined;
    if (typeof item === "string") {
      name = item;
    } else if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      name = typeof record.name === "string" ? record.name : "";
      provider = typeof record.provider === "string" ? record.provider : undefined;
    }
    const trimmed = name.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    models.push(provider ? { name: trimmed, provider } : { name: trimmed });
  }
  return models;
}

function providerTypeLabel(type: string): string {
  return PROVIDER_TYPES.find((p) => p.value === type)?.label || type;
}

function providerTypeShortLabel(type: string): string {
  const short: Record<string, string> = {
    free: "Free AI",
    openai: "OpenAI",
    anthropic: "Anthropic",
    custom: "Custom",
  };
  return short[type] || type;
}

function defaultBaseUrl(type: string): string {
  return PROVIDER_TYPES.find((p) => p.value === type)?.defaultBaseUrl || "";
}

function apiErrorMessage(error: unknown, fallback: string): string {
  const err = error as {
    response?: { data?: { detail?: unknown; message?: unknown } };
    message?: string;
  };
  const detail = err.response?.data?.detail ?? err.response?.data?.message;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((entry) => {
      if (entry && typeof entry === "object" && "msg" in entry) {
        return String((entry as { msg?: unknown }).msg ?? "");
      }
      return String(entry);
    });
    const message = parts.filter(Boolean).join(", ");
    if (message) return message;
  }
  return err.message || fallback;
}

export function AIProvidersManager({ scope = "organization" }: { scope?: Scope }) {
  const isPlatform = scope === "platform";
  const queryClient = useQueryClient();
  const authContext = useContext(AuthContext);
  const systemOwnerContext = useContext(SystemOwnerAuthContext);
  const user = authContext?.user ?? systemOwnerContext?.user ?? null;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProviderForm>(EMPTY_FORM);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [testingDraft, setTestingDraft] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AIProvider | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [orgFilter, setOrgFilter] = useState<string>("all");

  const providersQuery = useQuery({
    queryKey: ["ai", "providers", scope],
    queryFn: async (): Promise<AIProvider[]> => {
      const res = await aiAPI.listProviders();
      const raw = Array.isArray(res.data) ? res.data : [];
      return raw
        .map((provider: Record<string, unknown>) => ({
          id: String(provider.id ?? ""),
          name: String(provider.name ?? ""),
          provider_type: String(provider.provider_type ?? ""),
          base_url: (provider.base_url as string | null | undefined) ?? null,
          api_key_configured: Boolean(provider.api_key_configured),
          api_key_hint: (provider.api_key_hint as string | null | undefined) ?? null,
          is_active: Boolean(provider.is_active ?? true),
          is_default: Boolean(provider.is_default),
          models: normalizeModels(provider.models),
          selected_model: (provider.selected_model as string | null | undefined) ?? null,
          organization_id: (provider.organization_id as string | null | undefined) ?? null,
          created_at: String(provider.created_at ?? ""),
          updated_at: String(provider.updated_at ?? ""),
        }))
        .filter((provider) => provider.id)
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    staleTime: 15_000,
  });

  const organizationsQuery = useQuery({
    queryKey: ["organizations", "ai-provider-picker"],
    enabled: isPlatform,
    staleTime: 60_000,
    queryFn: async (): Promise<OrganizationOption[]> => {
      const res = await api.get("/api/v1/organizations", { params: { page: 1, page_size: 100 } });
      const raw =
        res.data?.organizations ?? res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
      if (!Array.isArray(raw)) return [];
      return raw
        .map((org: Record<string, unknown>) => ({
          id: String(org.id ?? org._id ?? ""),
          name: String(org.name ?? org.company_name ?? "Unnamed organization"),
        }))
        .filter((org) => org.id);
    },
  });

  const providers = useMemo(() => providersQuery.data ?? [], [providersQuery.data]);
  const organizations = useMemo(() => organizationsQuery.data ?? [], [organizationsQuery.data]);
  const loading = providersQuery.isLoading;

  const orgName = (organizationId?: string | null) => {
    if (!organizationId) return "Platform-wide";
    if (isPlatform) {
      return organizations.find((org) => org.id === organizationId)?.name || organizationId;
    }
    return authContext?.user?.organization?.name || organizationId;
  };

  const visibleProviders = useMemo(() => {
    if (!isPlatform || orgFilter === "all") return providers;
    if (orgFilter === "global") return providers.filter((provider) => !provider.organization_id);
    return providers.filter((provider) => provider.organization_id === orgFilter);
  }, [isPlatform, orgFilter, providers]);

  const refreshProviders = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["ai", "providers", scope] }),
      queryClient.invalidateQueries({ queryKey: ["ai-settings"] }),
      queryClient.invalidateQueries({ queryKey: ["ai-status"] }),
      queryClient.invalidateQueries({ queryKey: ["ai-models"] }),
    ]);
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setShowKey(false);
    setFormError(null);
  };

  const openCreate = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEdit = (provider: AIProvider) => {
    setEditingId(provider.id);
    setForm({
      name: provider.name,
      provider_type: provider.provider_type,
      base_url: provider.base_url || defaultBaseUrl(provider.provider_type),
      api_key: "",
      models: provider.models,
      selected_model: provider.selected_model || provider.models[0]?.name || "",
      is_active: provider.is_active,
      is_default: provider.is_default,
      organization_id: provider.organization_id || "",
    });
    setShowKey(false);
    setFormError(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    if (saving) return;
    setDialogOpen(false);
    resetForm();
  };

  const updateForm = (patch: Partial<ProviderForm>) => {
    setForm((current) => ({ ...current, ...patch }));
    setFormError(null);
  };

  const handleProviderTypeChange = (providerType: string) => {
    if (providerType === "free") {
      updateForm({
        provider_type: providerType,
        name: form.name.trim() ? form.name : "Outflo Free AI (Keyless)",
        base_url: defaultBaseUrl(providerType),
        api_key: "",
        models: FREE_MODELS,
        selected_model: "outflo-free-v1",
      });
      return;
    }
    updateForm({
      provider_type: providerType,
      base_url: defaultBaseUrl(providerType),
      models: [],
      selected_model: "",
    });
  };

  const hasActiveFreeProvider = useMemo(
    () => providers.some((p) => p.provider_type === "free" && p.is_active),
    [providers]
  );

  const handleEnableFreeProvider = async () => {
    setBusy("enable-free");
    try {
      const existingFree = providers.find((p) => p.provider_type === "free");
      if (existingFree) {
        await aiAPI.updateProvider(existingFree.id, {
          is_active: true,
          is_default: true,
          selected_model: existingFree.selected_model || "outflo-free-v1",
        });
      } else {
        await aiAPI.createProvider({
          name: "Outflo Free AI (Keyless)",
          provider_type: "free",
          base_url: "https://text.pollinations.ai",
          models: FREE_MODELS,
          selected_model: "outflo-free-v1",
          is_active: true,
          is_default: true,
          organization_id: null,
        });
      }
      toast.success("Free Keyless AI activated", "Ready to test all AI workflows without an API key.");
      await refreshProviders();
    } catch (error) {
      toast.error("Could not activate Free AI", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setFormError(null);
    try {
      const res = await aiAPI.fetchModels({
        provider_id: editingId || undefined,
        provider_type: form.provider_type,
        base_url: form.base_url.trim() || undefined,
        api_key: form.api_key.trim() || undefined,
      });
      const data = res.data || {};
      const models = normalizeModels(data.models);
      if (!data.success) {
        toast.error("Could not fetch models", String(data.message || "The provider did not respond."));
        return;
      }
      const selectedModel =
        form.selected_model && models.some((model) => model.name === form.selected_model)
          ? form.selected_model
          : models[0]?.name || "";
      updateForm({ models, selected_model: selectedModel });
      toast.success(
        models.length ? `${models.length} model(s) available` : "Provider reachable",
        String(data.message || "")
      );
    } catch (error) {
      toast.error("Could not fetch models", apiErrorMessage(error, "Unknown error"));
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestDraft = async () => {
    setTestingDraft(true);
    setFormError(null);
    try {
      const res = await aiAPI.testProvider({
        provider_id: editingId || undefined,
        provider_type: form.provider_type,
        base_url: form.base_url.trim() || undefined,
        api_key: form.api_key.trim() || undefined,
        model: form.selected_model || undefined,
      });
      const data = res.data || {};
      if (data.success) {
        toast.success("Connection test passed", String(data.message || ""));
      } else {
        toast.error("Connection test failed", String(data.message || "Unknown error"));
      }
    } catch (error) {
      toast.error("Connection test failed", apiErrorMessage(error, "Unknown error"));
    } finally {
      setTestingDraft(false);
    }
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setFormError("Provider name is required.");
      return;
    }
    if (form.provider_type === "custom" && !form.base_url.trim()) {
      setFormError("Base URL is required for a custom provider.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload: Record<string, unknown> = {
        name,
        provider_type: form.provider_type,
        base_url: form.base_url.trim() || undefined,
        models: form.models,
        selected_model: form.selected_model || form.models[0]?.name || null,
        is_active: form.is_active,
        is_default: form.is_default,
      };
      if (form.api_key.trim()) {
        payload.api_key = form.api_key.trim();
      }
      if (!editingId) {
        payload.organization_id = form.organization_id || null;
      }

      if (editingId) {
        await aiAPI.updateProvider(editingId, payload);
        toast.success("Provider updated", name);
      } else {
        await aiAPI.createProvider(payload);
        toast.success("Provider created", name);
      }

      setDialogOpen(false);
      resetForm();
      await refreshProviders();
    } catch (error) {
      setFormError(apiErrorMessage(error, "Failed to save provider."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (provider: AIProvider) => {
    setBusy(`${provider.id}:active`);
    try {
      await aiAPI.updateProvider(provider.id, { is_active: !provider.is_active });
      toast.success(provider.is_active ? "Provider deactivated" : "Provider activated", provider.name);
      await refreshProviders();
    } catch (error) {
      toast.error("Failed to update provider", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const handleSetDefault = async (provider: AIProvider) => {
    setBusy(`${provider.id}:default`);
    try {
      await aiAPI.updateProvider(provider.id, { is_default: true, is_active: true });
      toast.success("Default provider updated", provider.name);
      await refreshProviders();
    } catch (error) {
      toast.error("Failed to set default provider", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const handleTestSaved = async (provider: AIProvider) => {
    setBusy(`${provider.id}:test`);
    try {
      const res = await aiAPI.testProvider({ provider_id: provider.id });
      const data = res.data || {};
      if (data.success) {
        toast.success("Connection test passed", String(data.message || provider.name));
      } else {
        toast.error("Connection test failed", String(data.message || provider.name));
      }
    } catch (error) {
      toast.error("Connection test failed", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const handleRefreshSavedModels = async (provider: AIProvider) => {
    setBusy(`${provider.id}:models`);
    try {
      const res = await aiAPI.fetchProviderModels(provider.id);
      const data = res.data || {};
      if (!data.success) {
        toast.error("Could not fetch models", String(data.message || provider.name));
        return;
      }
      const models = normalizeModels(data.models);
      toast.success(`${models.length} model(s) available`, String(data.message || provider.name));
      await refreshProviders();
    } catch (error) {
      toast.error("Could not fetch models", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = (provider: AIProvider) => {
    setDeleteTarget(provider);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const provider = deleteTarget;
    setDeleteTarget(null);
    setBusy(`${provider.id}:delete`);
    try {
      await aiAPI.deleteProvider(provider.id);
      toast.success("Provider deleted", provider.name);
      await refreshProviders();
    } catch (error) {
      toast.error("Failed to delete provider", apiErrorMessage(error, "Unknown error"));
    } finally {
      setBusy(null);
    }
  };

  const modelOptions = useMemo(() => {
    const names = form.models.map((model) => model.name);
    if (form.selected_model && !names.includes(form.selected_model)) {
      names.unshift(form.selected_model);
    }
    return names.map((name) => ({ value: name, label: name }));
  }, [form.models, form.selected_model]);

  const organizationOptions = useMemo(
    () => [
      { value: "", label: "Platform-wide (all organizations)" },
      ...organizations.map((org) => ({ value: org.id, label: org.name })),
    ],
    [organizations]
  );

  const filterOptions = useMemo(
    () => [
      { value: "all", label: "All organizations" },
      { value: "global", label: "Platform-wide only" },
      ...organizations.map((org) => ({ value: org.id, label: org.name })),
    ],
    [organizations]
  );

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {!isPlatform && <AIStatusRibbon compact />}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete AI Provider?"
        description={deleteTarget ? `Remove "${deleteTarget.name}" permanently? This cannot be undone.` : ""}
        confirmText="Delete Provider"
        variant="danger"
      />

      {isPlatform ? (
        <SoCard className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-full sm:w-60">
                <Select
                  options={filterOptions}
                  value={orgFilter}
                  onValueChange={setOrgFilter}
                  aria-label="Filter providers by organization"
                />
              </div>
              <span className="text-xs text-slate-500">
                <span className="font-mono text-slate-300">{visibleProviders.length}</span> of{" "}
                <span className="font-mono text-slate-300">{providers.length}</span> providers shown
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!hasActiveFreeProvider && (
                <SoButton
                  variant="secondary"
                  onClick={handleEnableFreeProvider}
                  disabled={busy === "enable-free"}
                >
                  {busy === "enable-free" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                  )}
                  Enable Free Keyless AI
                </SoButton>
              )}
              <SoButton variant="primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Add provider
              </SoButton>
            </div>
          </div>
        </SoCard>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              AI Provider Configuration
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Manage the AI providers available to your organization, including API keys, models, and connection
              status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!hasActiveFreeProvider && (
              <SoButton
                variant="secondary"
                onClick={handleEnableFreeProvider}
                disabled={busy === "enable-free"}
              >
                {busy === "enable-free" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-emerald-300" />
                )}
                Enable Free Keyless AI
              </SoButton>
            )}
            <SoButton variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add provider
            </SoButton>
          </div>
        </div>
      )}

      {loading ? (
        <SoCard>
          <SoSpinner label="Loading AI providers" />
        </SoCard>
      ) : visibleProviders.length === 0 ? (
        <SoEmptyState
          icon={Cpu}
          title={providers.length === 0 ? "No AI providers configured" : "No matching providers"}
          description={
            providers.length === 0
              ? "Add your first AI provider — or enable the built-in keyless Outflo Free AI — to start generating with AI."
              : "No providers match the selected organization filter. Try All organizations."
          }
          action={
            <SoButton variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add provider
            </SoButton>
          }
        />
      ) : (
        <SoCard padded={false} className="overflow-hidden">
          <div className="border-b border-white/[0.07] px-5 py-4">
            <SoSectionHeader
              className="mb-0"
              title="Configured providers"
              description="Organization providers take priority over platform-wide fallbacks."
              icon={Cpu}
              actions={
                <SoBadge tone="slate">
                  {visibleProviders.length} of {providers.length} shown
                </SoBadge>
              }
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className={soTableHeadClass}>
                <tr>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">API key</th>
                  <th className="px-4 py-3 font-semibold">Models</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {isPlatform && <th className="px-4 py-3 font-semibold">Organization</th>}
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleProviders.map((provider) => {
                  const selectedModel = provider.selected_model;
                  const otherModels = provider.models.filter((model) => model.name !== selectedModel);
                  const typeTone =
                    provider.provider_type === "free"
                      ? "emerald"
                      : provider.provider_type === "openai"
                      ? "sky"
                      : provider.provider_type === "anthropic"
                      ? "amber"
                      : "slate";
                  return (
                    <tr key={provider.id} className={cn(soTableRowClass, "last:border-0")}>
                      <td className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-slate-300">
                            <Server className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-medium text-white">
                              <span className="max-w-[170px] truncate" title={provider.name}>
                                {provider.name}
                              </span>
                              {provider.is_default && provider.is_active && (
                                <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                              )}
                            </div>
                            <div className="max-w-[180px] truncate font-mono text-[11px] text-slate-500">
                              {provider.base_url || "Default endpoint"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <SoBadge tone={typeTone}>
                          <span title={providerTypeLabel(provider.provider_type)}>
                            {providerTypeShortLabel(provider.provider_type)}
                          </span>
                        </SoBadge>
                      </td>
                      <td className="px-4 py-3">
                        {provider.provider_type === "free" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" />
                            Keyless (Built-in Free)
                          </span>
                        ) : provider.api_key_configured ? (
                          <span className="flex items-center gap-1.5 text-xs text-emerald-300">
                            <KeyRound className="h-3.5 w-3.5 shrink-0" />
                            <span className="font-mono text-slate-400">
                              {provider.api_key_hint || "Configured"}
                            </span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-xs text-slate-500">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Not set
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {provider.models.length > 0 ? (
                          <div className="flex max-w-[150px] flex-wrap gap-1.5">
                            {selectedModel && <SoBadge tone="sky">{selectedModel}</SoBadge>}
                            {otherModels.slice(0, 1).map((model) => (
                              <SoBadge key={model.name} tone="slate">
                                {model.name}
                              </SoBadge>
                            ))}
                            {otherModels.length > 1 && (
                              <span className="self-center font-mono text-[11px] text-slate-500">
                                +{otherModels.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-500">No models</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SoBadge tone={provider.is_active ? "emerald" : "rose"} dot>
                          {provider.is_active ? "Active" : "Inactive"}
                        </SoBadge>
                      </td>
                      {isPlatform && (
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1.5 text-xs text-slate-300">
                            {provider.organization_id ? (
                              <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                            ) : (
                              <Globe2 className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                            )}
                            <span className="max-w-[110px] truncate" title={orgName(provider.organization_id)}>
                              {orgName(provider.organization_id)}
                            </span>
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <SoButton
                            variant="secondary"
                            size="icon"
                            className="h-8 w-8"
                            title="Test connection"
                            onClick={() => handleTestSaved(provider)}
                            disabled={busy === `${provider.id}:test`}
                          >
                            {busy === `${provider.id}:test` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Zap className="h-3.5 w-3.5" />
                            )}
                          </SoButton>
                          <SoButton
                            variant="secondary"
                            size="icon"
                            className="h-8 w-8"
                            title="Fetch models"
                            onClick={() => handleRefreshSavedModels(provider)}
                            disabled={busy === `${provider.id}:models`}
                          >
                            {busy === `${provider.id}:models` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" />
                            )}
                          </SoButton>
                          {!provider.is_default && provider.is_active && (
                            <SoButton
                              variant="secondary"
                              size="icon"
                              className="h-8 w-8"
                              title="Set as default"
                              onClick={() => handleSetDefault(provider)}
                              disabled={busy === `${provider.id}:default`}
                            >
                              {busy === `${provider.id}:default` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Star className="h-3.5 w-3.5" />
                              )}
                            </SoButton>
                          )}
                          <SoButton
                            variant="secondary"
                            size="icon"
                            className="h-8 w-8"
                            title="Edit provider"
                            onClick={() => openEdit(provider)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </SoButton>
                          <SoButton
                            variant={provider.is_active ? "danger" : "secondary"}
                            size="icon"
                            className="h-8 w-8"
                            title={provider.is_active ? "Deactivate provider" : "Activate provider"}
                            onClick={() => handleToggleActive(provider)}
                            disabled={busy === `${provider.id}:active`}
                          >
                            {busy === `${provider.id}:active` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Power className="h-3.5 w-3.5" />
                            )}
                          </SoButton>
                          <SoButton
                            variant="dangerGhost"
                            size="icon"
                            className="h-8 w-8"
                            title="Delete provider"
                            onClick={() => handleDelete(provider)}
                            disabled={busy === `${provider.id}:delete`}
                          >
                            {busy === `${provider.id}:delete` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </SoButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SoCard>
      )}

      <SoModal
        open={dialogOpen}
        onClose={closeDialog}
        title={editingId ? "Edit AI provider" : "Add AI provider"}
        description="Custom providers use the OpenAI-compatible /models and /chat/completions endpoints."
        size="xl"
        footer={
          <>
            <SoButton
              type="button"
              variant="secondary"
              onClick={handleTestDraft}
              disabled={testingDraft}
              className="mr-auto"
            >
              {testingDraft ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4" />
              )}
              Test connection
            </SoButton>
            <SoButton type="button" variant="secondary" onClick={closeDialog} disabled={saving}>
              Cancel
            </SoButton>
            <SoButton type="submit" form="ai-provider-form" variant="primary" loading={saving}>
              {!saving && <CheckCircle2 className="h-4 w-4" />}
              {editingId ? "Save changes" : "Create provider"}
            </SoButton>
          </>
        }
      >
        <form id="ai-provider-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SoField label="Provider name" required>
              <SoInput
                id="ai-provider-name"
                value={form.name}
                onChange={(event) => updateForm({ name: event.target.value })}
                placeholder="e.g. My OpenAI"
                autoFocus
                required
              />
            </SoField>
            <SoField label="Provider type">
              <Select
                id="ai-provider-type"
                options={PROVIDER_TYPES.map((type) => ({ value: type.value, label: type.label }))}
                value={form.provider_type}
                onChange={(event) => handleProviderTypeChange(event.target.value)}
              />
            </SoField>
          </div>

          <SoField
            label="Base URL"
            hint="Leave blank to use the default endpoint for this provider type."
          >
            <SoInput
              id="ai-provider-base-url"
              value={form.base_url}
              onChange={(event) => updateForm({ base_url: event.target.value })}
              placeholder={defaultBaseUrl(form.provider_type) || "https://api.example.com/v1"}
            />
          </SoField>

          {form.provider_type === "free" ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" />
              <span>
                <strong>Zero API key required:</strong> Outflo Free AI runs locally offline (
                <code className="font-mono text-emerald-300">outflo-free-v1</code> /{" "}
                <code className="font-mono text-emerald-300">outflo-free-pro</code>) and supports optional keyless
                cloud inference via{" "}
                <code className="font-mono text-emerald-300">pollinations-openai-free</code>.
              </span>
            </div>
          ) : (
            <div>
              <SoField
                label="API key"
                hint={
                  editingId
                    ? "The stored key is never sent to the browser. Leave the field blank to keep it."
                    : "Stored securely and never returned in full after saving."
                }
              >
                <div className="relative">
                  <SoInput
                    id="ai-provider-api-key"
                    type={showKey ? "text" : "password"}
                    value={form.api_key}
                    onChange={(event) => updateForm({ api_key: event.target.value })}
                    placeholder={editingId ? "Leave blank to keep the saved key" : "sk-..."}
                    className="pr-11"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((current) => !current)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-white"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </SoField>
            </div>
          )}

          {isPlatform && !editingId && (
            <SoField
              label="Organization"
              hint="Platform-wide providers are available to every organization as a fallback."
            >
              <Select
                id="ai-provider-organization"
                options={organizationOptions}
                value={form.organization_id}
                onChange={(event) => updateForm({ organization_id: event.target.value })}
              />
            </SoField>
          )}

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-white">Models</p>
                <p className="text-xs text-slate-500">
                  Fetch the model list from the provider, then pick the default model.
                </p>
              </div>
              <SoButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleFetchModels}
                loading={fetchingModels}
                disabled={fetchingModels}
              >
                {!fetchingModels && <RefreshCw className="h-3.5 w-3.5" />}
                Fetch models
              </SoButton>
            </div>
            <div className="mt-3">
              <SoField
                label="Default model"
                hint={
                  form.models.length > 0
                    ? `${form.models.length} model(s) found. The selected model is used for AI generation.`
                    : "No models fetched yet."
                }
              >
                <Select
                  options={
                    modelOptions.length
                      ? modelOptions
                      : [{ value: "", label: "No models fetched yet" }]
                  }
                  value={form.selected_model}
                  onChange={(event) => updateForm({ selected_model: event.target.value })}
                  disabled={modelOptions.length === 0}
                  aria-label="Default model"
                />
              </SoField>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SoCheckRow
              checked={form.is_active}
              onChange={(checked) =>
                updateForm({
                  is_active: checked,
                  is_default: checked ? form.is_default : false,
                })
              }
              title="Active"
              description="Provider can be used for AI requests"
            />
            <SoCheckRow
              checked={form.is_default}
              onChange={(checked) =>
                updateForm({
                  is_default: checked,
                  is_active: checked ? true : form.is_active,
                })
              }
              title="Set as default"
              description="Use when no model is explicitly selected"
            />
          </div>

          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </form>
      </SoModal>
    </motion.div>
  );
}
