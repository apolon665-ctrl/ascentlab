"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  Crown,
  Loader2,
  Search,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import type { CustomTitle, UserProfile } from "@/lib/types";
import { CustomTitleBadge } from "@/components/CustomTitleBadge";
import { UserAvatar } from "@/components/UserAvatar";
import { isSubscriptionActive } from "@/hooks/useEntitlements";
import { formatRelativeTime } from "./adminUtils";

interface StudentsTabProps {
  users: UserProfile[];
  customTitles: Record<string, CustomTitle>;
  hasMoreUsers: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onInspectStudent: (student: UserProfile) => void;
}

type RoleFilter =
  | "all"
  | "owner"
  | "admin"
  | "student"
  | "pro"
  | "vip"
  | "suspended";

export function StudentsTab({
  users,
  customTitles,
  hasMoreUsers,
  isLoadingMore,
  onLoadMore,
  onInspectStudent,
}: StudentsTabProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<RoleFilter>("all");
  const [listNowMs] = useState<number>(() => Date.now());

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filter === "owner" && u.role !== "owner") return false;
      if (filter === "admin" && u.role !== "admin") return false;
      if (filter === "student" && u.role !== "student") return false;
      if (filter === "pro" && !isSubscriptionActive(u.plan, u.planExpiresAt, listNowMs)) {
        return false;
      }
      if (filter === "vip" && !u.isVIP) return false;
      if (filter === "suspended" && !u.isSuspended) return false;

      if (!q) return true;
      const customLabel = customTitles[u.uid]?.label?.toLowerCase() ?? "";
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.studyLevel.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        customLabel.includes(q)
      );
    });
  }, [customTitles, filter, listNowMs, searchQuery, users]);

  const filterChips: Array<{ id: RoleFilter; label: string }> = [
    { id: "all", label: `All (${users.length})` },
    {
      id: "student",
      label: `Students (${users.filter((u) => u.role === "student").length})`,
    },
    {
      id: "pro",
      label: `Pro (${users.filter((u) => isSubscriptionActive(u.plan, u.planExpiresAt, listNowMs)).length})`,
    },
    {
      id: "admin",
      label: `Admins (${users.filter((u) => u.role === "admin").length})`,
    },
    {
      id: "owner",
      label: `Owner (${users.filter((u) => u.role === "owner").length})`,
    },
    {
      id: "vip",
      label: `VIP (${users.filter((u) => u.isVIP).length})`,
    },
    {
      id: "suspended",
      label: `Suspended (${users.filter((u) => u.isSuspended).length})`,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#130D20] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, level, or UID..."
            aria-label="Search students"
            className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-3 pl-9 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                filter === chip.id
                  ? "border-purple-400/35 bg-[#1E1633] text-[#F8FAFC]"
                  : "border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20]">
        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="mb-2 h-6 w-6 text-[#64748B]" aria-hidden="true" />
            <p className="text-sm font-medium text-[#CBD5E1]">
              No matching accounts found
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Try clearing your search or switching the role filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#151123] text-[11px] uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Sessions
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Avg / Best
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">Streak</th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Last Active
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Inspect
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredUsers.map((u) => (
                  <tr
                    key={u.uid}
                    onClick={() => onInspectStudent(u)}
                    className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={u.displayName}
                          email={u.email}
                          photoURL={u.photoURL}
                          size={32}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate font-semibold text-[#F8FAFC]">
                              {u.displayName}
                            </p>
                            {customTitles[u.uid] && (
                              <CustomTitleBadge
                                title={customTitles[u.uid]}
                                size="xs"
                              />
                            )}
                            {isSubscriptionActive(
                              u.plan,
                              u.planExpiresAt,
                              listNowMs,
                            ) && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-[#7C3AED]/45 bg-gradient-to-r from-[#7C3AED]/25 to-[#D946EF]/25 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                                PRO
                              </span>
                            )}
                            {u.isVIP && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#D946EF]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                                <Sparkles
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                                VIP
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-[#94A3B8]">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          u.role === "owner"
                            ? "border-amber-400/35 bg-amber-400/15 text-amber-200"
                            : u.role === "admin"
                              ? "border-purple-400/35 bg-purple-500/20 text-purple-200"
                              : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1]"
                        }`}
                      >
                        {u.role === "owner" && (
                          <Crown className="h-3 w-3" aria-hidden="true" />
                        )}
                        {u.role === "admin" && (
                          <Shield className="h-3 w-3" aria-hidden="true" />
                        )}
                        {u.role}
                      </span>
                    </td>

                    <td className="px-3 py-3">
                      {u.isSuspended ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/12 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          Active
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-[#F8FAFC]">
                      {u.totalSessions}
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      <span className="text-[#C4B5FD]">
                        {u.averageClarityScore}
                      </span>
                      <span className="text-[#64748B]"> / </span>
                      <span className="text-emerald-300">
                        {u.bestClarityScore}
                      </span>
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-amber-300">
                      {u.streakDays}d
                    </td>

                    <td className="px-3 py-3 text-right font-mono text-[11px] text-[#94A3B8]">
                      {formatRelativeTime(u.lastActiveAt)}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectStudent(u);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-[11px] font-semibold text-[#C4B5FD] transition-colors hover:border-purple-400/35 hover:text-white"
                      >
                        <span>Inspect</span>
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMoreUsers && (
          <div className="border-t border-white/[0.08] p-3 text-center">
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-1.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white disabled:opacity-50"
            >
              {isLoadingMore && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Load More Students</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
