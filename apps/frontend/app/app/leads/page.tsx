"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Plus,
  Download,
  MoreHorizontal,
  Mail,
  Phone,
  Building2,
  Globe,
  RefreshCw,
  Upload,
  CheckCircle,
  Clock,
  AlertCircle,
  Zap,
  Eye,
  Pencil,
  Trash2,
  FileDown,
  Sparkles,
  Calendar,
  Send,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Can } from "@/app/components/Can";
import { toast } from "@/app/components/toast";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Card3D, FilterBar, AIStatusRibbon } from "@/app/components/global";
import { leadsAPI } from "@/app/lib/api";
import { useAISettings, classifyLeadScore } from "@/app/hooks/use-ai-settings";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/app/components/ui/dropdown-menu";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
  ConfirmModal,
} from "@/app/components/premium/modal";
import { Pagination } from "@/app/components/premium/pagination";
import {
  useLeads,
  useLeadStats,
  useCreateLead,
  useUpdateLead,
  useDeleteLead,
  useBulkEnrichLeads,
} from "@/app/hooks/use-leads";
import { PageError, PageLoading } from "@/app/components/page-state";

type LeadRow = {
  id: string | number;
  name: string;
  email: string | null;
  phone: string | null;
  company: string;
  title: string;
  website: string;
  enrichment: string;
  score: number;
  source: string;
  lastContact: string;
  enrichedData?: Record<string, any> | null;
};

function mapApiLead(row: Record<string, any>): LeadRow {
  const name = [row.first_name, row.last_name].filter(Boolean).join(" ") || row.name || row.email || "Unknown";
  return {
    id: row.id || row._id,
    name,
    email: row.email ?? null,
    phone: row.phone ?? null,
    company: row.company || row.company_name || "",
    title: row.job_title || row.title || "",
    website: row.website || row.company_domain || "",
    enrichment: row.status === "enriched" || row.enriched_data ? "completed" : row.email_verified ? "completed" : row.status === "new" ? "pending" : (row.status || "pending"),
    score: row.score ?? 0,
    source: row.source || "API",
    lastContact: row.updated_at?.slice?.(0, 10) || row.created_at?.slice?.(0, 10) || "",
    enrichedData: row.enriched_data || null,
  };
}

const statusConfig = {
  completed: { color: "green", icon: CheckCircle, label: "Enriched" },
  in_progress: { color: "blue", icon: Clock, label: "In Progress" },
  pending: { color: "gray", icon: Clock, label: "Pending" },
  failed: { color: "red", icon: AlertCircle, label: "Failed" },
};

