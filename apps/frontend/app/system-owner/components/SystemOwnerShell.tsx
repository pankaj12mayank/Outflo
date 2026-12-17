"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  CreditCard,
  FileText,
  Mail,
  Cpu,
  LogOut,
  Zap,
  Building2,
  Wallet,
  Menu,
  X,
  HeartPulse,
  Bell,
  ChevronDown,
  ChevronRight,
  ListOrdered,
  BarChart3,
  AlertTriangle,
  FileCode,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Layers,
  Command,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { ConfirmModal } from "@/app/components/premium/modal";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { href: "/system-owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/system-owner/health", label: "System Health", icon: HeartPulse },
    ],
  },
  {
    title: "Customers & Revenue",
    items: [
      { href: "/system-owner/organizations", label: "Organizations", icon: Building2 },
      { href: "/system-owner/plans", label: "Pricing Plans", icon: Layers },
      { href: "/system-owner/payments", label: "Billing & Payments", icon: Wallet },
    ],
  },
  {
    title: "Email Operations",
    items: [
      { href: "/system-owner/email", label: "Email Overview", icon: Zap },
      { href: "/system-owner/smtp", label: "SMTP & Sender", icon: Mail },
      { href: "/system-owner/email/templates", label: "Email Templates", icon: FileCode },
      { href: "/system-owner/email/triggers", label: "Email Triggers", icon: Radio },
      { href: "/system-owner/email/queue", label: "Delivery Queue", icon: ListOrdered },
      { href: "/system-owner/email/analytics", label: "Email Analytics", icon: BarChart3 },
      { href: "/system-owner/email/bounces", label: "Bounces", icon: AlertTriangle },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/system-owner/cms", label: "Landing Page", icon: FileText },
      { href: "/system-owner/notifications", label: "Notifications", icon: Bell },
      { href: "/system-owner/ai-providers", label: "AI Providers", icon: Cpu },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.title }))
);

const PAGE_TITLES: Record<string, string> = {
  "/system-owner/dashboard": "Dashboard",
  "/system-owner/health": "System Health",
  "/system-owner/organizations": "Organizations",
  "/system-owner/plans": "Pricing Plans",
  "/system-owner/payments": "Billing & Payments",
  "/system-owner/email": "Email Overview",
  "/system-owner/smtp": "SMTP & Sender",
  "/system-owner/email/templates": "Email Templates",
  "/system-owner/email/triggers": "Email Triggers",
  "/system-owner/email/queue": "Delivery Queue",
  "/system-owner/email/analytics": "Email Analytics",
  "/system-owner/email/bounces": "Bounces",
  "/system-owner/cms": "Landing Page",
  "/system-owner/notifications": "Notifications",
  "/system-owner/ai-providers": "AI Providers",
};

function isNavActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/system-owner/email") return false;
  return pathname.startsWith(href + "/");
}

function pageTitleFromPath(pathname: string): string {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith("/system-owner/organizations/")) return "Organization Details";
  const segments = pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1] || "dashboard";
  return last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function SidebarNavLink({
  item,
  pathname,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  const active = isNavActive(pathname, item.href);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-xl border text-[13px] font-medium transition-all duration-150",
        collapsed ? "justify-center px-2 py-2.5" : "px-3 py-2",
        active
          ? "border-sky-400/30 bg-gradient-to-r from-[#2563eb]/20 to-[#059669]/15 text-sky-100 shadow-[0_4px_18px_rgba(37,99,235,0.22)]"
          : "border-transparent text-slate-400 hover:bg-white/[0.045] hover:text-white"
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-lg p-1.5 transition-colors",
          active ? "bg-sky-500/20 text-sky-300" : "group-hover:bg-sky-500/15"
        )}
      >
        <Icon
          className={cn(
            "h-4 w-4",
            active ? "text-sky-300" : "text-slate-400 group-hover:text-sky-300"
          )}
        />
      </div>
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {active && (
            <motion.span
              layoutId="so-nav-dot"
              className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]"
            />
          )}
        </>
      )}
    </Link>
  );
}

