"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Workflow,
  Sparkles,
  Play,
  Pause,
  Mail,
  Target,
  Search,
  Bot,
  Clock,
  CheckCircle2,
  ArrowRight,
  Zap,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Select } from "@/app/components/ui/select";
import { Card3D, AIStatusRibbon } from "@/app/components/global";
import { Modal, ModalHeader, ModalTitle, ModalContent, ModalFooter } from "@/app/components/premium/modal";
import { automationAPI } from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { cn } from "@/app/lib/utils";

interface AutomationOverview {
  total_runs: number;
  active_runs: number;
  enriched_leads: number;
  active_enrollments: number;
  completed_tasks: number;
  total_minutes_saved: number;
  automation_ratio_pct: number;
}

interface AutomationRun {
  id: string;
  name: string;
  campaign_id?: string;
  sequence_id?: string;
  status: string;
  leads_enrolled: number;
  estimated_minutes_saved: number;
  automation_ratio_pct: number;
  created_at?: string;
}

const PIPELINE_STAGES = [
  { step: "01", title: "Auto-Discover & Ingest", desc: "Scrapers auto-deduplicate and score leads into CRM", icon: Search },
  { step: "02", title: "Live Website Enrichment", desc: "Extracts company signals, contacts, and ICP score", icon: Sparkles },
  { step: "03", title: "AI Copy Personalization", desc: "Generates tailored openers, subjects, and CTAs", icon: Bot },
  { step: "04", title: "Sequence & Auto-Triage", desc: "Drip scheduling, bounce protection & reply pause", icon: Mail },
];

