"use client";

import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import api, { aiAPI, leadsAPI } from "@/app/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain,
  Zap,
  Target,
  Mail,
  MessageSquare,
  FileText,
  BarChart3,
  CheckCircle,
  XCircle,
  RefreshCw,
  Save,
  Sparkles,
  TrendingUp,
  Clock3,
  Hash,
  DollarSign,
  Activity,
  Edit3,
  Plus,
  Copy,
  Lightbulb,
  Sliders,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { toast } from "@/app/components/toast";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Card3D } from "@/app/components/global";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
} from "@/app/components/premium/modal";
import {
  DEFAULT_AI_FEATURES,
  DEFAULT_SCORING_RULES,
  AIFeaturesConfig,
  ScoringRulesConfig,
} from "@/app/hooks/use-ai-settings";

type AvailableModel = { name: string; provider?: string };

const defaultPrompts = [
  {
    key: "personalization_analyze",
    name: "Website Personalization",
    category: "Personalization",
    icon: Target,
    color: "indigo",
    description: "Analyze company websites to extract personalization signals and pain points.",
  },
  {
    key: "subject_line",
    name: "Subject Line Generation",
    category: "Campaign",
    icon: Mail,
    color: "cobalt",
    description: "Generate compelling, high-open-rate email subject lines.",
  },
  {
    key: "opener_generation",
    name: "Opener Generation",
    category: "Campaign",
    icon: MessageSquare,
    color: "emerald",
    description: "Craft hyper-personalized opening lines tailored to each prospect.",
  },
  {
    key: "cta_generation",
    name: "CTA Generation",
    category: "Campaign",
    icon: Zap,
    color: "amber",
    description: "Generate low-friction call-to-action options for discovery booking.",
  },
  {
    key: "reply_classification",
    name: "Reply Classification",
    category: "Classification",
    icon: Brain,
    color: "cyan",
    description: "Classify prospect replies into intent categories automatically.",
  },
  {
    key: "outreach_optimization",
    name: "Outreach Optimization",
    category: "Campaign",
    icon: TrendingUp,
    color: "emerald",
    description: "Score readability and optimize outreach sequences for higher reply rates.",
  },
];

const replyCategories = [
  { value: "interested", label: "Interested", color: "emerald" },
  { value: "not_interested", label: "Not Interested", color: "rose" },
  { value: "maybe_later", label: "Maybe Later", color: "amber" },
  { value: "pricing_inquiry", label: "Pricing Inquiry", color: "cobalt" },
  { value: "meeting_request", label: "Meeting Request", color: "indigo" },
  { value: "out_of_office", label: "Out of Office", color: "slate" },
  { value: "wrong_person", label: "Wrong Person", color: "amber" },
  { value: "question", label: "Question", color: "cyan" },
];

const AI_FEATURE_LIST: {
  key: keyof AIFeaturesConfig;
  name: string;
  desc: string;
  icon: any;
}[] = [
  { key: "auto_personalization", name: "Auto Personalization", desc: "Automatically personalize emails when a prospect website is enriched", icon: Target },
  { key: "subject_suggestions", name: "Subject Line Suggestions", desc: "AI-generated subject line options in campaign & inbox composers", icon: Mail },
  { key: "cta_generation", name: "CTA Generation", desc: "Generate effective call-to-action hooks tailored to role & industry", icon: Zap },
  { key: "reply_classification", name: "Reply Classification", desc: "Automatically tag inbound inbox threads by buyer intent", icon: Brain },
  { key: "readability_improvement", name: "Readability Polish", desc: "Shorten and clarify outreach drafts for maximum mobile scannability", icon: Lightbulb },
  { key: "outreach_optimization", name: "Outreach Optimization", desc: "Continuously optimize sequence timing using historical reply scores", icon: TrendingUp },
];

const SCORING_WEIGHT_ITEMS: {
  key: keyof ScoringRulesConfig;
  label: string;
  desc: string;
  max: number;
}[] = [
  { key: "weight_email", label: "Verified Work Email", desc: "Points added when prospect has a verified email", max: 40 },
  { key: "weight_phone", label: "Direct Phone Number", desc: "Points added for phone reachability", max: 30 },
  { key: "weight_website", label: "Company Website / Domain", desc: "Points added for domain enrichment potential", max: 30 },
  { key: "weight_company", label: "Company Name Identified", desc: "Points added for organization metadata", max: 25 },
  { key: "weight_title", label: "Decision-Maker Title", desc: "Points added for seniority / role context", max: 25 },
  { key: "weight_enriched", label: "AI Enrichment Complete", desc: "Bonus points after live website/social crawl", max: 30 },
];

