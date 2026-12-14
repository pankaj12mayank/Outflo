"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  Target,
  Mail,
  Calendar,
  BarChart3,
  Settings,
  CreditCard,
  Shield,
  Zap,
  ChevronDown,
  ChevronRight,
  LogOut,
  Search,
  Building2,
  Layers,
  Flag,
  Bell,
  Bot,
  MessageSquare,
  Workflow,
  Cpu,
  Download,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/app/hooks/useAuth";
import { usePermission } from "@/app/hooks/usePermission";
import { cn } from "@/app/lib/utils";
import { useState, useEffect } from "react";
import { ConfirmModal } from "@/app/components/premium/modal";
import { CommandPalette } from "@/app/components/global/CommandPalette";
import { NotificationCenter } from "@/app/components/notifications";

const navigationCommon = [
  { name: "Dashboard", href: "/app/dashboard", icon: LayoutDashboard, permissions: [] },
  { name: "Autopilot", href: "/app/automation", icon: Workflow, permissions: [] },
  { name: "Leads", href: "/app/leads", icon: Users, permissions: ["leads:read"] },
  { name: "Scraping", href: "/app/scraping", icon: Search, permissions: ["scraping:read"] },
  { name: "Campaigns", href: "/app/campaigns", icon: Target, permissions: ["campaigns:read"] },
  { name: "Sequences", href: "/app/sequences", icon: Mail, permissions: ["sequences:read"] },
  { name: "AI Studio", href: "/app/ai", icon: Bot, permissions: ["ai:read"] },
  { name: "Inbox", href: "/app/inbox", icon: MessageSquare, permissions: [] },
  { name: "Calendar", href: "/app/calendar", icon: Calendar, permissions: [] },
  { name: "Analytics", href: "/app/analytics", icon: BarChart3, permissions: ["analytics:read"] },
];

const systemOwnerNav = [
  { name: "Organizations", href: "/system-owner/organizations", icon: Building2, permissions: ["organizations:read"] },
  { name: "Plans & Pricing", href: "/system-owner/plans", icon: Layers, permissions: ["plans:read"] },
  { name: "Health", href: "/system-owner/health", icon: Flag, permissions: ["analytics:read"] },
  { name: "SMTP", href: "/system-owner/smtp", icon: Mail, permissions: ["smtp:read"] },
  { name: "Billing", href: "/system-owner/payments", icon: CreditCard, permissions: ["billing:read"] },
  { name: "Email Engine", href: "/system-owner/email", icon: Mail, permissions: ["cms:read"] },
  { name: "Notifications", href: "/system-owner/notifications", icon: Bell, permissions: ["notifications:read"] },
  { name: "AI Providers", href: "/system-owner/ai-providers", icon: Cpu, permissions: ["ai:manage"] },
  { name: "SO Dashboard", href: "/system-owner/dashboard", icon: BarChart3, permissions: ["analytics:read"] },
];

const settingsNavCommon = [
  { name: "Settings", href: "/app/settings", icon: Settings, permissions: [] },
  { name: "AI Providers", href: "/app/ai-providers", icon: Cpu, permissions: ["ai:manage"] },
  { name: "Billing", href: "/app/billing", icon: CreditCard, permissions: ["billing:read"] },
  { name: "Team", href: "/app/team", icon: Shield, permissions: ["teams:read"] },
];

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  children?: React.ReactNode;
  collapsed?: boolean;
  badge?: string | number;
  isActive?: boolean;
  onNavigate?: () => void;
}

