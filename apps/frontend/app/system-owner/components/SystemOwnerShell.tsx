"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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
  ListOrdered,
  BarChart3,
  AlertTriangle,
  FileCode,
  Radio,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { useSystemOwnerAuth } from "@/app/hooks/useSystemOwnerAuth";
import { ConfirmModal } from "@/app/components/premium/modal";

type NavItem = {
  href?: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
};

const NAV: NavItem[] = [
  { href: "/system-owner/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/system-owner/health", label: "System Health", icon: HeartPulse },
  { href: "/system-owner/notifications", label: "Notifications", icon: Bell },
  { href: "/system-owner/plans", label: "Pricing Plans", icon: CreditCard },
  { href: "/system-owner/cms", label: "Landing Page", icon: FileText },
  { href: "/system-owner/payments", label: "Billing", icon: Wallet },
  { href: "/system-owner/smtp", label: "SMTP", icon: Mail },
  {
    label: "Email",
    icon: Zap,
    children: [
      { href: "/system-owner/email/queue", label: "Queue", icon: ListOrdered },
      { href: "/system-owner/email/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/system-owner/email/bounces", label: "Bounces", icon: AlertTriangle },
      { href: "/system-owner/email/templates", label: "Templates", icon: FileCode },
      { href: "/system-owner/email/triggers", label: "Triggers", icon: Radio },
    ],
  },
  { href: "/system-owner/ai-providers", label: "AI Providers", icon: Cpu },
  { href: "/system-owner/organizations", label: "Organizations", icon: Building2 },
];

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const [emailOpen, setEmailOpen] = useState(() => pathname?.startsWith("/system-owner/email") ?? false);

  return (
    <>
      {NAV.map((item) => {
        const Icon = item.icon;
        if (item.children) {
          const groupActive = pathname?.startsWith("/system-owner/email");
          return (
            <div key={item.label} className="space-y-1">
              <button
                type="button"
                onClick={() => setEmailOpen((o) => !o)}
                className={cn(
                  "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  groupActive
                    ? "bg-gradient-to-r from-[#2563eb]/20 to-[#059669]/15 text-sky-100 border border-sky-400/30"
                    : "text-slate-400 hover:text-white hover:bg-white/[0.045] border border-transparent"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", emailOpen && "rotate-180")} />
              </button>
              {emailOpen && (
                <div className="ml-3 pl-3 border-l border-white/10 space-y-0.5">
                  {item.children.map((child) => {
                    const ChildIcon = child.icon;
                    const active = pathname === child.href;
                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        onClick={onNavigate}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors",
                          active ? "text-sky-200 bg-sky-500/15" : "text-slate-400 hover:text-white hover:bg-white/5"
                        )}
                      >
                        <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                        {child.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }

        const active = pathname === item.href || pathname?.startsWith((item.href || "") + "/");
        return (
          <Link
            key={item.href}
            href={item.href!}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
              active
                ? "bg-gradient-to-r from-[#2563eb]/20 to-[#059669]/15 text-sky-100 border border-sky-400/30"
                : "text-slate-400 hover:text-white hover:bg-white/[0.045] border border-transparent"
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function SystemOwnerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user } = useSystemOwnerAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)] flex flex-col lg:flex-row">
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

      <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#080a12] shrink-0">
        <Link href="/system-owner/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2563eb] to-[#059669] flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display font-semibold text-white text-sm">Outflo • SSP</span>
        </Link>
        <button type="button" onClick={() => setMobileOpen(!mobileOpen)} className="p-2 text-slate-300" aria-label="Menu">
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      <aside
        className={cn(
          "fixed lg:sticky top-0 left-0 z-40 h-full lg:h-screen w-64 shrink-0 border-r border-white/[0.07] bg-[#060811]/95 backdrop-blur-2xl flex flex-col transition-transform duration-200",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="p-4 border-b border-white/[0.07] hidden lg:block">
          <Link href="/system-owner/dashboard" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] flex items-center justify-center shadow-[0_6px_20px_rgba(37,99,235,0.4)]">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-display font-bold text-white text-sm">Outflo</p>
              <p className="text-[10px] font-mono text-sky-300/80 uppercase tracking-wider">System Owner • SSP</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <NavLinks pathname={pathname || ""} onNavigate={() => setMobileOpen(false)} />
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          {user?.email && (
            <p className="text-xs font-mono text-slate-400 truncate px-2" title={user.email}>
              {user.email}
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowLogoutConfirm(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        />
      )}

      <main className="flex-1 min-w-0 w-full overflow-x-hidden">{children}</main>
    </div>
  );
}
