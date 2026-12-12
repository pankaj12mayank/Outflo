"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Plus,
  Play,
  Pause,
  Trash2,
  MoreHorizontal,
  Users,
  Mail,
  Calendar,
  Target,
  BarChart3,
  Send,
  Eye,
  Copy,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Can } from "@/app/components/Can";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { toast } from "@/app/components/toast";
import { campaignsAPI } from "@/app/lib/api";
import { Card3D, FilterBar } from "@/app/components/global";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
  ConfirmModal,
} from "@/app/components/premium/modal";
import { Pagination } from "@/app/components/premium/pagination";

interface Campaign {
  id: string;
  name: string;
  description?: string;
  status: "active" | "paused" | "draft" | "completed" | "running";
  total_recipients: number;
  emails_sent: number;
  settings?: Record<string, any>;
  created_at?: string;
  created_by?: string;
}

const statusColors: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  running: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  paused: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  completed: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  draft: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

const statusFilters = ["All", "active", "paused", "completed", "draft"];

export default function CampaignsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [campaignList, setCampaignList] = useState<Campaign[]>([]);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const router = useRouter();

  const fetchCampaigns = async () => {
    try {
      setError(null);
      const res = await campaignsAPI.list();
      setCampaignList(Array.isArray(res.data) ? res.data : res.data?.campaigns || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const filteredCampaigns = campaignList.filter((campaign) => {
    const matchesSearch =
      campaign.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (campaign.description || "").toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "All" || campaign.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedCampaigns = filteredCampaigns.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleCampaignStatus = async (campaign: Campaign) => {
    setToggling(campaign.id);
    try {
      if (campaign.status === "draft" || campaign.status === "paused") {
        await campaignsAPI.launch(campaign.id);
        toast.success("Campaign launched", campaign.name);
      } else if (campaign.status === "active" || campaign.status === "running") {
        await campaignsAPI.pause(campaign.id);
        toast.info("Campaign paused", campaign.name);
      }
      await fetchCampaigns();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update campaign status");
    } finally {
      setToggling(null);
    }
  };

  const confirmDeleteCampaign = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    try {
      await campaignsAPI.delete(id);
      setCampaignList((prev) => prev.filter((c) => c.id !== id));
      toast.success("Campaign deleted");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete campaign");
    }
  };

  const handleViewCampaign = (id: string) => {
    router.push(`/app/campaigns/${id}`);
    setActiveMenu(null);
  };

  const handleDuplicateCampaign = async (campaign: Campaign) => {
    try {
      const res = await campaignsAPI.create({
        name: `${campaign.name} (Copy)`,
        description: campaign.description,
      });
      if (res.data?.id) {
        setCampaignList((prev) => [
          ...prev,
          { ...campaign, id: res.data.id, name: `${campaign.name} (Copy)`, status: "draft", emails_sent: 0 },
        ]);
      }
      setActiveMenu(null);
      toast.success("Campaign duplicated");
    } catch (err: any) {
      toast.error(err?.message || "Failed to duplicate campaign");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const data = Object.fromEntries(new FormData(form));
    setCreating(true);
    try {
      const res = await campaignsAPI.create(data);
      if (res.data?.id) {
        setShowModal(false);
        await fetchCampaigns();
        toast.success("Campaign created");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to create campaign");
    } finally {
      setCreating(false);
    }
  };

  const totalEmailsSent = campaignList.reduce((sum, c) => sum + (c.emails_sent || 0), 0);
  const activeCount = campaignList.filter((c) => c.status === "active" || c.status === "running").length;
  const totalLeads = campaignList.reduce((sum, c) => sum + (c.total_recipients || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <AlertCircle className="w-12 h-12 text-rose-400" />
        <p className="text-rose-400">{error}</p>
        <Button onClick={fetchCampaigns}>Retry</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteCampaign}
        title="Delete Campaign?"
        description={deleteTarget ? `Permanently delete "${deleteTarget.name}"? This cannot be undone.` : ""}
        confirmText="Delete Campaign"
        variant="danger"
      />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold mb-1">Campaigns</h1>
          <p className="text-sm text-slate-400">Create, orchestrate, and monitor multi-step outreach campaigns</p>
        </div>
        <Can permission="campaigns:create">
          <Button className="gap-2" onClick={() => setShowModal(true)}>
            <Plus className="w-4 h-4" />
            New Campaign
          </Button>
        </Can>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Active Campaigns", value: activeCount, icon: Target, color: "text-violet-300", box: "bg-violet-500/15 border-violet-500/30" },
          { label: "Total Leads", value: totalLeads.toLocaleString(), icon: Users, color: "text-sky-300", box: "bg-sky-500/15 border-sky-500/30" },
          { label: "Emails Sent", value: totalEmailsSent.toLocaleString(), icon: Send, color: "text-emerald-300", box: "bg-emerald-500/15 border-emerald-500/30" },
          { label: "Total Campaigns", value: campaignList.length, icon: BarChart3, color: "text-amber-300", box: "bg-amber-500/15 border-amber-500/30" },
        ].map((stat) => (
          <Card3D key={stat.label} className="p-5">
            <div className="flex items-center gap-3.5 mb-2.5">
              <div className={cn("w-11 h-11 rounded-xl border flex items-center justify-center", stat.box)}>
                <stat.icon className={cn("w-5 h-5", stat.color)} />
              </div>
              <div className="text-3xl font-display font-bold tabular-nums">{stat.value}</div>
            </div>
            <div className="text-slate-400 text-xs font-mono uppercase tracking-wider">{stat.label}</div>
          </Card3D>
        ))}
      </div>

      <FilterBar
        searchValue={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search campaigns..."
        pillLayoutId="campaign-status-pill"
        activePill={statusFilter}
        onPillChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        pills={statusFilters.map((s) => ({
          value: s,
          label: s === "All" ? "All" : s,
          count: s === "All" ? campaignList.length : campaignList.filter((c) => c.status === s).length,
        }))}
      />

      {filteredCampaigns.length === 0 ? (
        <div className="glass-card text-center py-16 px-6">
          <Target className="w-14 h-14 text-slate-600 mx-auto mb-4" />
          <h3 className="text-xl font-display font-bold mb-2">No campaigns found</h3>
          <p className="text-slate-400 text-sm mb-6">Try adjusting your search or launch a new campaign</p>
          <Can permission="campaigns:create">
            <Button className="gap-2" onClick={() => setShowModal(true)}>
              <Plus className="w-4 h-4" />
              Create Campaign
            </Button>
          </Can>
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedCampaigns.map((campaign, i) => (
            <motion.div
              key={campaign.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="glass-card glass-card-hover p-5 sm:p-6"
            >
              <div className="flex flex-col sm:flex-row items-start gap-5">
                <div
                  className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 border",
                    campaign.status === "active" || campaign.status === "running"
                      ? "bg-emerald-500/15 border-emerald-500/30"
                      : campaign.status === "paused"
                      ? "bg-amber-500/15 border-amber-500/30"
                      : "bg-white/5 border-white/10"
                  )}
                >
                  {campaign.status === "active" || campaign.status === "running" ? (
                    <Play className="w-5 h-5 text-emerald-400" />
                  ) : campaign.status === "paused" ? (
                    <Pause className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Target className="w-5 h-5 text-slate-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0 w-full">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1.5">
                        <h3
                          className="text-lg sm:text-xl font-display font-bold cursor-pointer hover:text-violet-300 transition-colors"
                          onClick={() => handleViewCampaign(campaign.id)}
                        >
                          {campaign.name}
                        </h3>
                        <Badge className={cn("capitalize", statusColors[campaign.status] || statusColors.draft)}>
                          {campaign.status}
                        </Badge>
                      </div>
                      {campaign.description && <p className="text-sm text-slate-400">{campaign.description}</p>}
                    </div>

                    <div className="flex items-center gap-2 relative self-end sm:self-auto">
                      {(campaign.status === "draft" || campaign.status === "paused") && (
                        <Can permission="campaigns:start">
                          <Button
                            size="sm"
                            className="gap-1.5"
                            onClick={() => toggleCampaignStatus(campaign)}
                            disabled={toggling === campaign.id}
                          >
                            {toggling === campaign.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                            {campaign.status === "paused" ? "Resume" : "Launch"}
                          </Button>
                        </Can>
                      )}
                      {(campaign.status === "active" || campaign.status === "running") && (
                        <Can permission="campaigns:pause">
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            onClick={() => toggleCampaignStatus(campaign)}
                            disabled={toggling === campaign.id}
                          >
                            {toggling === campaign.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Pause className="w-3.5 h-3.5" />}
                            Pause
                          </Button>
                        </Can>
                      )}
                      <Can permission="campaigns:delete">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${campaign.name}`}
                          className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                          onClick={() => setDeleteTarget(campaign)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </Can>
                      <div className="relative">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Campaign actions"
                          onClick={() => setActiveMenu(activeMenu === campaign.id ? null : campaign.id)}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </Button>
                        {activeMenu === campaign.id && (
                          <div className="absolute right-0 top-full mt-1 z-50 w-40 p-1.5 rounded-xl bg-[#0c0f1b]/95 border border-white/15 shadow-2xl backdrop-blur-xl">
                            <button
                              type="button"
                              onClick={() => handleViewCampaign(campaign.id)}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                            >
                              <Eye className="w-4 h-4" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateCampaign(campaign)}
                              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-white/10 hover:text-white"
                            >
                              <Copy className="w-4 h-4" />
                              Duplicate
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/5">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 mb-1">
                        <Users className="w-3.5 h-3.5" />
                        Leads
                      </div>
                      <div className="text-base font-mono font-semibold tabular-nums">
                        {(campaign.total_recipients || 0).toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 mb-1">
                        <Mail className="w-3.5 h-3.5" />
                        Sent
                      </div>
                      <div className="text-base font-mono font-semibold tabular-nums">
                        {(campaign.emails_sent || 0).toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 mb-1">
                        <Calendar className="w-3.5 h-3.5" />
                        Created
                      </div>
                      <div className="text-sm font-mono font-semibold">
                        {campaign.created_at ? new Date(campaign.created_at).toLocaleDateString() : "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filteredCampaigns.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} size="md">
        <form onSubmit={handleCreate}>
          <ModalHeader icon={<Target className="w-5 h-5" />}>
            <ModalTitle description="Launch a new outreach campaign in your workspace.">Create New Campaign</ModalTitle>
          </ModalHeader>
          <ModalContent className="space-y-4">
            <div>
              <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5" htmlFor="name">
                Campaign Name
              </label>
              <Input id="name" name="name" required placeholder="e.g., Summer Product Launch" />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5" htmlFor="description">
                Description
              </label>
              <Input id="description" name="description" placeholder="Brief description" />
            </div>
          </ModalContent>
          <ModalFooter>
            <Button variant="outline" onClick={() => setShowModal(false)} type="button">
              Cancel
            </Button>
            <Button className="gap-2" type="submit" disabled={creating}>
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Campaign
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
