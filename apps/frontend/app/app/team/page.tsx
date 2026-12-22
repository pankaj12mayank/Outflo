"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Plus,
  Search,
  Mail,
  Shield,
  UserMinus,
  Settings,
  Check,
  X,
  RefreshCw,
  Crown,
  Loader2,
} from "lucide-react";
import { cn } from "@/app/lib/utils";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Badge } from "@/app/components/ui/badge";
import { Select } from "@/app/components/ui/select";
import { Card3D, AIStatusRibbon } from "@/app/components/global";
import {
  Modal,
  ModalHeader,
  ModalTitle,
  ModalContent,
  ModalFooter,
  ConfirmModal,
} from "@/app/components/premium/modal";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/app/components/ui/dropdown-menu";
import { useAuth } from "@/app/hooks/useAuth";
import { toast } from "@/app/components/toast";
import { Can } from "@/app/components/Can";
import { PageError, PageLoading } from "@/app/components/page-state";
import {
  useTeamMembers,
  useTeamInvitations,
  useInviteMember,
  useUpdateMemberRole,
  useRemoveMember,
  useCancelInvitation,
  useResendInvitation,
} from "@/app/hooks/use-team";

type TeamMemberRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  avatar: string;
  joinedAt: string;
  lastActive: string | null;
};

type InviteRow = {
  id: string;
  email: string;
  role: string;
  sentAt: string;
};

function normalizeTeamRole(role?: string): string {
  if (role === "member" || role === "admin") {
    return role === "member" ? "team_member" : "organization_admin";
  }
  return role || "team_member";
}

function mapMember(row: Record<string, unknown>): TeamMemberRow {
  const email = String(row.email || "");
  const name = String(row.full_name || email.split("@")[0] || "Unknown");
  const parts = name.split(" ").filter(Boolean);
  const avatar = parts.map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "?";
  return {
    id: String(row.id),
    name,
    email,
    role: normalizeTeamRole(String(row.role || "")),
    status: row.is_active === false ? "inactive" : "active",
    avatar,
    joinedAt: String(row.created_at || "").slice(0, 10),
    lastActive: row.updated_at ? String(row.updated_at).slice(0, 10) : null,
  };
}

function mapInvite(row: Record<string, unknown>): InviteRow {
  return {
    id: String(row.id),
    email: String(row.email || ""),
    role: normalizeTeamRole(String(row.role || "")),
    sentAt: String(row.created_at || "").slice(0, 10),
  };
}

const roleColors: Record<string, string> = {
  organization_admin: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  team_member: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};

const ROLE_FILTER_OPTIONS = [
  { id: "all", label: "All Members" },
  { id: "organization_admin", label: "Admins" },
  { id: "team_member", label: "Members" },
];

