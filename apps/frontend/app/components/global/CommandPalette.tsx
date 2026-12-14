"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Search,
  Target,
  Mail,
  Bot,
  Workflow,
  MessageSquare,
  Calendar,
  BarChart3,
  Settings,
  Cpu,
  CreditCard,
  Shield,
  ArrowRight,
  Zap,
} from "lucide-react";
import { Modal, ModalTitle } from "@/app/components/premium/modal";
import { cn } from "@/app/lib/utils";

interface CommandAction {
  id: string;
  label: string;
  group: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords?: string;
}

const COMMAND_ACTIONS: CommandAction[] = [
  { id: "dash", label: "Dashboard Overview", group: "Navigate", href: "/app/dashboard", icon: LayoutDashboard, keywords: "home analytics metrics" },
  { id: "auto", label: "Zero-Touch Autopilot", group: "Automation", href: "/app/automation", icon: Workflow, keywords: "autopilot pipeline 90%" },
  { id: "leads", label: "Leads CRM & Enrichment", group: "Navigate", href: "/app/leads", icon: Users, keywords: "prospects contacts csv" },
  { id: "scrape", label: "Lead Scrapers (Maps / Website / LinkedIn)", group: "Automation", href: "/app/scraping", icon: Search, keywords: "google maps crawl linkedin" },
  { id: "camp", label: "Outreach Campaigns", group: "Navigate", href: "/app/campaigns", icon: Target, keywords: "email outreach launch" },
  { id: "seq", label: "Drip Sequences", group: "Navigate", href: "/app/sequences", icon: Mail, keywords: "steps follow up" },
  { id: "ai", label: "AI Studio", group: "AI", href: "/app/ai", icon: Bot, keywords: "prompts opener personalize" },
  { id: "aiprov", label: "AI Providers & Models", group: "AI", href: "/app/ai-providers", icon: Cpu, keywords: "openai anthropic groq keys" },
  { id: "inbox", label: "Unified Inbox", group: "Navigate", href: "/app/inbox", icon: MessageSquare, keywords: "replies triage" },
  { id: "cal", label: "Meetings & Calendar", group: "Navigate", href: "/app/calendar", icon: Calendar, keywords: "schedule demo" },
  { id: "analytics", label: "Performance Analytics", group: "Navigate", href: "/app/analytics", icon: BarChart3, keywords: "reports charts" },
  { id: "settings", label: "Workspace Settings", group: "Workspace", href: "/app/settings", icon: Settings, keywords: "profile smtp config" },
  { id: "billing", label: "Billing & Plan Usage", group: "Workspace", href: "/app/billing", icon: CreditCard, keywords: "invoices subscription" },
  { id: "team", label: "Team & RBAC Permissions", group: "Workspace", href: "/app/team", icon: Shield, keywords: "invite members roles" },
];

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMAND_ACTIONS;
    return COMMAND_ACTIONS.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.keywords || "").toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  const runAction = (action: CommandAction) => {
    onOpenChange(false);
    setQuery("");
    router.push(action.href);
  };

  return (
    <Modal isOpen={open} onClose={() => onOpenChange(false)} size="lg" showClose={false}>
      <ModalTitle className="sr-only">Command Palette</ModalTitle>
      <div className="p-3 border-b border-white/10 flex items-center gap-3">
        <Zap className="w-4 h-4 text-sky-400 shrink-0 ml-1" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelectedIdx((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && filtered[selectedIdx]) {
              e.preventDefault();
              runAction(filtered[selectedIdx]);
            }
          }}
          placeholder="Type a command or jump to page... (↑↓ Enter)"
          className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none py-1.5"
        />
        <kbd className="px-2 py-0.5 text-[10px] font-mono rounded bg-white/5 border border-white/10 text-slate-400">
          ESC
        </kbd>
      </div>

      <div className="max-h-80 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-400">
            No matching commands found.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === selectedIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => runAction(item)}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={cn(
                  "w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-sm transition-colors",
                  active
                    ? "bg-gradient-to-r from-[#2563eb]/20 to-[#059669]/15 text-white border border-sky-400/35"
                    : "text-slate-300 hover:bg-white/[0.04] border border-transparent"
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={cn(
                      "p-1.5 rounded-lg",
                      active ? "bg-sky-500/20 text-sky-300" : "bg-white/5 text-slate-400"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                    {item.group}
                  </span>
                  <ArrowRight className={cn("w-3.5 h-3.5", active ? "text-emerald-300" : "text-slate-600")} />
                </span>
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
}