function NavItem({ href, icon: Icon, children, collapsed = false, badge, isActive = false, onNavigate }: NavItemProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="block"
      aria-label={typeof children === "string" ? children : href.split("/").pop() || "nav item"}
    >
      <motion.div
        whileHover={{ x: collapsed ? 0 : 3 }}
        whileTap={{ scale: 0.98 }}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 group",
          collapsed && "justify-center px-2",
          isActive
            ? "bg-gradient-to-r from-[#2563eb]/20 to-[#059669]/15 text-sky-100 border border-sky-400/30 shadow-[0_4px_18px_rgba(37,99,235,0.22)]"
            : "text-slate-400 hover:text-white hover:bg-white/[0.045] border border-transparent"
        )}
      >
        <div
          className={cn(
            "p-1.5 rounded-lg transition-colors flex-shrink-0",
            isActive ? "bg-sky-500/20 text-sky-300" : "bg-transparent group-hover:bg-sky-500/15"
          )}
        >
          <Icon className={cn("w-4 h-4", isActive ? "text-sky-300" : "text-slate-400 group-hover:text-sky-300")} />
        </div>

        {!collapsed && (
          <>
            <span className="flex-1 truncate">{children}</span>
            {badge && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold",
                  isActive ? "bg-gradient-to-r from-[#2563eb] to-[#059669] text-white" : "bg-white/10 text-slate-300"
                )}
              >
                {badge}
              </span>
            )}
            {isActive && (
              <motion.div
                layoutId="nav-indicator"
                className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)]"
              />
            )}
          </>
        )}
      </motion.div>
    </Link>
  );
}