export default function AutomationPage() {
  const [overview, setOverview] = useState<AutomationOverview>({
    total_runs: 0,
    active_runs: 0,
    enriched_leads: 0,
    active_enrollments: 0,
    completed_tasks: 0,
    total_minutes_saved: 0,
    automation_ratio_pct: 0,
  });
  const [overviewLoaded, setOverviewLoaded] = useState(false);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [launchOpen, setLaunchOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  const [form, setForm] = useState({
    name: "",
    goal: "Book 15-minute discovery calls with qualified B2B leads",
    source_type: "existing_leads",
    url: "",
    query: "",
    location: "",
    auto_enrich: true,
    auto_personalize: true,
    auto_launch: true,
  });

  const loadData = async () => {
    try {
      const [ovRes, runsRes] = await Promise.all([
        automationAPI.getOverview(),
        automationAPI.listRuns(20),
      ]);
      if (ovRes.data) {
        setOverview(ovRes.data);
        setOverviewLoaded(true);
      }
      if (Array.isArray(runsRes.data)) setRuns(runsRes.data);
    } catch {
      // keep fallback state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLaunching(true);
    try {
      const res = await automationAPI.launchAutopilot(form);
      toast.success("Autopilot launched", `${res.data?.leads_enrolled ?? 0} lead(s) enrolled in zero-touch pipeline`);
      setLaunchOpen(false);
      setForm((f) => ({ ...f, name: "", url: "", query: "" }));
      await loadData();
    } catch (err: any) {
      toast.error("Failed to launch Autopilot", err?.response?.data?.detail || err?.message);
    } finally {
      setLaunching(false);
    }
  };

  const handleToggleRun = async (runId: string) => {
    try {
      const res = await automationAPI.toggleRun(runId);
      setRuns((prev) => prev.map((r) => (r.id === runId ? res.data : r)));
      toast.success("Autopilot updated", `Pipeline is now ${res.data?.status}`);
      await loadData();
    } catch {
      toast.error("Could not toggle pipeline");
    }
  };

  return (
    <div className="space-y-8 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30">
              <Workflow className="w-6 h-6 text-indigo-300" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-bold">Zero-Touch Autopilot</h1>
              <p className="text-sm text-slate-400">
                End-to-end discovery, enrichment, AI copy, and drip execution.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={loadData} className="gap-2">
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            Refresh
          </Button>
          <Button onClick={() => setLaunchOpen(true)} className="gap-2">
            <Zap className="w-4 h-4" />
            Launch Autopilot
          </Button>
        </div>
      </div>

      <AIStatusRibbon compact />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Manual Effort Saved",
            value:
              overviewLoaded && overview.automation_ratio_pct != null
                ? `${overview.automation_ratio_pct}%`
                : "–",
            sub:
              overviewLoaded && overview.total_minutes_saved != null
                ? `${overview.total_minutes_saved} mins reclaimed`
                : "No automation data yet",
            accent: "text-emerald-400",
          },
          { label: "Active Pipelines", value: overview.active_runs, sub: `${overview.total_runs} total runs`, accent: "text-indigo-300" },
          { label: "Active Enrollments", value: overview.active_enrollments, sub: `${overview.completed_tasks} worker tasks done`, accent: "text-sky-400" },
          { label: "Auto-Enriched Leads", value: overview.enriched_leads, sub: "Ready for AI outreach", accent: "text-amber-300" },
        ].map((kpi) => (
          <Card3D key={kpi.label} className="p-5">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">{kpi.label}</div>
            <div className={cn("text-3xl font-display font-bold tabular-nums", kpi.accent)}>{kpi.value}</div>
            <div className="text-xs text-slate-400 mt-1">{kpi.sub}</div>
          </Card3D>
        ))}
      </div>

      {/* Closed-loop Pipeline Diagram */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {PIPELINE_STAGES.map((stage, i) => (
          <motion.div
            key={stage.step}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <Card3D className="p-5 h-full">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                  STEP {stage.step}
                </span>
                <stage.icon className="w-5 h-5 text-indigo-300" />
              </div>
              <h3 className="font-display font-semibold text-white mb-1">{stage.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{stage.desc}</p>
            </Card3D>
          </motion.div>
        ))}
      </div>

      {/* Recent Runs */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-bold text-white">Autopilot Runs</h2>
          <div className="flex items-center gap-3 text-xs">
            <Link href="/app/sequences" className="text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1">
              Sequences <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link href="/app/campaigns" className="text-indigo-300 hover:text-indigo-200 inline-flex items-center gap-1">
              Campaigns <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {runs.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-white/10 rounded-2xl">
            <Workflow className="w-10 h-10 text-indigo-400/70 mx-auto mb-3" />
            <p className="text-white font-semibold mb-1">No Autopilot runs yet</p>
            <p className="text-sm text-slate-400 mb-4">
              Launch a 1-click Autopilot pipeline to automatically enrich leads, generate AI copy, and enroll sequences.
            </p>
            <Button onClick={() => setLaunchOpen(true)} className="gap-2">
              <Zap className="w-4 h-4" />
              Launch First Pipeline
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {runs.map((run) => (
              <div
                key={run.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-white/10 bg-white/[0.025] hover:border-indigo-400/30 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-white">{run.name}</span>
                    <Badge
                      className={cn(
                        "text-xs capitalize",
                        run.status === "running"
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      )}
                    >
                      {run.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
                    <span>{run.leads_enrolled} leads enrolled</span>
                    <span>~{run.estimated_minutes_saved} mins saved</span>
                    <span className="text-emerald-400">{run.automation_ratio_pct}% automated</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {run.campaign_id && (
                    <Link href={`/app/campaigns/${run.campaign_id}`}>
                      <Button variant="outline" size="sm" className="gap-1.5">
                        <Target className="w-3.5 h-3.5" />
                        Campaign
                      </Button>
                    </Link>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => handleToggleRun(run.id)} className="gap-1.5">
                    {run.status === "running" ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {run.status === "running" ? "Pause" : "Resume"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={launchOpen} onClose={() => setLaunchOpen(false)} size="lg">
        <form onSubmit={handleLaunch}>
          <ModalHeader icon={<Zap className="w-5 h-5" />}>
            <ModalTitle description="Automatically discover, enrich, personalize with AI, and launch outreach.">
              Launch Zero-Touch Autopilot
            </ModalTitle>
          </ModalHeader>

          <ModalContent className="space-y-4">
            <div>
              <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Pipeline Name</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Q1 SaaS Founders Autopilot"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Outreach Goal</label>
              <Input
                value={form.goal}
                onChange={(e) => setForm({ ...form, goal: e.target.value })}
                placeholder="Goal for AI personalization"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Lead Source</label>
              <Select
                value={form.source_type}
                onValueChange={(v) => setForm({ ...form, source_type: v })}
                options={[
                  { value: "existing_leads", label: "Existing CRM Leads (up to 50)" },
                  { value: "website", label: "Crawl Target Website + Auto-Ingest" },
                  { value: "google_maps", label: "Google Maps Query + Auto-Ingest" },
                ]}
              />
            </div>

            {form.source_type === "website" && (
              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Website URL</label>
                <Input
                  required
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  placeholder="https://example-company.com"
                />
              </div>
            )}

            {form.source_type === "google_maps" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Search Keyword</label>
                  <Input
                    required
                    value={form.query}
                    onChange={(e) => setForm({ ...form, query: e.target.value })}
                    placeholder="e.g., B2B SaaS agencies"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">Location</label>
                  <Input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g., Austin, TX"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[
                { key: "auto_enrich", label: "Auto-Enrich Websites", icon: Sparkles },
                { key: "auto_personalize", label: "AI Copy Synthesis", icon: Bot },
                { key: "auto_launch", label: "Auto-Start Sequence", icon: Clock },
              ].map((opt) => {
                const checked = (form as any)[opt.key] as boolean;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, [opt.key]: !checked }))}
                    className={cn(
                      "flex items-center gap-2 p-3 rounded-xl border text-left text-xs font-medium transition-colors",
                      checked
                        ? "bg-indigo-600/20 border-indigo-500/40 text-white"
                        : "bg-white/[0.02] border-white/10 text-slate-400"
                    )}
                  >
                    <CheckCircle2 className={cn("w-4 h-4 shrink-0", checked ? "text-emerald-400" : "text-slate-600")} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </ModalContent>

          <ModalFooter>
            <Button type="button" variant="outline" onClick={() => setLaunchOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={launching} className="gap-2">
              <Zap className="w-4 h-4" />
              {launching ? "Launching..." : "Start Zero-Touch Pipeline"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
