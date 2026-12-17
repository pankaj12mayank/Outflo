"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import api from "@/app/lib/api";
import { toast } from "@/app/components/toast";
import { SoPageLayout } from "@/app/system-owner/components/SoPageLayout";
import {
  SoBadge,
  SoButton,
  SoCard,
  SoEmptyState,
  SoSpinner,
  SoStatCard,
  soButtonClass,
  soTableHeadClass,
  soTableRowClass,
  statusTone,
} from "@/app/system-owner/components/so-ui";
import { cn } from "@/app/lib/utils";
import { getAuthHeaders } from "@/app/lib/auth";
import {
  Building2,
  CalendarClock,
  CreditCard,
  Layers,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";

type Member = {
  user_id: string;
  email: string;
  full_name?: string;
  role?: string;
  is_active?: boolean;
};

type OrgDetail = {
  id: string;
  name: string;
  slug?: string;
  is_active?: boolean;
  members?: Member[];
  subscription?: {
    plan_name?: string;
    status?: string;
    current_period_end?: string;
    team_limit?: number;
    billing_cycle?: string;
  };
};

export default function OrganizationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [org, setOrg] = useState<OrgDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/v1/organizations/${id}`, { headers: getAuthHeaders() });
      setOrg(res.data);
    } catch {
      toast.error("Organization not found");
      router.push("/system-owner/organizations");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) load();
  }, [id]);

  const toggleMember = async (userId: string, isActive: boolean) => {
    setUpdatingId(userId);
    try {
      await api.patch(
        `/api/v1/organizations/${id}/members/${userId}/status`,
        { is_active: isActive },
        { headers: getAuthHeaders() }
      );
      toast.success(isActive ? "User activated" : "User deactivated", "Access updated");
      await load();
    } catch {
      toast.error("Could not update user");
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading || !org) {
    return (
      <SoPageLayout
        title="Organization"
        icon={Building2}
        backHref="/system-owner/organizations"
        backLabel="All organizations"
      >
        <SoSpinner label="Loading organization" />
      </SoPageLayout>
    );
  }

  const sub = org.subscription;
  const members = org.members || [];
  const activeMembers = members.filter((m) => m.is_active !== false).length;

  return (
    <SoPageLayout
      title={org.name}
      icon={Building2}
      backHref="/system-owner/organizations"
      backLabel="All organizations"
      description={
        org.slug
          ? `Workspace @${org.slug} · plan, subscription and team access`
          : "Workspace subscription and team access"
      }
      actions={
        <SoButton variant="secondary" onClick={load}>
          Refresh
        </SoButton>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SoStatCard
          label="Current plan"
          value={sub?.plan_name || "Free"}
          hint={sub?.billing_cycle ? `${sub.billing_cycle} billing` : "No billing cycle"}
          icon={Layers}
          tone="sky"
        />
        <SoStatCard
          label="Subscription status"
          value={
            <SoBadge tone={statusTone(sub?.status || (org.is_active ? "active" : "inactive"))} dot>
              {sub?.status || (org.is_active ? "active" : "inactive")}
            </SoBadge>
          }
          hint={org.is_active === false ? "Organization suspended" : "Organization enabled"}
          icon={CreditCard}
          tone="emerald"
        />
        <SoStatCard
          label="Renews / expires"
          value={
            <span className="text-base font-semibold">
              {sub?.current_period_end
                ? new Date(sub.current_period_end).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                : "—"}
            </span>
          }
          hint={sub?.current_period_end ? new Date(sub.current_period_end).toLocaleTimeString() : "No active subscription"}
          icon={CalendarClock}
          tone="violet"
        />
        <SoStatCard
          label="Team"
          value={`${members.length}${sub?.team_limit ? ` / ${sub.team_limit}` : ""}`}
          hint={`${activeMembers} active member${activeMembers === 1 ? "" : "s"}`}
          icon={Users}
          tone="amber"
        />
      </div>

      <SoCard padded={false} className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Team members</h2>
              <p className="text-xs text-slate-500">Control who can access this workspace</p>
            </div>
          </div>
          <SoBadge tone="slate">{members.length} total</SoBadge>
        </div>

        {members.length === 0 ? (
          <div className="p-5">
            <SoEmptyState
              icon={Users}
              title="No team members"
              description="Members will appear here when users are added to this organization."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className={soTableHeadClass}>
                <tr>
                  <th className="px-5 py-3 font-semibold">Member</th>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Access</th>
                  <th className="px-5 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const active = m.is_active !== false;
                  return (
                    <tr key={m.user_id} className={cn(soTableRowClass, "last:border-0")}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-xs font-bold text-white">
                            {(m.full_name || m.email).charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{m.full_name || "—"}</div>
                            <div className="truncate text-xs text-slate-500">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <SoBadge tone={m.role === "organization_admin" ? "violet" : "slate"}>
                          {(m.role || "member").replace(/_/g, " ")}
                        </SoBadge>
                      </td>
                      <td className="px-5 py-4">
                        <SoBadge tone={active ? "emerald" : "rose"} dot>
                          {active ? "Active" : "Blocked"}
                        </SoBadge>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => toggleMember(m.user_id, !active)}
                          disabled={updatingId === m.user_id}
                          className={cn(
                            soButtonClass(active ? "dangerGhost" : "secondary", "sm"),
                            "ml-auto"
                          )}
                        >
                          {active ? (
                            <>
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Activate
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SoCard>
    </SoPageLayout>
  );
}