const AI_COLOR_STYLES: Record<
  string,
  { bg: string; text: string; box: string; dot: string; grad: string; glow: "blue" | "emerald" | "indigo" | "amber" | "cyan" | "rose" }
> = {
  indigo: {
    bg: "bg-indigo-500/15 border border-indigo-500/25",
    text: "text-indigo-400",
    box: "border-indigo-500/25 bg-indigo-500/10",
    dot: "bg-indigo-400",
    grad: "bg-gradient-to-r from-indigo-500 to-sky-400",
    glow: "indigo",
  },
  cobalt: {
    bg: "bg-sky-500/15 border border-sky-500/25",
    text: "text-sky-400",
    box: "border-sky-500/25 bg-sky-500/10",
    dot: "bg-sky-400",
    grad: "bg-gradient-to-r from-blue-500 to-sky-400",
    glow: "blue",
  },
  emerald: {
    bg: "bg-emerald-500/15 border border-emerald-500/25",
    text: "text-emerald-400",
    box: "border-emerald-500/25 bg-emerald-500/10",
    dot: "bg-emerald-400",
    grad: "bg-gradient-to-r from-emerald-500 to-teal-400",
    glow: "emerald",
  },
  amber: {
    bg: "bg-amber-500/15 border border-amber-500/25",
    text: "text-amber-400",
    box: "border-amber-500/25 bg-amber-500/10",
    dot: "bg-amber-400",
    grad: "bg-gradient-to-r from-amber-500 to-orange-400",
    glow: "amber",
  },
  cyan: {
    bg: "bg-cyan-500/15 border border-cyan-500/25",
    text: "text-cyan-400",
    box: "border-cyan-500/25 bg-cyan-500/10",
    dot: "bg-cyan-400",
    grad: "bg-gradient-to-r from-cyan-500 to-emerald-400",
    glow: "cyan",
  },
  rose: {
    bg: "bg-rose-500/15 border border-rose-500/25",
    text: "text-rose-400",
    box: "border-rose-500/25 bg-rose-500/10",
    dot: "bg-rose-400",
    grad: "bg-gradient-to-r from-rose-500 to-rose-400",
    glow: "rose",
  },
  slate: {
    bg: "bg-slate-500/15 border border-slate-500/25",
    text: "text-slate-400",
    box: "border-slate-500/25 bg-slate-500/10",
    dot: "bg-slate-400",
    grad: "bg-gradient-to-r from-slate-500 to-slate-400",
    glow: "blue",
  },
};

const PALETTE_KEYS = ["cobalt", "emerald", "indigo", "amber", "cyan", "rose"];

function ModelCard({ model, isSelected, onClick }: { model: any; isSelected: boolean; onClick: () => void }) {
  return (
    <Card3D
      glowColor={isSelected ? "emerald" : "blue"}
      hoverEffect="lift"
      onClick={onClick}
      className={cn(
        "p-4 cursor-pointer transition-all",
        isSelected && "border-emerald-500/45 bg-emerald-500/[0.08]"
      )}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="font-display font-bold text-white">{model.display}</div>
          <div className="text-xs font-mono text-slate-400">{model.size}</div>
        </div>
        {isSelected && <CheckCircle className="w-5 h-5 text-emerald-400" />}
      </div>
      <div className="text-sm text-slate-400">{model.description}</div>
    </Card3D>
  );
}

function StatCard({ label, value, icon: Icon, color = "cobalt", trend }: any) {
  const st = AI_COLOR_STYLES[color] || AI_COLOR_STYLES.cobalt;
  return (
    <Card3D className="p-5 h-full" glowColor={st.glow} hoverEffect="tilt">
      <div className="flex items-start justify-between mb-3">
        <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center", st.bg)}>
          <Icon className={cn("w-5 h-5", st.text)} />
        </div>
        {trend !== undefined && trend !== 0 && (
          <span className={cn("text-xs font-mono font-semibold", trend > 0 ? "text-emerald-400" : "text-rose-400")}>
            {trend > 0 ? "+" : ""}
            {trend}%
          </span>
        )}
      </div>
      <div className="text-2xl font-display font-bold tabular-nums text-white mb-1">{value}</div>
      <div className="text-sm text-slate-400">{label}</div>
    </Card3D>
  );
}

