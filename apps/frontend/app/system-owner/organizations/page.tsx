"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import api from "@/app/lib/api";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoEmptyState,
  SoErrorBanner,
  SoInput,
  SoModal,
  SoSpinner,
  SoStatCard,
  soButtonClass,
  soTableHeadClass,
  soTableRowClass,
  soInputClass,
} from "@/app/system-owner/components/so-ui";
import { cn } from "@/app/lib/utils";
import {
  Building2,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { SYSTEM_OWNER_EMAIL } from "@/app/lib/auth-constants";
import { ConfirmModal } from "@/app/components/premium/modal";

type Org = {
  id: string;
  name: string;
  slug?: string;
  status?: string;
  plan?: string;
  is_active?: boolean;
  member_count?: number;
  created_at?: string;
  admin?: { email?: string; full_name?: string; is_active?: boolean; role?: string } | null;
  subscription?: {
    plan?: string;
    plan_name?: string;
    status?: string;
    current_period_end?: string;
  };
  members?: Array<{ email: string; full_name?: string; role?: string; is_active?: boolean }>;
};

const SYSTEM_OWNER_EMAIL_LOWER = SYSTEM_OWNER_EMAIL.toLowerCase();

function isSystemOwnerEmail(email?: string): boolean {
  return email?.toLowerCase().trim() === SYSTEM_OWNER_EMAIL_LOWER;
}

function planName(org: Org): string {
  return org.subscription?.plan_name || org.subscription?.plan || org.plan || "Free";
}

export default function SystemOwnerOrganizationsPage() {
  const [organizations, setOrganizations] = useState<Org[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Org | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [search, setSearch] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/api/v1/organizations", {
        params: { page: 1, page_size: 100 },
      });

      const raw = res.data?.organizations ?? res.data?.data ?? (Array.isArray(res.data) ? res.data : []);
      let orgs: Org[] = raw.map((org: Org & { _id?: string }) => ({
        ...org,
        id: org.id || (org as { _id?: string })._id || "",
      }));

      orgs = orgs.map((org) => {
        const filteredMembers = (org.members || []).filter((m) => !isSystemOwnerEmail(m.email));
        const regularAdmins = filteredMembers.filter((m) => m.role === "organization_admin");
        return {
          ...org,
          members: filteredMembers,
          member_count: org.member_count ?? filteredMembers.length,
          admin: org.admin && !isSystemOwnerEmail(org.admin.email) ? org.admin : regularAdmins[0] || null,
        };
      });

      setOrganizations(orgs.filter((o) => o.id));
    } catch (err: unknown) {
      console.error("Organizations load error:", err);
      const ax = err as { response?: { status?: number; data?: { detail?: string } } };
      if (ax.response?.status === 401 || ax.response?.status === 403) {
        setError("Access denied — log out and sign in again as system owner (admin@outflo.com).");
      } else {
        setError("Failed to load organizations.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter((org) => {
      const haystack = [
        org.name,
        org.slug,
        org.admin?.email,
        org.admin?.full_name,
        planName(org),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [organizations, search]);

  const activeCount = organizations.filter((o) => o.is_active !== false).length;
  const totalMembers = organizations.reduce((sum, o) => sum + (o.member_count ?? 0), 0);

  const executeDeleteOrg = async () => {
    if (!selected) return;
    setConfirmDeleteOpen(false);
    setDeleting(true);
    try {
      await api.delete(`/api/v1/organizations/${selected.id}`);
      setSelected(null);
      await load();
    } catch {
      setError("Failed to delete organization.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SoPageLayout
      title="Organizations"
      icon={Building2}
      description="Review every workspace, its admin, plan and team size. Select an organization to inspect members or manage access."
      actions={
        <SoButton variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          Refresh
        </SoButton>
      }
    >
      {error && <SoErrorBanner message={error} onRetry={load} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SoStatCard label="Total organizations" value={organizations.length} icon={Building2} tone="sky" />
        <SoStatCard label="Active" value={activeCount} hint="Workspaces currently enabled" icon={ShieldCheck} tone="emerald" />
        <SoStatCard label="Team members" value={totalMembers} hint="Across all organizations" icon={Users} tone="violet" />
      </div>

      {loading ? (
        <SoSpinner label="Loading organizations" />
      ) : organizations.length === 0 && !error ? (
        <SoEmptyState
          icon={Building2}
          title="No organizations yet"
          description="Organizations appear here when users register. You can also purge legacy CRM demo data from System Health."
        />
      ) : (
        <SoCard padded={false} className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-white/[0.07] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search organizations, admins..."
                className={cn(soInputClass, "pl-10")}
              />
            </div>
            <p className="text-xs text-slate-500">
              Showing <span className="font-mono text-slate-300">{filtered.length}</span> of{" "}
              <span className="font-mono text-slate-300">{organizations.length}</span> organizations
            </p>
          </div>

          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-400">No organizations match “{search}”.</p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className={soTableHeadClass}>
                  <tr>
                    <th className="px-5 py-3 font-semibold">Organization</th>
                    <th className="px-5 py-3 font-semibold">Admin</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Plan</th>
                    <th className="px-5 py-3 text-right font-semibold">Team</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((org) => (
                    <tr
                      key={org.id}
                      className={cn(soTableRowClass, "cursor-pointer last:border-0")}
                      onClick={() => setSelected(org)}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] font-display text-xs font-bold text-sky-300">
                            {org.name.charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{org.name}</div>
                            {org.slug && <div className="truncate font-mono text-[11px] text-slate-500">{org.slug}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {org.admin ? (
                          <div className="min-w-0">
                            <div className="truncate text-slate-200">{org.admin.full_name || org.admin.email}</div>
                            <div className="truncate text-xs text-slate-500">{org.admin.email}</div>
                          </div>
                        ) : (
                          <span className="text-slate-500">No admin</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {org.is_active === false ? (
                          <SoBadge tone="rose">
                            <UserX className="h-3 w-3" />
                            Suspended
                          </SoBadge>
                        ) : (
                          <SoBadge tone="emerald">
                            <UserCheck className="h-3 w-3" />
                            Active
                          </SoBadge>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <SoBadge tone={planName(org) === "Free" ? "slate" : "sky"}>{planName(org)}</SoBadge>
                      </td>
                      <td className="px-5 py-4 text-right font-mono text-slate-300">
                        {org.member_count ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SoCard>
      )}

      <SoModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || "Organization"}
        description="Workspace details and administrative actions"
        size="md"
        footer={
          <>
            <SoButton variant="secondary" onClick={() => setSelected(null)}>
              Close
            </SoButton>
            {selected && (
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(true);
                }}
                disabled={deleting}
                className={soButtonClass("danger")}
              >
                <Trash2 className="h-4 w-4" />
                {deleting ? "Deleting…" : "Delete"}
              </button>
            )}
            {selected && (
              <Link
                href={`/system-owner/organizations/${selected.id}`}
                className={soButtonClass("primary")}
              >
                <ExternalLink className="h-4 w-4" />
                Open details
              </Link>
            )}
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563eb] to-[#059669] font-display text-base font-bold text-white">
                {selected.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display font-semibold text-white">{selected.name}</p>
                <p className="truncate font-mono text-[11px] text-slate-500">{selected.id}</p>
              </div>
            </div>

            <dl className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07]">
              {[
                { label: "Status", value: selected.is_active === false ? "Suspended" : "Active" },
                { label: "Plan", value: planName(selected) },
                { label: "Admin", value: selected.admin?.email || "—" },
                { label: "Members", value: String(selected.member_count ?? 0) },
                { label: "Slug", value: selected.slug || "—" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 px-4 py-3">
                  <dt className="text-xs font-mono uppercase tracking-wider text-slate-500">{row.label}</dt>
                  <dd className="truncate text-right text-sm text-slate-200">{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="flex items-start gap-2.5 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3.5 py-3 text-xs leading-relaxed text-rose-200/80">
              <Trash2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              Deleting an organization permanently removes its CRM data and members. This action cannot be undone.
            </div>
          </div>
        )}
      </SoModal>

      <ConfirmModal
        isOpen={confirmDeleteOpen && Boolean(selected)}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={executeDeleteOrg}
        title="Delete Organization?"
        description={selected ? `Permanently delete "${selected.name}" and all its CRM data? This cannot be undone.` : ""}
        confirmText="Delete Organization"
        variant="danger"
        isLoading={deleting}
      />
    </SoPageLayout>
  );
}
