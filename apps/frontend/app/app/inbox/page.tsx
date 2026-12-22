"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Star,
  Mail,
  Send,
  Trash2,
  Archive,
  Reply,
  Forward,
  Check,
  CheckCheck,
  Clock,
  Tag,
  Sparkles,
  Calendar,
  Plus,
  ArchiveRestore,
  Inbox as InboxIcon,
  Loader2,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
  ConfirmModal,
} from "@/app/components/premium/modal";
import { PageError, PageLoading } from "@/app/components/page-state";
import { toast } from "@/app/components/toast";
import { AIStatusRibbon } from "@/app/components/global";
import { useAISettings } from "@/app/hooks/use-ai-settings";
import api from "@/app/lib/api";
import {
  useInbox,
  useSendInboxEmail,
  useUpdateInboxEmail,
  useDeleteInboxEmail,
} from "@/app/hooks/use-inbox";

interface Email {
  id: string;
  lead_id?: string | null;
  from: {
    name: string;
    email: string;
    avatar?: string;
  };
  to?: string;
  subject: string;
  preview: string;
  body: string;
  date: string;
  time: string;
  read: boolean;
  starred: boolean;
  folder: "inbox" | "sent" | "starred" | "unread" | "archive";
  classification: "lead" | "opportunity" | "customer" | "spam" | null;
  labels: string[];
}

type ComposerMode = "compose" | "reply" | "forward";

const classificationColors: Record<string, string> = {
  lead: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  opportunity: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  customer: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  spam: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};

function mapInboxEmail(row: Record<string, unknown>): Email {
  const rawFrom = (row.from as Partial<Email["from"]>) || {};
  const from: Email["from"] = {
    name: rawFrom.name || rawFrom.email || "Unknown",
    email: rawFrom.email || "",
    avatar: rawFrom.avatar,
  };
  return {
    id: String(row.id),
    lead_id: row.lead_id ? String(row.lead_id) : null,
    from,
    to: row.to ? String(row.to) : undefined,
    subject: String(row.subject || "(No subject)"),
    preview: String(row.preview || ""),
    body: String(row.body || row.preview || ""),
    date: String(row.date || ""),
    time: String(row.time || ""),
    read: Boolean(row.read),
    starred: Boolean(row.starred),
    folder: (row.folder as Email["folder"]) || "inbox",
    classification: (row.classification as Email["classification"]) || null,
    labels: (row.labels as string[]) || [],
  };
}