function NavSection({
  group,
  pathname,
  collapsed,
  onNavigate,
}: {
  group: NavGroup;
  pathname: string;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const groupHasActive = group.items.some((item) => isNavActive(pathname, item.href));
  const [open, setOpen] = useState(groupHasActive || group.title === "Overview");

  useEffect(() => {
    if (groupHasActive) setOpen(true);
  }, [groupHasActive]);

  if (collapsed) {
    return (
      <div className="space-y-1">
        <div className="mx-2 my-2 h-px bg-white/[0.06]" />
        {group.items.map((item) => (
          <SidebarNavLink
            key={item.href}
            item={item}
            pathname={pathname}
            collapsed
            onNavigate={onNavigate}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 transition-colors hover:text-slate-300"
      >
        <span>{group.title}</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform duration-200", !open && "-rotate-90")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="space-y-0.5 overflow-hidden"
          >
            {group.items.map((item) => (
              <SidebarNavLink
                key={item.href}
                item={item}
                pathname={pathname}
                collapsed={false}
                onNavigate={onNavigate}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SystemOwnerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/system-owner/dashboard";
  const router = useRouter();
  const { logout, user } = useSystemOwnerAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("so-sidebar-collapsed");
      if (saved) setCollapsed(JSON.parse(saved));
    } catch {}
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
      if (e.key === "Escape") setCommandOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setCommandOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("so-sidebar-collapsed", JSON.stringify(next));
    } catch {}
  };

  const filteredCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_NAV;
    return ALL_NAV.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q)
    );
  }, [query]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const displayName = user?.full_name || "System Owner";
  const displayEmail = user?.email || "admin@outflo.com";
  const initial = (displayName || displayEmail).charAt(0).toUpperCase();
  const activeTitle = pageTitleFromPath(pathname);

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={async () => {
          setShowLogoutConfirm(false);
          await logout();
          router.push("/login");
        }}
        title="Sign out of System Console?"
        description="You will be redirected to the unified login portal."
        confirmText="Yes, sign out"
        cancelText="Stay"
        variant="danger"
      />

      {/* Quick Jump Command Palette */}
      <AnimatePresence>
        {commandOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-start justify-center bg-black/70 p-4 pt-[12vh] backdrop-blur-sm"
            onClick={() => setCommandOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0b0d16] shadow-[0_30px_80px_-18px_rgba(0,0,0,0.9)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 border-b border-white/[0.07] px-4">
                <Search className="h-4 w-4 shrink-0 text-slate-500" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Jump to a System Owner page..."
                  className="h-12 flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
                <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  ESC
                </kbd>
              </div>
              <div className="max-h-80 overflow-y-auto p-2">
                {filteredCommands.length === 0 ? (
                  <p className="px-3 py-8 text-center text-sm text-slate-500">
                    No matching pages
                  </p>
                ) : (
                  filteredCommands.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.href}
                        type="button"
                        onClick={() => {
                          setCommandOpen(false);
                          setQuery("");
                          router.push(item.href);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.06]"
                      >
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-sky-300">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-white">
                            {item.label}
                          </span>
                          <span className="block text-[11px] font-mono uppercase tracking-wider text-slate-500">
                            {item.group}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-600" />
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-0 bottom-0 z-50 flex flex-col border-r border-white/[0.07] bg-[#060811]/95 backdrop-blur-2xl transition-[width,transform] duration-200 ease-out",
          collapsed ? "w-20" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-white/[0.07] p-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link href="/system-owner/dashboard" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] shadow-[0_6px_22px_rgba(37,99,235,0.42)]">
              <Zap className="h-5 w-5 text-white" />
            </div>
            {!collapsed && (
              <div>
                <span className="block font-display text-lg font-bold leading-none text-white">
                  Outflo
                </span>
                <span className="mt-0.5 block text-[10px] font-mono uppercase tracking-widest text-sky-300/80">
                  System Console
                </span>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-3">
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex h-9 w-full items-center justify-between rounded-xl border border-white/10 bg-[#0b101e] px-3 text-xs text-slate-400 transition-colors hover:border-sky-400/40 hover:text-white"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Quick jump...
              </span>
              <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                Ctrl K
              </kbd>
            </button>
          )}
          {collapsed && (
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Quick jump (Ctrl+K)"
              className="flex w-full items-center justify-center rounded-xl border border-white/10 bg-[#0b101e] p-2 text-slate-400 transition-colors hover:border-sky-400/40 hover:text-white"
            >
              <Command className="h-4 w-4" />
            </button>
          )}

          {NAV_GROUPS.map((group) => (
            <NavSection
              key={group.title}
              group={group}
              pathname={pathname}
              collapsed={collapsed}
              onNavigate={() => setMobileOpen(false)}
            />
          ))}
        </div>

        <div className="border-t border-white/10 p-3">
          <div
            className={cn(
              "rounded-xl border border-white/10 bg-[#101424]/90 p-2.5",
              collapsed && "flex justify-center"
            )}
          >
            {collapsed ? (
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <>
                <div className="mb-2.5 flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] text-xs font-bold text-white">
                    {initial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">{displayName}</div>
                    <div className="truncate text-[11px] font-mono text-sky-300/75">
                      System Owner
                    </div>
                  </div>
                </div>
                <p className="mb-2 truncate px-1 text-[11px] font-mono text-slate-500" title={displayEmail}>
                  {displayEmail}
                </p>
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-20 hidden h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#121524] text-slate-300 shadow-lg transition-all hover:border-indigo-400/50 hover:text-white lg:flex"
        >
          <ChevronRight
            className={cn("h-3.5 w-3.5 transition-transform duration-200", !collapsed && "rotate-180")}
          />
        </button>
      </aside>

      {/* Main column */}
      <div
        className={cn(
          "min-h-screen pl-0 transition-[padding] duration-200 ease-out",
          collapsed ? "lg:pl-20" : "lg:pl-64"
        )}
      >
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.07] bg-[#080a12]/95 px-3 py-3 backdrop-blur-2xl lg:hidden">
          <Link href="/system-owner/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563eb] to-[#059669]">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="font-display text-sm font-semibold text-white">Outflo • System</span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/5"
            aria-label="Menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Desktop top bar */}
        <header className="sticky top-0 z-30 hidden h-14 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#08080c]/88 px-4 backdrop-blur-2xl lg:flex">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="hidden font-mono text-slate-500 xl:inline">System Console</span>
            <span className="hidden text-slate-600 xl:inline">/</span>
            <span className="truncate font-display font-semibold capitalize text-white">
              {activeTitle}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-white/10 bg-[#0f172a]/70 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-sky-400/40 hover:text-white sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-400" />
              <span>Quick jump</span>
              <kbd className="font-mono text-[10px] text-slate-400">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              title={`${displayName} · ${displayEmail}`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#059669] text-xs font-bold text-white ring-2 ring-white/10 transition-transform hover:scale-105"
            >
              {initial}
            </button>
          </div>
        </header>

        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