function NavSection({
  title,
  children,
  defaultOpen = true,
  collapsed = false,
}: {
  title?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  collapsed?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="space-y-1">
      {title && !collapsed && (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center justify-between w-full px-3 py-1.5 text-[11px] font-mono font-semibold text-slate-500 uppercase tracking-wider hover:text-slate-300 transition-colors"
        >
          <span>{title}</span>
          <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200", !isOpen && "-rotate-90")} />
        </button>
      )}
      <AnimatePresence initial={false}>
        {(isOpen || collapsed || !title) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.18 }}
            className="space-y-0.5"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarTooltip({ children, content }: { children: React.ReactNode; content: string }) {
  return (
    <div className="relative group">
      {children}
      <div className="absolute left-full ml-2.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
        <div className="px-3 py-1.5 bg-[#131728] border border-white/15 rounded-lg shadow-xl whitespace-nowrap">
          <span className="text-xs font-medium text-white">{content}</span>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapsed,
  onOpenCommand,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onOpenCommand: () => void;
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isSystemOwner, hasAnyPermission, role } = usePermission();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const filteredNav = navigationCommon.filter(
    (item) => item.permissions.length === 0 || hasAnyPermission(item.permissions)
  );
  const filteredSettingsNav = settingsNavCommon.filter(
    (item) => item.permissions.length === 0 || hasAnyPermission(item.permissions)
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        className="fixed top-3.5 left-4 z-[60] md:hidden p-2 rounded-xl bg-[#0b0d15]/90 border border-white/12 text-white backdrop-blur-xl"
        aria-label={mobileOpen ? "Close sidebar" : "Open sidebar"}
      >
        <ChevronRight className={cn("w-5 h-5 transition-transform", mobileOpen && "rotate-180")} />
      </button>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={async () => {
          setShowLogoutConfirm(false);
          await logout();
        }}
        title="Sign out of Outflo?"
        description="Your active session on this device will be closed."
        confirmText="Yes, sign out"
        cancelText="Stay signed in"
        variant="danger"
      />

      <aside
        className={cn(
          "fixed left-0 top-0 bottom-0 border-r border-white/[0.07] bg-[#060811]/95 backdrop-blur-2xl flex flex-col z-40",
          "transition-[width,transform] duration-250 ease-out",
          collapsed ? "w-20" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        <div className={cn("p-4 border-b border-white/[0.07] flex items-center", collapsed ? "justify-center" : "justify-between")}>
          <Link href="/app/dashboard" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] flex items-center justify-center shadow-[0_6px_22px_rgba(37,99,235,0.42)] flex-shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div>
                <span className="text-lg font-display font-bold text-white block leading-none">Outflo</span>
                <span className="text-[10px] font-mono text-sky-300/80 uppercase tracking-widest">Powered by SSP</span>
              </div>
            )}
          </Link>
        </div>

        <div className="flex-1 p-3 overflow-y-auto space-y-5">
          {!collapsed && (
            <button
              type="button"
              onClick={onOpenCommand}
              className="w-full flex items-center justify-between h-9 px-3 rounded-xl bg-[#0b101e] border border-white/10 text-xs text-slate-400 hover:border-sky-400/40 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5" />
                Quick jump...
              </span>
              <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-[10px] font-mono text-slate-400">
                ⌘K
              </kbd>
            </button>
          )}

          <NavSection title="Outreach" defaultOpen={true} collapsed={collapsed}>
            {filteredNav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return collapsed ? (
                <SidebarTooltip key={item.name} content={item.name}>
                  <NavItem href={item.href} icon={item.icon} collapsed isActive={active} onNavigate={() => setMobileOpen(false)}>
                    {item.name}
                  </NavItem>
                </SidebarTooltip>
              ) : (
                <NavItem key={item.name} href={item.href} icon={item.icon} isActive={active} onNavigate={() => setMobileOpen(false)}>
                  {item.name}
                </NavItem>
              );
            })}
          </NavSection>

          <NavSection title="Workspace" defaultOpen={true} collapsed={collapsed}>
            {filteredSettingsNav.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return collapsed ? (
                <SidebarTooltip key={item.name} content={item.name}>
                  <NavItem href={item.href} icon={item.icon} collapsed isActive={active} onNavigate={() => setMobileOpen(false)}>
                    {item.name}
                  </NavItem>
                </SidebarTooltip>
              ) : (
                <NavItem key={item.name} href={item.href} icon={item.icon} isActive={active} onNavigate={() => setMobileOpen(false)}>
                  {item.name}
                </NavItem>
              );
            })}
          </NavSection>

          {isSystemOwner() && (
            <NavSection title="System Admin" defaultOpen={false} collapsed={collapsed}>
              {systemOwnerNav.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return collapsed ? (
                  <SidebarTooltip key={item.name} content={item.name}>
                    <NavItem href={item.href} icon={item.icon} collapsed isActive={active} onNavigate={() => setMobileOpen(false)}>
                      {item.name}
                    </NavItem>
                  </SidebarTooltip>
                ) : (
                  <NavItem key={item.name} href={item.href} icon={item.icon} isActive={active} onNavigate={() => setMobileOpen(false)}>
                    {item.name}
                  </NavItem>
                );
              })}
            </NavSection>
          )}
        </div>

        <div className="p-3 border-t border-white/10">
          <div className={cn("p-2.5 rounded-xl bg-[#101424]/90 border border-white/10", collapsed && "flex justify-center")}>
            {collapsed ? (
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                aria-label="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] flex items-center justify-center font-bold text-xs text-white flex-shrink-0">
                    {user?.full_name?.charAt(0) || "U"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{user?.full_name || "User"}</div>
                    <div className="text-[11px] font-mono text-slate-400 capitalize truncate">
                      {role?.replace(/_/g, " ") || "Team Member"}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLogoutConfirm(true)}
                  className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden md:flex absolute -right-3 top-20 w-6 h-6 rounded-full bg-[#121524] border border-white/15 items-center justify-center text-slate-300 hover:text-white hover:border-indigo-400/50 transition-all shadow-lg"
        >
          <ChevronRight className={cn("w-3.5 h-3.5 transition-transform duration-200", !collapsed && "rotate-180")} />
        </button>
      </aside>
    </>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sidebar-collapsed");
      if (saved) setCollapsed(JSON.parse(saved));
    } catch {}
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem("sidebar-collapsed", JSON.stringify(next));
    } catch {}
  };

  const segments = (pathname || "/app/dashboard").split("/").filter(Boolean);
  const activeLabel = segments[segments.length - 1]?.replace(/-/g, " ") || "Dashboard";

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        onOpenCommand={() => setCommandOpen(true)}
      />

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />

      <div className={cn("transition-[padding] duration-250 ease-out pl-0", collapsed ? "md:pl-20" : "md:pl-64")}>
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 border-b border-white/[0.07] bg-[#08080c]/88 backdrop-blur-2xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 pl-10 md:pl-0 text-xs sm:text-sm min-w-0">
            <span className="text-slate-500 font-mono hidden sm:inline">Outflo</span>
            <span className="text-slate-600 hidden sm:inline">/</span>
            <span className="font-display font-semibold text-white capitalize truncate">{activeLabel}</span>
          </div>

          <div className="flex items-center gap-2.5">
            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Install App
              </button>
            )}

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0f172a]/70 border border-white/10 text-xs text-slate-300 hover:text-white hover:border-sky-400/40 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>Command</span>
              <kbd className="font-mono text-[10px] text-slate-400">⌘K</kbd>
            </button>

            <NotificationCenter />
          </div>
        </header>

        <main className="p-4 sm:p-6 max-w-full overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