export default function InboxPage() {
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = useInbox();
  const sendInboxEmail = useSendInboxEmail();
  const updateInboxEmail = useUpdateInboxEmail();
  const deleteInboxEmail = useDeleteInboxEmail();
  const { data: aiSettings } = useAISettings();
  const [aiDrafting, setAiDrafting] = useState(false);

  const [selectedTab, setSelectedTab] = useState("all");
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [emailList, setEmailList] = useState<Email[]>([]);

  // Composer modal state (Compose / Reply / Forward)
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<ComposerMode>("compose");
  const [composerTo, setComposerTo] = useState("");
  const [composerSubject, setComposerSubject] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [composerLeadId, setComposerLeadId] = useState<string | null>(null);
  const [composerInReplyTo, setComposerInReplyTo] = useState<string | null>(null);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Email | null>(null);

  useEffect(() => {
    const rows = Array.isArray(data) ? data : [];
    const mapped = rows.map((row) => mapInboxEmail(row as Record<string, unknown>));
    setEmailList(mapped);
    setSelectedEmail((prev) => {
      if (prev) {
        const updated = mapped.find((m) => m.id === prev.id);
        if (updated) return updated;
      }
      return mapped.find((m) => m.folder !== "archive") ?? mapped[0] ?? null;
    });
  }, [data]);

  // Support deep link from Leads -> /app/inbox?compose=email@domain.com
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const composeTarget = params.get("compose");
    if (composeTarget) {
      setComposerMode("compose");
      setComposerTo(composeTarget);
      setComposerSubject("");
      setComposerBody("");
      setComposerLeadId(null);
      setComposerInReplyTo(null);
      setComposerOpen(true);
    }
  }, []);

  const tabCounts = useMemo(
    () => ({
      all: emailList.filter((e) => e.folder !== "archive").length,
      unread: emailList.filter((e) => !e.read && e.folder !== "archive").length,
      starred: emailList.filter((e) => e.starred && e.folder !== "archive").length,
      sent: emailList.filter((e) => e.folder === "sent").length,
      archive: emailList.filter((e) => e.folder === "archive").length,
    }),
    [emailList]
  );

  const tabs = [
    { id: "all", label: "All Mail", icon: InboxIcon, count: tabCounts.all },
    { id: "unread", label: "Unread", icon: Clock, count: tabCounts.unread },
    { id: "starred", label: "Starred", icon: Star, count: tabCounts.starred },
    { id: "sent", label: "Sent", icon: Send, count: tabCounts.sent },
    { id: "archive", label: "Archive", icon: Archive, count: tabCounts.archive },
  ];

  const filteredEmails = emailList.filter((email) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      email.subject.toLowerCase().includes(q) ||
      email.from.name.toLowerCase().includes(q) ||
      email.from.email.toLowerCase().includes(q) ||
      email.preview.toLowerCase().includes(q);
    const matchesTab =
      (selectedTab === "all" && email.folder !== "archive") ||
      (selectedTab === "unread" && !email.read && email.folder !== "archive") ||
      (selectedTab === "starred" && email.starred && email.folder !== "archive") ||
      (selectedTab === "sent" && email.folder === "sent") ||
      (selectedTab === "archive" && email.folder === "archive");
    return matchesSearch && matchesTab;
  });

  const openCompose = (prefillTo = "") => {
    setComposerMode("compose");
    setComposerTo(prefillTo);
    setComposerSubject("");
    setComposerBody("");
    setComposerLeadId(null);
    setComposerInReplyTo(null);
    setComposerOpen(true);
  };

  const openReply = (email: Email) => {
    const subj = email.subject.toLowerCase().startsWith("re:")
      ? email.subject
      : `Re: ${email.subject}`;
    const replyTarget = email.from.email || email.to || "";
    const quoted = `\n\n--- On ${email.date || "earlier"}, ${email.from.name} <${email.from.email}> wrote: ---\n${email.body}`;
    setComposerMode("reply");
    setComposerTo(replyTarget);
    setComposerSubject(subj);
    setComposerBody(quoted);
    setComposerLeadId(email.lead_id || null);
    setComposerInReplyTo(email.id);
    setComposerOpen(true);
  };

  const openForward = (email: Email) => {
    const subj = email.subject.toLowerCase().startsWith("fwd:")
      ? email.subject
      : `Fwd: ${email.subject}`;
    const forwarded = `\n\n--- Forwarded message ---\nFrom: ${email.from.name} <${email.from.email}>\nDate: ${email.date} ${email.time}\nSubject: ${email.subject}\n\n${email.body}`;
    setComposerMode("forward");
    setComposerTo("");
    setComposerSubject(subj);
    setComposerBody(forwarded);
    setComposerLeadId(null);
    setComposerInReplyTo(email.id);
    setComposerOpen(true);
  };

  const handleAiDraft = async () => {
    setAiDrafting(true);
    try {
      const target = composerTo.trim() || selectedEmail?.from.email || "prospect@company.com";
      const companyGuess = target.includes("@") ? target.split("@")[1].split(".")[0] : "your team";
      const res = await api
        .post(
          "/api/v1/ai/generate-opener",
          {
            lead_name: selectedEmail?.from.name || "there",
            company: companyGuess,
            context: composerSubject || selectedEmail?.subject || "Outreach follow-up",
            model: aiSettings?.model,
            temperature: aiSettings?.temperature,
          },
          { skipGlobalErrorToast: true } as any
        )
        .catch(() => null);
      const draft =
        res?.data?.opener ||
        res?.data?.text ||
        `Hi${selectedEmail?.from.name ? ` ${selectedEmail.from.name}` : ""},\n\nFollowing up on ${
          composerSubject || selectedEmail?.subject || "your outreach workflow"
        } — happy to share how teams automate discovery, enrichment, and multi-step follow-ups while keeping full offline & cloud control.\n\nWould a quick 10-minute chat this week work?\n\nBest regards,`;
      if (!composerSubject.trim()) {
        setComposerSubject(
          composerMode === "reply" && selectedEmail
            ? `Re: ${selectedEmail.subject}`
            : `Quick idea for ${companyGuess}`
        );
      }
      setComposerBody((prev) => (prev.trim() ? `${draft}\n${prev}` : draft));
      toast.success("AI draft generated", `Model: ${aiSettings?.model || "gpt-4o-mini"}`);
    } finally {
      setAiDrafting(false);
    }
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const to = composerTo.trim();
    const subject = composerSubject.trim();
    const body = composerBody.trim();
    if (!to || !to.includes("@")) {
      toast.error("Invalid recipient", "Please enter a valid recipient email address.");
      return;
    }
    if (!subject) {
      toast.error("Subject required", "Please provide an email subject.");
      return;
    }
    if (!body) {
      toast.error("Message body required", "Please write a message before sending.");
      return;
    }

    sendInboxEmail.mutate(
      {
        to,
        subject,
        body,
        lead_id: composerLeadId || undefined,
        in_reply_to: composerInReplyTo || undefined,
        mode: composerMode,
      },
      {
        onSuccess: (created) => {
          const mapped = mapInboxEmail(created as Record<string, unknown>);
          setEmailList((prev) => [mapped, ...prev.filter((m) => m.id !== mapped.id)]);
          setSelectedEmail(mapped);
          setComposerOpen(false);
          const label =
            composerMode === "reply"
              ? "Reply sent"
              : composerMode === "forward"
              ? "Message forwarded"
              : "Email sent";
          toast.success(label, `Delivered / queued to ${to}`);
        },
        onError: (err: unknown) => {
          const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
          toast.error("Send failed", detail || "Could not send message.");
        },
      }
    );
  };

  const toggleRead = (email: Email, forceRead?: boolean) => {
    const nextRead = forceRead !== undefined ? forceRead : !email.read;
    setEmailList((prev) =>
      prev.map((item) => (item.id === email.id ? { ...item, read: nextRead } : item))
    );
    setSelectedEmail((prev) => (prev?.id === email.id ? { ...prev, read: nextRead } : prev));
    updateInboxEmail.mutate({ id: email.id, read: nextRead });
  };

  const toggleStar = (email: Email) => {
    const nextStar = !email.starred;
    setEmailList((prev) =>
      prev.map((item) => (item.id === email.id ? { ...item, starred: nextStar } : item))
    );
    setSelectedEmail((prev) => (prev?.id === email.id ? { ...prev, starred: nextStar } : prev));
    updateInboxEmail.mutate(
      { id: email.id, starred: nextStar },
      {
        onSuccess: () => {
          toast.info(nextStar ? "Starred" : "Removed star", email.subject);
        },
      }
    );
  };

  const toggleArchive = (email: Email) => {
    const currentlyArchived = email.folder === "archive";
    const nextFolder: Email["folder"] = currentlyArchived ? "inbox" : "archive";
    setEmailList((prev) =>
      prev.map((item) => (item.id === email.id ? { ...item, folder: nextFolder } : item))
    );
    if (selectedEmail?.id === email.id) {
      const remaining = emailList.filter(
        (m) => m.id !== email.id && (currentlyArchived ? m.folder === "archive" : m.folder !== "archive")
      );
      setSelectedEmail(remaining[0] ?? null);
    }
    updateInboxEmail.mutate(
      { id: email.id, folder: nextFolder, archived: !currentlyArchived },
      {
        onSuccess: () => {
          toast.success(
            currentlyArchived ? "Restored to Inbox" : "Archived",
            email.subject
          );
        },
      }
    );
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setEmailList((prev) => {
      const next = prev.filter((item) => item.id !== target.id);
      if (selectedEmail?.id === target.id) {
        setSelectedEmail(next[0] ?? null);
      }
      return next;
    });
    deleteInboxEmail.mutate(target.id, {
      onSuccess: () => toast.delete("Message"),
      onError: () => {
        toast.error("Delete failed", "Could not remove message from server.");
        refetch();
      },
    });
  };

  if (isLoading && emailList.length === 0) {
    return <PageLoading label="Loading inbox..." />;
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] lg:h-[calc(100vh-8rem)] flex flex-col gap-4 max-w-full overflow-x-hidden">
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Message?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.subject}"?`
            : ""
        }
        confirmText="Delete"
        variant="danger"
      />

      {/* Compose / Reply / Forward Modal */}
      <Modal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        size="lg"
      >
        <form onSubmit={handleSendEmail}>
          <ModalHeader>
            <ModalTitle className="flex items-center gap-2">
              {composerMode === "reply" ? (
                <Reply className="w-5 h-5 text-sky-400" />
              ) : composerMode === "forward" ? (
                <Forward className="w-5 h-5 text-emerald-400" />
              ) : (
                <Send className="w-5 h-5 text-sky-400" />
              )}
              {composerMode === "reply"
                ? "Reply to Message"
                : composerMode === "forward"
                ? "Forward Message"
                : "Compose New Email"}
            </ModalTitle>
          </ModalHeader>
          <ModalContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                To
              </label>
              <Input
                type="email"
                placeholder="recipient@company.com"
                value={composerTo}
                onChange={(e) => setComposerTo(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                Subject
              </label>
              <Input
                placeholder="Email subject..."
                value={composerSubject}
                onChange={(e) => setComposerSubject(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 uppercase tracking-wider mb-1.5">
                Message
              </label>
              <textarea
                rows={8}
                placeholder="Write your message..."
                value={composerBody}
                onChange={(e) => setComposerBody(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500/60 focus:ring-2 focus:ring-sky-500/15 resize-y"
                required
              />
            </div>
          </ModalContent>
          <ModalFooter className="justify-between">
            <Button
              type="button"
              variant="outline"
              className="gap-1.5 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15"
              onClick={handleAiDraft}
              disabled={aiDrafting}
            >
              {aiDrafting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {aiDrafting ? "Drafting..." : "AI Draft"}
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setComposerOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="gap-2"
                disabled={sendInboxEmail.isPending}
              >
                {sendInboxEmail.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {composerMode === "reply"
                  ? "Send Reply"
                  : composerMode === "forward"
                  ? "Forward"
                  : "Send Email"}
              </Button>
            </div>
          </ModalFooter>
        </form>
      </Modal>

      {isError && (
        <PageError
          message={
            (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
            "Could not load inbox."
          }
          onRetry={() => refetch()}
        />
      )}

      <AIStatusRibbon compact />

      <div className="flex flex-col lg:flex-row flex-1 gap-5 min-h-0">
        {/* Left pane: folders + search + list */}
        <motion.div
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full lg:w-80 xl:w-96 flex flex-col glass-obsidian rounded-[20px] overflow-hidden shrink-0 max-h-[460px] lg:max-h-none"
        >
          <div className="p-4 space-y-3 border-b border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-display font-bold tracking-tight">Inbox</h1>
                <p className="text-xs text-slate-400">
                  {tabCounts.unread} unread • {tabCounts.all} active
                </p>
              </div>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => openCompose("")}
                data-testid="inbox-compose-btn"
              >
                <Plus className="w-4 h-4" />
                Compose
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Search emails..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-sm"
              />
            </div>
          </div>

          <div className="px-2 py-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible border-b border-white/[0.05]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = selectedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm transition-all whitespace-nowrap",
                    isActive
                      ? "bg-sky-500/12 text-sky-300 border border-sky-500/25 font-medium"
                      : "text-slate-400 hover:bg-white/[0.04] hover:text-white border border-transparent"
                  )}
                >
                  <Icon className={cn("w-4 h-4 shrink-0", isActive && "text-emerald-400")} />
                  <span className="flex-1">{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={cn(
                        "text-[11px] font-mono px-2 py-0.5 rounded-full",
                        isActive ? "bg-sky-500/20 text-sky-200" : "bg-white/10 text-slate-300"
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            <AnimatePresence mode="popLayout">
              {filteredEmails.map((email) => (
                <motion.button
                  key={email.id}
                  type="button"
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  whileHover={{ x: 2 }}
                  onClick={() => {
                    setSelectedEmail(email);
                    if (!email.read) toggleRead(email, true);
                  }}
                  className={cn(
                    "w-full p-3 rounded-xl text-left transition-all border",
                    selectedEmail?.id === email.id
                      ? "bg-gradient-to-r from-sky-500/15 to-emerald-500/10 border-sky-500/30 shadow-lg shadow-sky-500/5"
                      : "hover:bg-white/[0.04] border-transparent",
                    !email.read && selectedEmail?.id !== email.id && "bg-white/[0.03]"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 border",
                        email.read
                          ? "bg-white/5 border-white/10 text-slate-400"
                          : "bg-gradient-to-br from-sky-500/25 to-emerald-500/20 border-sky-500/30 text-sky-300"
                      )}
                    >
                      {email.from.avatar || email.from.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span
                          className={cn(
                            "text-sm font-medium truncate",
                            !email.read ? "text-white" : "text-slate-300"
                          )}
                        >
                          {email.from.name}
                        </span>
                        {email.starred && (
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                      </div>
                      <div
                        className={cn(
                          "text-xs truncate",
                          !email.read ? "text-sky-200 font-semibold" : "text-slate-400"
                        )}
                      >
                        {email.subject}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-1">
                        {email.preview}
                      </div>
                      <div className="text-[10px] font-mono text-slate-600 mt-1">
                        {email.date} {email.time && `• ${email.time}`}
                      </div>
                    </div>
                    {!email.read && (
                      <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-2 shadow-sm shadow-emerald-400" />
                    )}
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>

            {filteredEmails.length === 0 && (
              <div className="text-center py-10 text-slate-500 px-4">
                <Mail className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm font-medium text-slate-300">No messages found</p>
                <p className="text-xs mt-1">
                  {selectedTab === "archive"
                    ? "Archived threads will appear here."
                    : "Sent campaign emails or new replies appear here."}
                </p>
              </div>
            )}
          </div>
        </motion.div>

        {/* Right pane: message detail */}
        <div className="flex-1 flex flex-col glass-obsidian rounded-[20px] overflow-hidden min-h-[380px]">
          <AnimatePresence mode="wait">
            {selectedEmail ? (
              <motion.div
                key={selectedEmail.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col h-full"
              >
                <div className="p-5 sm:p-6 border-b border-white/[0.06]">
                  <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500/25 to-emerald-500/20 border border-sky-500/30 flex items-center justify-center text-base font-bold text-sky-300">
                        {selectedEmail.from.avatar || selectedEmail.from.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h2 className="text-lg font-display font-bold text-white">
                          {selectedEmail.from.name}
                        </h2>
                        <p className="text-sm text-slate-400">
                          {selectedEmail.from.email}
                          {selectedEmail.to && (
                            <span className="text-slate-500"> → {selectedEmail.to}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-400 whitespace-nowrap">
                      <span>{selectedEmail.date}</span>
                      {selectedEmail.time && (
                        <>
                          <span className="text-slate-600">•</span>
                          <span>{selectedEmail.time}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <h3 className="text-lg font-semibold text-white mb-3">
                    {selectedEmail.subject}
                  </h3>

                  <div className="flex items-center gap-2 flex-wrap">
                    {selectedEmail.classification && (
                      <Badge
                        className={cn(
                          "capitalize",
                          classificationColors[selectedEmail.classification] || classificationColors.lead
                        )}
                      >
                        <Sparkles className="w-3 h-3 mr-1" />
                        {selectedEmail.classification}
                      </Badge>
                    )}
                    {selectedEmail.folder === "archive" && (
                      <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30">
                        Archived
                      </Badge>
                    )}
                    {selectedEmail.labels.map((label) => (
                      <span
                        key={label}
                        className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-xs text-slate-300 flex items-center gap-1"
                      >
                        <Tag className="w-3 h-3 text-sky-400" />
                        {label}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-white/[0.06]">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-2"
                      onClick={() => openReply(selectedEmail)}
                      data-testid="inbox-reply-btn"
                    >
                      <Reply className="w-4 h-4 text-sky-400" />
                      Reply
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-2"
                      onClick={() => openForward(selectedEmail)}
                      data-testid="inbox-forward-btn"
                    >
                      <Forward className="w-4 h-4 text-emerald-400" />
                      Forward
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-2 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/15"
                      onClick={() => router.push("/app/calendar")}
                    >
                      <Calendar className="w-4 h-4" />
                      Schedule Follow-Up
                    </Button>
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={selectedEmail.starred ? "Unstar email" : "Star email"}
                        className={selectedEmail.starred ? "text-amber-400" : "text-slate-400"}
                        onClick={() => toggleStar(selectedEmail)}
                      >
                        <Star className={cn("w-4 h-4", selectedEmail.starred && "fill-amber-400")} />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={selectedEmail.read ? "Mark unread" : "Mark read"}
                        className={selectedEmail.read ? "text-slate-400" : "text-sky-400"}
                        onClick={() => toggleRead(selectedEmail)}
                      >
                        {selectedEmail.read ? (
                          <CheckCheck className="w-4 h-4" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={selectedEmail.folder === "archive" ? "Unarchive email" : "Archive email"}
                        className={
                          selectedEmail.folder === "archive"
                            ? "text-amber-300 hover:text-amber-200"
                            : "text-slate-400 hover:text-white"
                        }
                        onClick={() => toggleArchive(selectedEmail)}
                        data-testid="inbox-archive-btn"
                      >
                        {selectedEmail.folder === "archive" ? (
                          <ArchiveRestore className="w-4 h-4" />
                        ) : (
                          <Archive className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Delete email"
                        className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                        onClick={() => setDeleteTarget(selectedEmail)}
                        data-testid="inbox-delete-btn"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 p-6 overflow-y-auto">
                  <div className="prose prose-invert max-w-none">
                    <pre className="whitespace-pre-wrap font-sans text-slate-300 leading-relaxed text-sm sm:text-base">
                      {selectedEmail.body}
                    </pre>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500 p-8">
                <div className="text-center space-y-3">
                  <Mail className="w-10 h-10 mx-auto text-sky-400/50" />
                  <p className="text-base font-medium text-slate-300">Select an email to read</p>
                  <p className="text-xs text-slate-500">Or compose a fresh outreach thread right now.</p>
                  <Button size="sm" onClick={() => openCompose("")} className="gap-1.5">
                    <Plus className="w-4 h-4" />
                    Compose Message
                  </Button>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