export default function LeadsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: aiSettings } = useAISettings();
  const [rescoring, setRescoring] = useState(false);
  const { data: apiData, isLoading, isError, error, refetch } = useLeads();
  useLeadStats();
  const createLead = useCreateLead();
  const updateLead = useUpdateLead();
  const deleteLead = useDeleteLead();
  const bulkEnrich = useBulkEnrichLeads();
  const apiLeads = Array.isArray(apiData) ? apiData : apiData?.leads || apiData?.data || [];
  const leads: LeadRow[] = apiLeads.map(mapApiLead);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLeads, setSelectedLeads] = useState<(string | number)[]>([]);
  const [enrichmentFilter, setEnrichmentFilter] = useState<string>("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [viewingLead, setViewingLead] = useState<LeadRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeadRow | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addForm, setAddForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
    company_name: "",
    job_title: "",
    phone: "",
  });
  const [editForm, setEditForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
    company_name: "",
    job_title: "",
    phone: "",
  });

  if (isLoading && apiLeads.length === 0) {
    return <PageLoading label="Loading leads..." />;
  }

  const handleRescoreAll = async () => {
    setRescoring(true);
    try {
      const res = await leadsAPI.recalculateScores();
      await queryClient.invalidateQueries({ queryKey: ["leads"] });
      toast.success("AI Lead Scoring Complete", `${res.data?.updated ?? 0} lead(s) scored cleanly`);
    } catch {
      toast.error("Failed to recalculate lead scores");
    } finally {
      setRescoring(false);
    }
  };

  const handleEnrichSelected = () => {
    if (selectedLeads.length === 0) return;
    const ids = selectedLeads.map(String);
    bulkEnrich.mutate(ids, {
      onSuccess: (data: { enriched?: number }) => {
        toast.success(`Enriched ${data?.enriched ?? ids.length} lead(s)`);
        setSelectedLeads([]);
      },
      onError: () => toast.error("Failed to enrich leads"),
    });
  };

  const handleExportSelected = () => {
    const rows =
      selectedLeads.length > 0
        ? leads.filter((l) => selectedLeads.includes(l.id))
        : filteredLeads;
    if (rows.length === 0) {
      toast.warning("Nothing to export", "No leads match the current selection.");
      return;
    }
    const header = ["name", "email", "phone", "company", "title", "website", "enrichment", "score", "source"];
    const csvLines = [
      header.join(","),
      ...rows.map((r) =>
        [r.name, r.email || "", r.phone || "", r.company, r.title, r.website, r.enrichment, String(r.score), r.source]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(",")
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `outflo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success("Leads exported", `${rows.length} lead(s) saved to CSV`);
  };

  const handleSendEmail = (email: string) => {
    toast.info("Opening Inbox Composer", email);
    router.push(`/app/inbox?compose=${encodeURIComponent(email)}`);
  };

  const handleCall = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const handleVisitWebsite = (website: string) => {
    const url = website.startsWith("http") ? website : `https://${website}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const confirmDeleteLead = () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    deleteLead.mutate(String(id), {
      onSuccess: () => {
        toast.delete("Lead");
        setSelectedLeads((prev) => prev.filter((item) => item !== id));
      },
      onError: () => toast.error("Failed to delete lead"),
    });
  };

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.email.trim()) {
      toast.required("email");
      return;
    }
    createLead.mutate(
      { ...addForm, source: "manual" },
      {
        onSuccess: () => {
          setShowAddModal(false);
          setAddForm({ email: "", first_name: "", last_name: "", company_name: "", job_title: "", phone: "" });
          toast.success("Lead created");
        },
        onError: () => toast.error("Failed to create lead"),
      }
    );
  };

  const openEditLead = (lead: LeadRow) => {
    const parts = lead.name.split(" ");
    setEditingLead(lead);
    setEditForm({
      email: lead.email || "",
      first_name: parts[0] || "",
      last_name: parts.slice(1).join(" ") || "",
      company_name: lead.company || "",
      job_title: lead.title || "",
      phone: lead.phone || "",
    });
    setShowEditModal(true);
  };

  const handleUpdateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    updateLead.mutate(
      { id: String(editingLead.id), ...editForm },
      {
        onSuccess: () => {
          setShowEditModal(false);
          setEditingLead(null);
          toast.success("Lead updated");
        },
        onError: () => toast.error("Failed to update lead"),
      }
    );
  };

  const downloadSampleCSV = () => {
    const csvContent =
      "name,email,phone,company,title,website\nJohn Doe,john@company.com,+1234567890,Acme Inc,CEO,acme.com\nJane Smith,jane@startup.io,+0987654321,Startup.io,CTO,startup.io";
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_leads.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const filteredLeads = leads.filter((lead: LeadRow) => {
    const matchesSearch =
      lead.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.company.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = enrichmentFilter === "all" || lead.enrichment === enrichmentFilter;
    return matchesSearch && matchesFilter;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedLeads = filteredLeads.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleLeadSelection = (id: string | number) => {
    setSelectedLeads((prev) => (prev.includes(id) ? prev.filter((l) => l !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteLead}
        title="Delete Lead?"
        description={deleteTarget ? `Remove "${deleteTarget.name}" permanently from your CRM?` : ""}
        confirmText="Delete Lead"
        variant="danger"
      />

      {isError && (
        <PageError
          message={(error as any)?.response?.data?.detail || "Could not load leads from API."}
          onRetry={() => refetch()}
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold mb-1">Leads</h1>
          <p className="text-sm text-slate-400">Manage, score, and enrich your prospect intelligence database</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Can permission="leads:create">
            <div className="relative group">
              <Button variant="outline" className="gap-2">
                <Upload className="w-4 h-4" />
                Import
              </Button>
              <div className="absolute left-0 top-full mt-1 z-50 w-48 p-1.5 rounded-xl bg-[#0c0f1b]/95 border border-white/15 shadow-2xl backdrop-blur-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                <button
                  type="button"
                  onClick={() => router.push("/app/scraping/csv-import")}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <Upload className="w-4 h-4" />
                  Import CSV
                </button>
                <button
                  type="button"
                  onClick={downloadSampleCSV}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <FileDown className="w-4 h-4" />
                  Download Sample
                </button>
              </div>
            </div>
          </Can>
          <Can permission="leads:update">
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleRescoreAll}
              disabled={rescoring}
              data-testid="leads-rescore-btn"
            >
              <Sparkles className={cn("w-4 h-4 text-emerald-400", rescoring && "animate-spin")} />
              {rescoring ? "Scoring..." : "AI Score"}
            </Button>
          </Can>
          <Can permission="leads:enrich">
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleEnrichSelected}
              disabled={selectedLeads.length === 0 || bulkEnrich.isPending}
            >
              <RefreshCw className={cn("w-4 h-4", bulkEnrich.isPending && "animate-spin")} />
              Enrich Selected
            </Button>
          </Can>
          <Can permission="leads:create">
            <Button className="gap-2" onClick={() => setShowAddModal(true)}>
              <Plus className="w-4 h-4" />
              Add Lead
            </Button>
          </Can>
        </div>
      </div>

      <AIStatusRibbon compact />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Leads", value: leads.length, cls: "text-white" },
          { label: "Enriched", value: leads.filter((l) => l.enrichment === "completed").length, cls: "text-emerald-400" },
          {
            label: `Hot Leads (≥${aiSettings?.scoring?.hot_threshold ?? 75})`,
            value: leads.filter((l) => l.score >= (aiSettings?.scoring?.hot_threshold ?? 75)).length,
            cls: "text-sky-400",
          },
          { label: "Need Enrichment", value: leads.filter((l) => l.enrichment === "pending").length, cls: "text-amber-400" },
        ].map((card) => (
          <Card3D key={card.label} className="p-5">
            <div className={cn("text-3xl font-display font-bold tabular-nums mb-1", card.cls)}>{card.value}</div>
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400">{card.label}</div>
          </Card3D>
        ))}
      </div>

      <FilterBar
        searchValue={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search leads by name, email, or company..."
        pillLayoutId="lead-enrichment-pill"
        activePill={enrichmentFilter}
        onPillChange={(val) => {
          setEnrichmentFilter(val);
          setPage(1);
        }}
        pills={[
          { value: "all", label: "All", count: leads.length },
          { value: "completed", label: "Enriched", count: leads.filter((l) => l.enrichment === "completed").length },
          { value: "in_progress", label: "In Progress", count: leads.filter((l) => l.enrichment === "in_progress").length },
          { value: "pending", label: "Pending", count: leads.filter((l) => l.enrichment === "pending").length },
          { value: "failed", label: "Failed", count: leads.filter((l) => l.enrichment === "failed").length },
        ]}
      />

      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={filteredLeads.length > 0 && selectedLeads.length === filteredLeads.length}
              onChange={() => {
                if (selectedLeads.length === filteredLeads.length) {
                  setSelectedLeads([]);
                } else {
                  setSelectedLeads(filteredLeads.map((l) => l.id));
                }
              }}
              className="w-4 h-4 rounded border-white/20 bg-white/5 accent-indigo-500"
            />
            <span className="text-sm text-slate-300">Select all ({filteredLeads.length})</span>
          </label>

          {selectedLeads.length > 0 && (
            <div className="flex items-center gap-2">
              <Badge className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30">
                {selectedLeads.length} selected
              </Badge>
              <Can permission="leads:update">
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleRescoreAll}
              disabled={rescoring}
              data-testid="leads-rescore-btn"
            >
              <Sparkles className={cn("w-4 h-4 text-emerald-400", rescoring && "animate-spin")} />
              {rescoring ? "Scoring..." : "AI Score"}
            </Button>
          </Can>
          <Can permission="leads:enrich">
                <Button variant="outline" size="sm" className="gap-1.5" onClick={handleEnrichSelected}>
                  <Zap className="w-3.5 h-3.5" />
                  Enrich
                </Button>
              </Can>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportSelected}>
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02]">
                <th className="w-12 p-4" />
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Name</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Company</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Source</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Enrichment</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Score</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Last Contact</th>
                <th className="text-left p-4 text-xs font-mono uppercase tracking-wider text-slate-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {!isLoading && filteredLeads.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400">
                    <p className="font-display font-semibold text-white mb-1">No leads yet</p>
                    <p className="text-sm mb-4">Import CSV or run a scraping tool to add prospects.</p>
                    <Button variant="outline" onClick={() => router.push("/app/scraping/csv-import")}>
                      Import leads
                    </Button>
                  </td>
                </tr>
              )}
              {paginatedLeads.map((lead, i) => {
                const status = statusConfig[lead.enrichment as keyof typeof statusConfig] || statusConfig.pending;
                const StatusIcon = status.icon;
                return (
                  <motion.tr
                    key={lead.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-white/5 hover:bg-white/[0.035] transition-colors"
                  >
                    <td className="p-4">
                      <input
                        type="checkbox"
                        checked={selectedLeads.includes(lead.id)}
                        onChange={() => toggleLeadSelection(lead.id)}
                        className="w-4 h-4 rounded border-white/20 bg-white/5 accent-sky-500"
                      />
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        data-testid="lead-intel-trigger"
                        onClick={() => setViewingLead(lead)}
                        className="flex items-center gap-3 text-left group/lead focus:outline-none"
                      >
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center font-bold text-xs text-white shadow-md group-hover/lead:scale-105 transition-transform">
                          {lead.name.charAt(0)}
                        </div>
                        <div>
                          <div className="font-semibold text-white group-hover/lead:text-sky-300 transition-colors">{lead.name}</div>
                          <div className="text-xs text-slate-400">{lead.title || lead.email || "—"}</div>
                        </div>
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2 text-sm text-slate-200">
                        <Building2 className="w-4 h-4 text-slate-400" />
                        <span>{lead.company || "—"}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <Badge className="bg-white/5 text-slate-300 border-white/10 text-xs">{lead.source}</Badge>
                    </td>
                    <td className="p-4">
                      <Badge
                        className={cn(
                          "gap-1 text-xs",
                          status.color === "green" && "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                          status.color === "blue" && "bg-sky-500/15 text-sky-300 border-sky-500/30",
                          status.color === "gray" && "bg-slate-500/15 text-slate-300 border-slate-500/30",
                          status.color === "red" && "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        )}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {status.label}
                      </Badge>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      {(() => {
                        const cls = classifyLeadScore(lead.score, aiSettings?.scoring);
                        return (
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 rounded-full bg-white/10 overflow-hidden shrink-0">
                              <div className={cn("h-full rounded-full", cls.barClass)} style={{ width: `${lead.score}%` }} />
                            </div>
                            <span className="text-xs font-mono font-semibold tabular-nums whitespace-nowrap">{lead.score}</span>
                            <Badge className={cn("text-[10px] px-1.5 py-0 font-mono", cls.badgeClass)}>
                              {cls.tier}
                            </Badge>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className="text-xs font-mono text-slate-400 whitespace-nowrap">{lead.lastContact || "—"}</span>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        {lead.email && (
                          <Button variant="ghost" size="icon-sm" aria-label="Email lead" onClick={() => handleSendEmail(lead.email!)}>
                            <Mail className="w-4 h-4" />
                          </Button>
                        )}
                        {lead.phone && (
                          <Button variant="ghost" size="icon-sm" aria-label="Call lead" onClick={() => handleCall(lead.phone!)}>
                            <Phone className="w-4 h-4" />
                          </Button>
                        )}
                        {lead.website && (
                          <Button variant="ghost" size="icon-sm" aria-label="Visit website" onClick={() => handleVisitWebsite(lead.website)}>
                            <Globe className="w-4 h-4" />
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label="More lead actions"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" sideOffset={6}>
                            <DropdownMenuItem onSelect={() => setViewingLead(lead)}>
                              <Eye className="w-4 h-4 text-sky-400" />
                              View
                            </DropdownMenuItem>
                            <Can permission="leads:update">
                              <DropdownMenuItem onSelect={() => openEditLead(lead)}>
                                <Pencil className="w-4 h-4 text-emerald-400" />
                                Edit
                              </DropdownMenuItem>
                            </Can>
                            <Can permission="leads:delete">
                              <DropdownMenuSeparator />
                              <DropdownMenuItem destructive onSelect={() => setDeleteTarget(lead)}>
                                <Trash2 className="w-4 h-4" />
                                Delete
                              </DropdownMenuItem>
                            </Can>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-4 pb-4">
          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredLeads.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      </div>

      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} size="md">
        <form onSubmit={handleCreateLead}>
          <ModalHeader icon={<Plus className="w-5 h-5" />}>
            <ModalTitle description="Add a prospect directly to your CRM.">Add Lead</ModalTitle>
          </ModalHeader>
          <ModalContent className="space-y-3">
            <Input required type="email" placeholder="Email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="First name" value={addForm.first_name} onChange={(e) => setAddForm({ ...addForm, first_name: e.target.value })} />
              <Input placeholder="Last name" value={addForm.last_name} onChange={(e) => setAddForm({ ...addForm, last_name: e.target.value })} />
            </div>
            <Input placeholder="Company" value={addForm.company_name} onChange={(e) => setAddForm({ ...addForm, company_name: e.target.value })} />
            <Input placeholder="Job title" value={addForm.job_title} onChange={(e) => setAddForm({ ...addForm, job_title: e.target.value })} />
            <Input placeholder="Phone" value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} />
          </ModalContent>
          <ModalFooter>
            <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createLead.isPending}>
              Save Lead
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <Modal isOpen={showEditModal && Boolean(editingLead)} onClose={() => setShowEditModal(false)} size="md">
        <form onSubmit={handleUpdateLead}>
          <ModalHeader icon={<Pencil className="w-5 h-5" />}>
            <ModalTitle description="Update prospect contact details.">Edit Lead</ModalTitle>
          </ModalHeader>
          <ModalContent className="space-y-3">
            <Input required type="email" placeholder="Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="First name" value={editForm.first_name} onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })} />
              <Input placeholder="Last name" value={editForm.last_name} onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })} />
            </div>
            <Input placeholder="Company" value={editForm.company_name} onChange={(e) => setEditForm({ ...editForm, company_name: e.target.value })} />
            <Input placeholder="Job title" value={editForm.job_title} onChange={(e) => setEditForm({ ...editForm, job_title: e.target.value })} />
            <Input placeholder="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
          </ModalContent>
            <ModalFooter>
            <Button type="button" variant="outline" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateLead.isPending}>
              Save Changes
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewingLead)} onClose={() => setViewingLead(null)} size="lg">
        {viewingLead && (
          <>
            <ModalHeader icon={<Sparkles className="w-5 h-5" />}>
              <ModalTitle description={`${viewingLead.title || "Decision Maker"} at ${viewingLead.company || "Prospect Org"}`}>
                {viewingLead.name}
              </ModalTitle>
            </ModalHeader>
            <ModalContent className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[11px] text-slate-400">Lead Score</div>
                  <div className="text-xl font-display font-bold text-emerald-400">{viewingLead.score || 60}/100</div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                  <div className="text-[11px] text-slate-400">Status</div>
                  <div className="text-sm font-semibold capitalize text-white mt-1">{viewingLead.enrichment}</div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 col-span-2">
                  <div className="text-[11px] text-slate-400">Direct Contact</div>
                  <div className="text-sm font-mono text-indigo-300 truncate mt-1">{viewingLead.email || viewingLead.phone || "Pending"}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/25 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    AI Outreach Opener Preview
                  </span>
                  <span className="text-[11px] text-slate-400">Powered by SSP</span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  &ldquo;Hi {viewingLead.name.split(" ")[0] || "there"}, saw what {viewingLead.company || "your team"} is scaling
                  {viewingLead.enrichedData?.industry_hint ? ` in ${viewingLead.enrichedData.industry_hint}` : ""}. Teams use Outflo to automate discovery &amp; hyper-personalized follow-ups with 90%+ less manual work. Worth a 10-min look?&rdquo;
                </p>
              </div>
            </ModalContent>
            <ModalFooter className="flex-wrap gap-2 justify-between">
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={bulkEnrich.isPending}
                onClick={() => {
                  bulkEnrich.mutate([String(viewingLead.id)], {
                    onSuccess: () => {
                      toast.success("Lead Enriched", `${viewingLead.name} signals & score updated.`);
                      refetch();
                    },
                  });
                }}
              >
                <Zap className="w-4 h-4 text-amber-400" />
                Enrich Now
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2"
                  onClick={() => {
                    setViewingLead(null);
                    router.push("/app/calendar");
                  }}
                >
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  Book Meeting
                </Button>
                <Button
                  type="button"
                  className="gap-2"
                  onClick={() => {
                    setViewingLead(null);
                    router.push("/app/automation");
                  }}
                >
                  <Send className="w-4 h-4" />
                  Launch Autopilot
                </Button>
              </div>
            </ModalFooter>
          </>
        )}
      </Modal>
    </div>
  );
}