export default function TeamPage() {
  const { user } = useAuth();
  const { data: membersData, isLoading, isError, error, refetch } = useTeamMembers();
  const { data: invitesData, refetch: refetchInvites } = useTeamInvitations();
  const inviteMember = useInviteMember();
  const updateMemberRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const cancelInvitation = useCancelInvitation();
  const resendInvitation = useResendInvitation();

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("team_member");
  const [removeTarget, setRemoveTarget] = useState<TeamMemberRow | null>(null);

  const members: TeamMemberRow[] = (Array.isArray(membersData) ? membersData : []).map((row) =>
    mapMember(row as Record<string, unknown>)
  );
  const pendingInvitesList: InviteRow[] = (Array.isArray(invitesData) ? invitesData : []).map((row) =>
    mapInvite(row as Record<string, unknown>)
  );

  if (isLoading && members.length === 0) {
    return <PageLoading label="Loading team..." />;
  }

  const filteredMembers = members.filter((member) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      member.name.toLowerCase().includes(q) || member.email.toLowerCase().includes(q);
    const matchesRole = roleFilter === "all" || member.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes("@")) {
      toast.error("Invalid email", "Please enter a valid email address");
      return;
    }
    const email = inviteEmail.trim();
    inviteMember.mutate(
      { email, role: inviteRole },
      {
        onSuccess: (data: any) => {
          setInviteEmail("");
          setInviteRole("team_member");
          setShowInviteModal(false);
          if (data?.temporary_password) {
            toast.success(
              "Team member added",
              `${email} can log in with password: ${data.temporary_password}`
            );
          } else {
            toast.invite(email);
          }
          refetchInvites();
          refetch();
        },
        onError: (err: unknown) => {
          const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
          toast.error("Invite failed", detail || "Could not send invitation");
        },
      }
    );
  };

  const handleResendInvite = (inviteId: string, email: string) => {
    resendInvitation.mutate(inviteId, {
      onSuccess: () => toast.invite(email),
      onError: () => toast.error("Resend failed"),
    });
  };

  const handleDeleteInvite = (inviteId: string, email: string) => {
    cancelInvitation.mutate(inviteId, {
      onSuccess: () => toast.info("Invitation cancelled", email),
      onError: () => toast.error("Cancel failed"),
    });
  };

  const handleUpdateRole = (memberId: string, newRole: string) => {
    updateMemberRole.mutate(
      { id: memberId, role: newRole },
      {
        onSuccess: () => {
          toast.success(
            "Role updated",
            `Member role changed to ${newRole === "organization_admin" ? "Admin" : "Member"}`
          );
        },
        onError: () => toast.error("Failed to update role"),
      }
    );
  };

  const confirmRemoveMember = () => {
    if (!removeTarget) return;
    const member = removeTarget;
    setRemoveTarget(null);
    removeMember.mutate(member.id, {
      onSuccess: () => toast.delete(member.name),
      onError: () => toast.error("Failed to remove member"),
    });
  };

  const activeCount = members.filter((m) => m.status === "active").length;

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      <ConfirmModal
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemoveMember}
        title="Remove Team Member?"
        description={
          removeTarget
            ? `Remove ${removeTarget.name} (${removeTarget.email}) from your workspace?`
            : ""
        }
        confirmText="Remove Member"
        variant="danger"
      />

      <Modal isOpen={showInviteModal} onClose={() => setShowInviteModal(false)} size="md">
        <form onSubmit={handleInvite}>
          <ModalHeader>
            <ModalTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-sky-400" />
              Invite Team Member
            </ModalTitle>
          </ModalHeader>
          <ModalContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Email Address
              </label>
              <Input
                type="email"
                placeholder="colleague@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Role
              </label>
              <Select
                value={inviteRole}
                onValueChange={setInviteRole}
                options={[
                  { value: "team_member", label: "Member — Can manage leads & campaigns" },
                  { value: "organization_admin", label: "Admin — Full access except billing" },
                ]}
              />
            </div>
          </ModalContent>
          <ModalFooter>
            <Button type="button" variant="outline" onClick={() => setShowInviteModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="gap-2" disabled={inviteMember.isPending}>
              {inviteMember.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              Send Invite
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {isError && (
        <PageError
          message={(error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Could not load team."}
          onRetry={() => refetch()}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight mb-1">Team</h1>
          <p className="text-sm text-slate-400">Manage workspace collaborators, role permissions, and invitations</p>
        </div>
        <Can permission="teams:create">
          <Button className="gap-2" onClick={() => setShowInviteModal(true)} data-testid="team-invite-btn">
            <Plus className="w-4 h-4" />
            Invite Member
          </Button>
        </Can>
      </div>

      <AIStatusRibbon compact />

      {/* 3D Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <Card3D className="p-6" glowColor="blue" hoverEffect="tilt">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-500/25 flex items-center justify-center">
                <Users className="w-6 h-6 text-sky-400" />
              </div>
              <div className="text-3xl font-display font-bold tabular-nums text-white">{members.length}</div>
            </div>
            <div className="text-slate-400 text-sm">Total Team Members</div>
          </Card3D>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
          <Card3D className="p-6" glowColor="emerald" hoverEffect="tilt">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
                <Check className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="text-3xl font-display font-bold tabular-nums text-white">{activeCount}</div>
            </div>
            <div className="text-slate-400 text-sm">Active Members</div>
          </Card3D>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <Card3D className="p-6" glowColor="amber" hoverEffect="tilt">
            <div className="flex items-center gap-4 mb-3">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
                <Mail className="w-6 h-6 text-amber-400" />
              </div>
              <div className="text-3xl font-display font-bold tabular-nums text-white">{pendingInvitesList.length}</div>
            </div>
            <div className="text-slate-400 text-sm">Pending Invites</div>
          </Card3D>
        </motion.div>
      </div>

      {/* Pending Invitations */}
      <AnimatePresence>
        {pendingInvitesList.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <Card3D className="p-5 border-amber-500/20" glowColor="amber" hoverEffect="lift">
              <h2 className="text-base font-display font-bold mb-4 flex items-center gap-2 text-white">
                <Mail className="w-5 h-5 text-amber-400" />
                Pending Invitations
              </h2>
              <div className="space-y-2.5">
                {pendingInvitesList.map((invite) => (
                  <div
                    key={invite.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/30 to-orange-500/20 border border-amber-500/30 flex items-center justify-center font-bold text-sm text-amber-300">
                        {invite.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-white">{invite.email}</div>
                        <div className="text-xs font-mono text-slate-400">Invited {invite.sentAt}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Badge className={cn("capitalize", roleColors[invite.role] || roleColors.team_member)}>
                        {invite.role === "organization_admin" ? "Admin" : "Member"}
                      </Badge>
                      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => handleResendInvite(invite.id, invite.email)}>
                        <RefreshCw className="w-3.5 h-3.5" />
                        Resend
                      </Button>
                      <Button variant="ghost" size="icon-sm" className="text-rose-400 hover:bg-rose-500/10" onClick={() => handleDeleteInvite(invite.id, invite.email)}>
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card3D>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter Row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search team members..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {ROLE_FILTER_OPTIONS.map((opt) => {
            const isActive = roleFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all border",
                  isActive
                    ? "bg-gradient-to-r from-blue-600/20 to-emerald-600/15 text-sky-300 border-sky-500/35"
                    : "text-slate-400 border-transparent hover:text-white hover:bg-white/[0.04]"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Team Members Directory */}
      <div className="glass-obsidian rounded-[20px] overflow-hidden">
        <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
          <h2 className="font-display font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            Team Directory
          </h2>
          <span className="text-xs font-mono text-slate-400">{filteredMembers.length} member(s)</span>
        </div>
        <div className="divide-y divide-white/[0.05]">
          <AnimatePresence mode="popLayout">
            {filteredMembers.map((member, i) => (
              <motion.div
                key={member.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ delay: i * 0.03 }}
                className="p-4 flex flex-wrap sm:flex-nowrap items-center gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-md shadow-sky-500/15">
                  {member.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white truncate">{member.name}</span>
                    {member.role === "organization_admin" && (
                      <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-slate-400 truncate">{member.email}</div>
                </div>
                <Badge className={cn("capitalize whitespace-nowrap", roleColors[member.role] || roleColors.team_member)}>
                  {member.role === "organization_admin" ? "Admin" : "Member"}
                </Badge>
                <div className="text-right whitespace-nowrap hidden sm:block">
                  <div className={cn("text-xs font-medium", member.status === "active" ? "text-emerald-400" : "text-slate-400")}>
                    {member.status === "active" ? "Active" : "Pending"}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {member.lastActive ? `Active ${member.lastActive}` : `Joined ${member.joinedAt}`}
                  </div>
                </div>
                <div className="flex items-center gap-1 whitespace-nowrap">
                  {member.role !== "organization_admin" && user?.role === "organization_admin" && (
                    <>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label={`Manage ${member.name}`}>
                            <Settings className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={6}>
                          <DropdownMenuItem onSelect={() => handleUpdateRole(member.id, "organization_admin")}>
                            <Crown className="w-4 h-4 text-amber-400" />
                            Make Admin
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => handleUpdateRole(member.id, "team_member")}>
                            <Users className="w-4 h-4 text-sky-400" />
                            Make Member
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem destructive onSelect={() => setRemoveTarget(member)}>
                            <UserMinus className="w-4 h-4" />
                            Remove Member
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${member.name}`}
                        className="text-rose-400 hover:bg-rose-500/10"
                        onClick={() => setRemoveTarget(member)}
                      >
                        <UserMinus className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredMembers.length === 0 && (
            <div className="p-10 text-center text-slate-500">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium text-slate-300">No matching members</p>
              <p className="text-xs mt-1">Adjust your search query or invite a new colleague.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