function PromptCard({ prompt, onEdit, onCopy }: { prompt: any; onEdit: () => void; onCopy: () => void }) {
  const Icon = prompt.icon;
  const st = AI_COLOR_STYLES[prompt.color] || AI_COLOR_STYLES.cobalt;
  return (
    <Card3D className="p-5 h-full flex flex-col" glowColor={st.glow} hoverEffect="tilt">
      <div className="flex items-start gap-3 mb-3">
        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", st.bg)}>
          <Icon className={cn("w-5 h-5", st.text)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-display font-semibold text-white mb-1 truncate">{prompt.name}</div>
          <Badge variant="outline" className="text-[11px] font-mono">
            {prompt.category}
          </Badge>
        </div>
      </div>
      <p className="text-sm text-slate-400 mb-4 flex-1 leading-relaxed">{prompt.description}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="gap-1.5 flex-1" onClick={onEdit}>
          <Edit3 className="w-3.5 h-3.5" />
          Edit
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Copy prompt" onClick={onCopy}>
          <Copy className="w-4 h-4" />
        </Button>
      </div>
    </Card3D>
  );
}

function UsageChart({ data }: { data: any }) {
  const entries = Object.entries(data || {});
  if (entries.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-8 text-center">
        Run AI personalization, scoring, or inbox draft generation to view live feature usage.
      </p>
    );
  }
  const maxMetric = Math.max(
    1,
    ...entries.map(([, stats]: [string, any]) => Number(stats?.tokens ?? stats?.count ?? 0))
  );
  return (
    <div className="space-y-3.5">
      {entries.map(([feature, stats]: [string, any], i: number) => {
        const st = AI_COLOR_STYLES[PALETTE_KEYS[i % PALETTE_KEYS.length]] || AI_COLOR_STYLES.cobalt;
        const metric = Number(stats?.tokens ?? stats?.count ?? 0);
        return (
          <div key={feature}>
            <div className="flex justify-between text-sm mb-1.5">
              <span className="capitalize flex items-center gap-2 text-slate-200">
                <span className={cn("w-2 h-2 rounded-full", st.dot)} />
                {feature.replace(/_/g, " ")}
              </span>
              <span className="font-mono text-xs text-slate-400">{stats?.count ?? 0} uses</span>
            </div>
            <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min((metric / maxMetric) * 100, 100)}%` }}
                transition={{ delay: i * 0.08, duration: 0.45 }}
                className={cn("h-full rounded-full", st.grad)}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function AISettingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<string>("models");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>([]);
  const [providerInfo, setProviderInfo] = useState<{ provider: string; model: string }>({
    provider: "",
    model: "",
  });
  const [providerConnected, setProviderConnected] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [playgroundPrompt, setPlaygroundPrompt] = useState<string>(
    "Recipient: Alex | Company: Acme SaaS | Goal: Book a 15-min outbound automation demo"
  );
  const [playgroundRunning, setPlaygroundRunning] = useState<boolean>(false);
  const [playgroundOutput, setPlaygroundOutput] = useState<string>("");
  const [temperature, setTemperature] = useState<number>(0.7);
  const [maxTokens, setMaxTokens] = useState<number>(1024);
  const [features, setFeatures] = useState<AIFeaturesConfig>(DEFAULT_AI_FEATURES);
  const [scoring, setScoring] = useState<ScoringRulesConfig>(DEFAULT_SCORING_RULES);

  const [prompts, setPrompts] = useState(defaultPrompts);
  const [showPromptEditor, setShowPromptEditor] = useState<boolean>(false);
  const [editingPrompt, setEditingPrompt] = useState<{
    key: string;
    name: string;
    category: string;
    content: string;
    dbId?: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isRecalculating, setIsRecalculating] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string>("");

  const [usageStats, setUsageStats] = useState<{
    totalGenerations: number;
    totalTokens: number;
    avgLatency: number;
    successRate: number | null;
  }>({
    totalGenerations: 0,
    totalTokens: 0,
    avgLatency: 0,
    successRate: null,
  });
  const [usageByFeature, setUsageByFeature] = useState<Record<string, { count: number; tokens: number }>>({});

  useEffect(() => {
    fetchAIStats();
    loadAISettings();
    loadModels();
    loadPromptsFromApi();
    loadConnectionStatus();
  }, []);

  const loadConnectionStatus = async () => {
    try {
      const response = await aiAPI.getStatus();
      const data = response.data || {};
      const ok = data.status === "available" || data.healthy === true;
      setProviderConnected(ok);
      setProviderInfo({
        provider: data.provider || "",
        model: data.model || "",
      });
    } catch {
      /* fallback */
    }
  };

  const handleRunPlayground = async (mode: "email" | "classify") => {
    setPlaygroundRunning(true);
    try {
      if (mode === "email") {
        const res = await api.post("/api/v1/ai/generate-email", { prompt: playgroundPrompt });
        setPlaygroundOutput(res.data?.content || "No output returned");
        toast.success("AI test generation passed", `Model: ${selectedModel || providerInfo.model || "active"}`);
      } else {
        const res = await api.post("/api/v1/ai/classify-reply", {
          subject: "Reply classification test",
          email_text: playgroundPrompt,
        });
        const confidence =
          typeof res.data?.confidence === "number"
            ? `, Confidence: ${Math.round(res.data.confidence * 100)}%`
            : "";
        setPlaygroundOutput(
          `Classification: ${res.data?.classification ?? "unknown"} (Action: ${res.data?.suggested_action ?? "–"}${confidence})`
        );
        toast.success("Reply classification test passed");
      }
    } catch {
      toast.error("AI playground request failed");
    } finally {
      setPlaygroundRunning(false);
    }
  };

  const loadModels = async () => {
    try {
      const res = await aiAPI.getModels();
      const data = res.data;
      const models: AvailableModel[] = Array.isArray(data.models) ? data.models : [];
      setAvailableModels(models);
      setProviderInfo({
        provider: data.provider || "",
        model: data.selected_model || "",
      });
      if (data.selected_model) {
        setSelectedModel((current) => current || data.selected_model);
      }
    } catch {
      /* provider may not be configured yet */
    }
  };

  const loadAISettings = async () => {
    try {
      const res = await aiAPI.getSettings();
      const data = res.data || {};
      if (data.model) setSelectedModel(data.model);
      if (typeof data.temperature === "number") setTemperature(data.temperature);
      if (typeof data.max_tokens === "number") setMaxTokens(data.max_tokens);
      if (data.features) setFeatures({ ...DEFAULT_AI_FEATURES, ...data.features });
      if (data.scoring) setScoring({ ...DEFAULT_SCORING_RULES, ...data.scoring });
    } catch {
      /* keep defaults */
    }
  };

  const loadPromptsFromApi = async () => {
    try {
      const res = await aiAPI.listPrompts();
      const rows = Array.isArray(res.data) ? res.data : [];
      if (rows.length === 0) return;
      setPrompts(
        defaultPrompts.map((dp) => {
          const saved = rows.find((r: { name?: string }) => r.name === dp.name || r.name === dp.key);
          return saved ? { ...dp, dbId: saved.id, content: saved.content ?? "" } : dp;
        })
      );
    } catch {
      /* keep defaults */
    }
  };

  const fetchAIStats = async () => {
    try {
      const res = await api.get("/api/v1/ai/usage").catch(() => ({ data: null }));
      if (res.data) {
        setUsageStats({
          totalGenerations: res.data.total_requests ?? res.data.total_generations ?? 0,
          totalTokens: res.data.total_tokens || 0,
          avgLatency: res.data.avg_latency || 0,
          successRate: typeof res.data.success_rate === "number" ? res.data.success_rate : null,
        });
        setUsageByFeature(res.data.by_feature || {});
      }
    } catch {
      /* defaults */
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const response = await aiAPI.getStatus();
      const data = response.data;
      const ok = data.status === "available" || data.healthy === true;
      setProviderConnected(ok);
      setProviderInfo({
        provider: data.provider || "",
        model: data.model || "",
      });
      setTestResult({
        success: ok,
        message: ok
          ? `Connected to ${data.provider}${data.model ? ` (${data.model})` : ""}.`
          : data.message || "AI provider is offline. Configure keys in AI Providers or use built-in local fallbacks.",
      });
      if (ok) await loadModels();
    } catch {
      setProviderConnected(false);
      setTestResult({
        success: false,
        message: "Cannot reach remote AI provider. Built-in offline synthesis remains active.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveSettings = async (recalculateAfter = false) => {
    setIsSaving(true);
    try {
      await aiAPI.updateSettings({
        model: selectedModel,
        temperature,
        max_tokens: maxTokens,
        features,
        scoring,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["ai-settings"] }),
        queryClient.invalidateQueries({ queryKey: ["ai-status"] }),
        queryClient.invalidateQueries({ queryKey: ["ai-models"] }),
        queryClient.invalidateQueries({ queryKey: ["ai", "providers"] }),
      ]);
      setSaveMessage("AI & Scoring settings saved!");
      toast.save();
      if (recalculateAfter) {
        setIsRecalculating(true);
        const recRes = await leadsAPI.recalculateScores();
        await queryClient.invalidateQueries({ queryKey: ["leads"] });
        toast.success("Lead scores updated", `${recRes.data?.updated ?? 0} lead(s) scored with new rules`);
      }
      setTimeout(() => setSaveMessage(""), 3000);
    } catch {
      toast.error("Failed to save AI & Scoring settings");
    } finally {
      setIsSaving(false);
      setIsRecalculating(false);
    }
  };

  const handleEditPrompt = (prompt: any) => {
    setEditingPrompt({
      key: prompt.key || "",
      name: prompt.name || "Custom Prompt",
      category: prompt.category || "Campaign",
      content: prompt.content ?? "",
      dbId: prompt.dbId,
    });
    setShowPromptEditor(true);
  };

  const handleCopyPrompt = (prompt: any) => {
    navigator.clipboard.writeText(prompt.content ?? prompt.description ?? "");
    toast.copy();
  };

  const handleSavePrompt = async () => {
    if (!editingPrompt) return;
    try {
      const payload = {
        name: editingPrompt.name || editingPrompt.key || "Custom Prompt",
        content: editingPrompt.content,
        category: editingPrompt.category || "Campaign",
      };
      if (editingPrompt.dbId) {
        await aiAPI.updatePrompt(editingPrompt.dbId, payload);
      } else {
        await aiAPI.createPrompt(payload);
      }
      await loadPromptsFromApi();
      setShowPromptEditor(false);
      setEditingPrompt(null);
      toast.save();
    } catch {
      toast.error("Failed to save prompt");
    }
  };

  const maxPossibleScore =
    20 +
    scoring.weight_email +
    scoring.weight_phone +
    scoring.weight_website +
    scoring.weight_company +
    scoring.weight_title +
    scoring.weight_enriched;

  const tabs = [
    { id: "models", label: "Models & Settings", icon: Brain },
    { id: "scoring", label: "AI Scoring Engine", icon: Sliders },
    { id: "prompts", label: "Prompts", icon: FileText },
    { id: "features", label: "AI Features", icon: Sparkles },
    { id: "usage", label: "Usage", icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight mb-1">AI Studio & Scoring</h1>
          <p className="text-sm text-slate-400">
            Configure LLM models, autonomous features, prompt templates, and live CRM lead scoring weights
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {saveMessage && <span className="text-xs font-mono text-emerald-400">{saveMessage}</span>}
          <Button onClick={() => handleSaveSettings(false)} disabled={isSaving} className="gap-2">
            {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isSaving ? "Saving..." : "Save Settings"}
          </Button>
        </div>
      </div>

      {/* Top 3D Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Generations"
          value={usageStats.totalGenerations.toLocaleString()}
          icon={Sparkles}
          color="cobalt"
        />
        <StatCard
          label="Tokens Processed"
          value={usageStats.totalTokens > 0 ? `${(usageStats.totalTokens / 1000).toFixed(1)}K` : "0"}
          icon={Hash}
          color="cyan"
        />
        <StatCard
          label="Hot Lead Threshold"
          value={`≥ ${scoring.hot_threshold}`}
          icon={Target}
          color="emerald"
        />
        <StatCard
          label="Max Score Capacity"
          value={`${Math.min(100, maxPossibleScore)} pts`}
          icon={Clock3}
          color="amber"
        />
      </div>

      {/* Frosted Obsidian Tab Container */}
      <div className="glass-obsidian rounded-[20px] overflow-hidden">
        <div className="border-b border-white/[0.06] bg-white/[0.02]">
          <div className="flex items-center gap-1.5 p-2.5 overflow-x-auto">
            {tabs.map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  data-testid={`ai-tab-${t.id}`}
                  className={cn(
                    "relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all",
                    isActive ? "text-white" : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="aiStudioActiveTab"
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-600/25 to-emerald-600/20 border border-sky-500/30"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    />
                  )}
                  <t.icon className={cn("w-4 h-4 relative z-10", isActive && "text-emerald-400")} />
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.12 }}
            >
              {tab === "models" && (
                <div className="space-y-6">
                  <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="text-lg font-display font-bold text-white mb-1">AI Provider Connection</h3>
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              "w-2.5 h-2.5 rounded-full",
                              providerConnected ? "bg-emerald-400 shadow-sm shadow-emerald-400" : "bg-amber-400"
                            )}
                          />
                          <span className="text-sm text-slate-300">
                            {providerConnected
                              ? `Connected to ${providerInfo.provider || "provider"}${providerInfo.model ? ` · ${providerInfo.model}` : ""}`
                              : "Offline / Local Synthesis Mode Active (configure keys under AI Providers anytime)"}
                          </span>
                        </div>
                        {testResult && (
                          <div className={cn("text-xs font-mono mt-2", testResult.success ? "text-emerald-400" : "text-amber-300")}>
                            {testResult.message}
                          </div>
                        )}
                      </div>
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={handleTestConnection} disabled={isTesting}>
                        <RefreshCw className={cn("w-4 h-4", isTesting && "animate-spin")} />
                        {isTesting ? "Testing..." : "Test Connection"}
                      </Button>
                    </div>
                  </Card3D>

                  <Card3D className="p-5 space-y-3" glowColor="emerald" hoverEffect="lift">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-display font-bold text-white">Live AI Flow Test Bench</h3>
                        <p className="text-xs text-slate-400">
                          Verify generation and reply classification live using your active provider (works with Keyless Free AI).
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleRunPlayground("email")}
                          disabled={playgroundRunning}
                          className="gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {playgroundRunning ? "Running..." : "Test Email AI"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleRunPlayground("classify")}
                          disabled={playgroundRunning}
                          className="gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Test Classify Reply
                        </Button>
                      </div>
                    </div>
                    <Input
                      value={playgroundPrompt}
                      onChange={(e) => setPlaygroundPrompt(e.target.value)}
                      placeholder="Enter recipient, company, or campaign context..."
                    />
                    {playgroundOutput && (
                      <pre className="p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs text-slate-200 whitespace-pre-wrap font-mono">
                        {playgroundOutput}
                      </pre>
                    )}
                  </Card3D>

                  <div>
                    <h3 className="text-lg font-display font-bold text-white mb-4">Available Models</h3>
                    {availableModels.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {availableModels.map((model) => (
                          <ModelCard
                            key={model.name}
                            model={{
                              display: model.name,
                              size: model.provider || providerInfo.provider || "provider",
                              description:
                                selectedModel === model.name
                                  ? "Currently active workspace model"
                                  : "Available from configured provider",
                            }}
                            isSelected={selectedModel === model.name}
                            onClick={() => setSelectedModel(model.name)}
                          />
                        ))}
                      </div>
                    ) : (
                      <Card3D className="p-5" glowColor="indigo" hoverEffect="lift">
                        <p className="text-sm text-slate-400">
                          Using default model <span className="font-mono text-sky-300">{selectedModel}</span>. Add external API providers under{" "}
                          <a href="/app/ai-providers" className="text-sky-400 hover:underline font-medium">
                            AI Providers
                          </a>{" "}
                          to unlock additional models.
                        </p>
                      </Card3D>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
                      <label className="block text-sm font-medium text-white mb-3">Temperature</label>
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min="0"
                          max="2"
                          step="0.1"
                          value={temperature}
                          onChange={(e) => setTemperature(parseFloat(e.target.value))}
                          className="flex-1 h-2 rounded-full bg-white/10 appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-400"
                        />
                        <span className="w-12 text-right font-mono text-sm text-sky-300">{temperature}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500 mt-2">
                        <span>Focused (0.0)</span>
                        <span>Creative (2.0)</span>
                      </div>
                    </Card3D>

                    <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                      <label className="block text-sm font-medium text-white mb-3">Max Tokens</label>
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min="100"
                          max="2000"
                          step="100"
                          value={maxTokens}
                          onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
                          className="flex-1 h-2 rounded-full bg-white/10 appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400"
                        />
                        <span className="w-14 text-right font-mono text-sm text-emerald-300">{maxTokens}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-500 mt-2">
                        <span>Concise (100)</span>
                        <span>Detailed (2000)</span>
                      </div>
                    </Card3D>
                  </div>
                </div>
              )}

              {tab === "scoring" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-display font-bold text-white mb-1">Lead Scoring Weights & Qualification Tiers</h3>
                      <p className="text-sm text-slate-400">
                        Tune how Outflo ranks prospects across Leads, Dashboard, Autopilot, and Sequences
                      </p>
                    </div>
                    <Button
                      onClick={() => handleSaveSettings(true)}
                      disabled={isSaving || isRecalculating}
                      className="gap-2"
                      data-testid="recalculate-scores-btn"
                    >
                      <RefreshCw className={cn("w-4 h-4", (isSaving || isRecalculating) && "animate-spin")} />
                      {isRecalculating ? "Scoring Leads..." : "Save & Recalculate Leads"}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-white">Hot Lead Qualification Threshold</span>
                        <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30 font-mono">
                          ≥ {scoring.hot_threshold} pts
                        </Badge>
                      </div>
                      <input
                        type="range"
                        min="55"
                        max="95"
                        step="5"
                        value={scoring.hot_threshold}
                        onChange={(e) => setScoring({ ...scoring, hot_threshold: parseInt(e.target.value, 10) })}
                        className="w-full h-2 rounded-full bg-white/10 appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-400"
                      />
                      <p className="text-xs text-slate-400 mt-2">
                        Leads scoring above this threshold are badged Hot across CRM & Analytics.
                      </p>
                    </Card3D>

                    <Card3D className="p-5" glowColor="amber" hoverEffect="lift">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-white">Warm Lead Threshold</span>
                        <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 font-mono">
                          ≥ {scoring.warm_threshold} pts
                        </Badge>
                      </div>
                      <input
                        type="range"
                        min="25"
                        max={Math.max(30, scoring.hot_threshold - 5)}
                        step="5"
                        value={scoring.warm_threshold}
                        onChange={(e) => setScoring({ ...scoring, warm_threshold: parseInt(e.target.value, 10) })}
                        className="w-full h-2 rounded-full bg-white/10 appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
                      />
                      <p className="text-xs text-slate-400 mt-2">
                        Leads between Warm and Hot thresholds enter adaptive nurture sequences.
                      </p>
                    </Card3D>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {SCORING_WEIGHT_ITEMS.map((item) => (
                      <Card3D key={item.key} className="p-4" glowColor="blue" hoverEffect="lift">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-sm font-medium text-white">{item.label}</span>
                          <span className="text-xs font-mono font-bold text-sky-300">+{scoring[item.key]}</span>
                        </div>
                        <p className="text-xs text-slate-400 mb-3">{item.desc}</p>
                        <input
                          type="range"
                          min="0"
                          max={item.max}
                          step="1"
                          value={scoring[item.key]}
                          onChange={(e) =>
                            setScoring({ ...scoring, [item.key]: parseInt(e.target.value, 10) })
                          }
                          className="w-full h-2 rounded-full bg-white/10 appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400"
                        />
                      </Card3D>
                    ))}
                  </div>
                </div>
              )}

              {tab === "prompts" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-display font-bold text-white mb-1">Prompt Templates</h3>
                      <p className="text-sm text-slate-400">Customize AI system prompts for personalization and reply triage</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        setEditingPrompt({ key: "", name: "", category: "Campaign", content: "" });
                        setShowPromptEditor(true);
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      New Prompt
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {prompts.map((prompt) => (
                      <PromptCard
                        key={prompt.key}
                        prompt={prompt}
                        onEdit={() => handleEditPrompt(prompt)}
                        onCopy={() => handleCopyPrompt(prompt)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tab === "features" && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-display font-bold text-white mb-4">Autonomous AI Features</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {AI_FEATURE_LIST.map((feature) => {
                        const Icon = feature.icon;
                        const enabled = features[feature.key];
                        return (
                          <Card3D key={feature.key} className="p-4" glowColor={enabled ? "emerald" : "blue"} hoverEffect="lift">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center shrink-0">
                                  <Icon className="w-5 h-5 text-sky-400" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-medium text-white mb-0.5">{feature.name}</div>
                                  <div className="text-xs text-slate-400">{feature.desc}</div>
                                </div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                                <input
                                  type="checkbox"
                                  className="sr-only peer"
                                  checked={enabled}
                                  onChange={(e) =>
                                    setFeatures((prev) => ({ ...prev, [feature.key]: e.target.checked }))
                                  }
                                />
                                <div className="w-11 h-6 rounded-full bg-white/10 peer-checked:bg-gradient-to-r peer-checked:from-blue-600 peer-checked:to-emerald-500 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                              </label>
                            </div>
                          </Card3D>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-display font-bold text-white mb-4">Reply Classification Categories</h3>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {replyCategories.map((cat) => {
                        const st = AI_COLOR_STYLES[cat.color] || AI_COLOR_STYLES.slate;
                        return (
                          <div key={cat.value} className={cn("p-3 rounded-xl border text-center", st.box)}>
                            <div className={cn("text-sm font-medium", st.text)}>{cat.label}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tab === "usage" && (
                <div className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-6">
                    <Card3D className="p-5" glowColor="blue" hoverEffect="lift">
                      <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                        <Activity className="w-5 h-5 text-sky-400" />
                        Usage by Feature
                      </h3>
                      <UsageChart data={usageByFeature} />
                    </Card3D>

                    <Card3D className="p-5" glowColor="emerald" hoverEffect="lift">
                      <h3 className="font-display font-bold mb-4 flex items-center gap-2 text-white">
                        <DollarSign className="w-5 h-5 text-emerald-400" />
                        Provider & Model Summary
                      </h3>
                      <div className="space-y-3 text-sm">
                        <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <span className="text-slate-400">Active Provider</span>
                          <span className="font-mono font-semibold text-white">{providerInfo.provider || "Built-in Fallback"}</span>
                        </div>
                        <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <span className="text-slate-400">Selected Model</span>
                          <span className="font-mono font-semibold text-sky-300">{selectedModel}</span>
                        </div>
                        <div className="flex justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <span className="text-slate-400">Success Rate</span>
                          <span className="font-mono font-semibold text-emerald-400">
                            {usageStats.successRate !== null ? `${usageStats.successRate}%` : "–"}
                          </span>
                        </div>
                      </div>
                    </Card3D>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <Modal
        isOpen={showPromptEditor && Boolean(editingPrompt)}
        onClose={() => {
          setShowPromptEditor(false);
          setEditingPrompt(null);
        }}
        size="lg"
      >
        <ModalHeader>
          <ModalTitle>{editingPrompt?.key ? "Edit Prompt Template" : "Create Custom Prompt"}</ModalTitle>
        </ModalHeader>
        <ModalContent className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">Prompt Name</label>
            <Input
              value={editingPrompt?.name || ""}
              onChange={(e) => setEditingPrompt((p) => (p ? { ...p, name: e.target.value } : p))}
              placeholder="e.g., Personalization Opener"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">Prompt Template</label>
            <textarea
              rows={8}
              value={editingPrompt?.content || ""}
              onChange={(e) => setEditingPrompt((p) => (p ? { ...p, content: e.target.value } : p))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-sky-500/60"
              placeholder="Write instructions using {company_name}, {industry}, {pain_points}..."
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
            <span>Variables:</span>
            <Badge variant="outline" className="text-xs font-mono">{"{company_name}"}</Badge>
            <Badge variant="outline" className="text-xs font-mono">{"{industry}"}</Badge>
            <Badge variant="outline" className="text-xs font-mono">{"{pain_points}"}</Badge>
          </div>
        </ModalContent>
        <ModalFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setShowPromptEditor(false);
              setEditingPrompt(null);
            }}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSavePrompt} className="gap-1.5">
            <Save className="w-4 h-4" />
            Save Prompt
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
