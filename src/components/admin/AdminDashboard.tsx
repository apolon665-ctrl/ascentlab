"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import {
  Activity,
  Crown,
  DollarSign,
  RefreshCw,
  ScrollText,
  Shield,
  Sliders,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import {
  fetchActivityLogsForAdmin,
  fetchAdminAuditLogsForAdmin,
  fetchAllPaymentsForOwner,
  fetchCustomTitlesForAdmin,
  fetchErrorLogsForAdmin,
  fetchPromoCodesForOwner,
  fetchUsersPageForAdmin,
  subscribeActivityLogsForAdmin,
  type AdminActor,
} from "@/lib/db";
import type {
  ActivityEventRecord,
  AdminAuditLogRecord,
  CustomTitle,
  ErrorLogRecord,
  PaymentRecord,
  PromoCodeRecord,
  UserProfile,
} from "@/lib/types";
import { AscentLabIcon } from "@/components/AscentLabIcon";
import { CardSkeleton } from "@/components/Skeleton";
import { HealthAuditTab } from "./HealthAuditTab";
import { OverviewTab } from "./OverviewTab";
import { RevenueProTab } from "./RevenueProTab";
import { StudentInspectorDrawer } from "./StudentInspectorDrawer";
import { StudentsTab } from "./StudentsTab";
import { WebsiteControlsTab } from "./WebsiteControlsTab";

type AdminTabId = "overview" | "students" | "controls" | "revenue" | "health";

export function AdminDashboard() {
  const { user, role, systemConfig } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTabId>("overview");
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userCursor, setUserCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [isLoadingMoreUsers, setIsLoadingMoreUsers] = useState(false);

  const [activityLogs, setActivityLogs] = useState<ActivityEventRecord[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorLogRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [customTitles, setCustomTitles] = useState<Record<string, CustomTitle>>(
    {},
  );

  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLivePaused, setIsLivePaused] = useState(false);
  const [inspectedUser, setInspectedUser] = useState<UserProfile | null>(null);

  const actor = useMemo<AdminActor>(
    () => ({
      uid: user?.uid ?? "",
      email: user?.email ?? "",
      role: role === "owner" ? "owner" : "admin",
    }),
    [role, user?.email, user?.uid],
  );

  const loadCoreData = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setIsRefreshing(true);
      try {
        const isOwner = role === "owner";
        const [
          usersPage,
          fetchedActivity,
          fetchedErrors,
          fetchedAudits,
          fetchedPayments,
          fetchedPromos,
          fetchedTitles,
        ] = await Promise.all([
          fetchUsersPageForAdmin(25, null),
          fetchActivityLogsForAdmin(80),
          fetchErrorLogsForAdmin(60),
          fetchAdminAuditLogsForAdmin(80),
          isOwner ? fetchAllPaymentsForOwner(100) : Promise.resolve([]),
          isOwner ? fetchPromoCodesForOwner(60) : Promise.resolve([]),
          fetchCustomTitlesForAdmin(),
        ]);
        setUsers(usersPage.users);
        setUserCursor(usersPage.lastCursor);
        setHasMoreUsers(usersPage.hasMore);
        setActivityLogs(fetchedActivity);
        setErrorLogs(fetchedErrors);
        setAuditLogs(fetchedAudits);
        setPayments(fetchedPayments);
        setPromoCodes(fetchedPromos);
        setCustomTitles(fetchedTitles);
      } catch (err) {
        console.error("[AdminDashboard] Failed loading Firestore data:", err);
        showToast(
          "Could not load admin analytics. Verify firestore.rules are published.",
          "error",
        );
      } finally {
        setIsLoadingInitial(false);
        setIsRefreshing(false);
      }
    },
    [role, showToast],
  );

  useEffect(() => {
    let active = true;
    const isOwner = role === "owner";
    void Promise.all([
      fetchUsersPageForAdmin(25, null),
      fetchActivityLogsForAdmin(80),
      fetchErrorLogsForAdmin(60),
      fetchAdminAuditLogsForAdmin(80),
      isOwner ? fetchAllPaymentsForOwner(100) : Promise.resolve([]),
      isOwner ? fetchPromoCodesForOwner(60) : Promise.resolve([]),
      fetchCustomTitlesForAdmin(),
    ])
      .then(
        ([
          usersPage,
          fetchedActivity,
          fetchedErrors,
          fetchedAudits,
          fetchedPayments,
          fetchedPromos,
          fetchedTitles,
        ]) => {
          if (!active) return;
          setUsers(usersPage.users);
          setUserCursor(usersPage.lastCursor);
          setHasMoreUsers(usersPage.hasMore);
          setActivityLogs(fetchedActivity);
          setErrorLogs(fetchedErrors);
          setAuditLogs(fetchedAudits);
          setPayments(fetchedPayments);
          setPromoCodes(fetchedPromos);
          setCustomTitles(fetchedTitles);
        },
      )
      .catch((err) => {
        if (!active) return;
        console.error("[AdminDashboard] Failed loading Firestore data:", err);
        showToast(
          "Could not load admin analytics. Verify firestore.rules are published.",
          "error",
        );
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [role, showToast]);

  // Lightweight live listener ONLY while viewing Tab 1 (Overview) and unpaused
  useEffect(() => {
    if (activeTab !== "overview" || isLivePaused) return;
    const unsubscribe = subscribeActivityLogsForAdmin(
      50,
      (events) => setActivityLogs(events),
      () => {
        // Keep previously loaded logs on transient listener errors
      },
    );
    return () => unsubscribe();
  }, [activeTab, isLivePaused]);

  const handleLoadMoreUsers = async () => {
    if (!hasMoreUsers || isLoadingMoreUsers || !userCursor) return;
    setIsLoadingMoreUsers(true);
    try {
      const nextPage = await fetchUsersPageForAdmin(25, userCursor);
      setUsers((prev) => {
        const seen = new Set(prev.map((u) => u.uid));
        return [
          ...prev,
          ...nextPage.users.filter((u) => !seen.has(u.uid)),
        ];
      });
      setUserCursor(nextPage.lastCursor);
      setHasMoreUsers(nextPage.hasMore);
    } catch {
      showToast("Could not load more students.", "error");
    } finally {
      setIsLoadingMoreUsers(false);
    }
  };

  const handleRefreshAudits = useCallback(() => {
    void fetchAdminAuditLogsForAdmin(80)
      .then((logs) => setAuditLogs(logs))
      .catch(() => {});
  }, []);

  const handleUserUpdated = useCallback((updated: UserProfile) => {
    setUsers((prev) =>
      prev.map((u) => (u.uid === updated.uid ? updated : u)),
    );
    setInspectedUser((prev) =>
      prev && prev.uid === updated.uid ? updated : prev,
    );
  }, []);

  const handleCustomTitleUpdated = useCallback(
    (uid: string, nextTitle: CustomTitle | null) => {
      setCustomTitles((prev) => {
        const copy = { ...prev };
        if (nextTitle) {
          copy[uid] = nextTitle;
        } else {
          delete copy[uid];
        }
        return copy;
      });
    },
    [],
  );

  const handleSelectUserByUid = useCallback(
    (uid: string) => {
      const found = users.find((u) => u.uid === uid);
      if (found) {
        setInspectedUser(found);
      } else {
        setActiveTab("students");
        showToast("Switched to Students tab to locate this user.", "info");
      }
    },
    [showToast, users],
  );

  const tabs: Array<{
    id: AdminTabId;
    label: string;
    icon: typeof Activity;
    count?: number;
  }> = [
    { id: "overview", label: "Overview & Live Radar", icon: Activity },
    {
      id: "students",
      label: "Students & Roles",
      icon: Users,
      count: users.length,
    },
    { id: "controls", label: "Website Controls", icon: Sliders },
    ...(role === "owner"
      ? [
          {
            id: "revenue" as AdminTabId,
            label: "Revenue & Pro",
            icon: DollarSign,
            count: payments.length > 0 ? payments.length : undefined,
          },
        ]
      : []),
    {
      id: "health",
      label: "Health, Audit & Exports",
      icon: ScrollText,
      count: errorLogs.length > 0 ? errorLogs.length : undefined,
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <AscentLabIcon size={26} />
            <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              AscentLab Command Center
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-xs font-semibold uppercase ${
                role === "owner"
                  ? "border-amber-400/35 bg-amber-400/15 text-amber-200"
                  : "border-purple-400/35 bg-purple-500/20 text-purple-200"
              }`}
            >
              {role === "owner" ? (
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{role}</span>
            </span>
          </div>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Signed in as{" "}
            <span className="font-medium text-[#CBD5E1]">{user?.email}</span> •
            Live Cloud Firestore controls &amp; telemetry
          </p>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void loadCoreData(true)}
          className="inline-flex min-h-9 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/30 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#C4B5FD] ${
              isRefreshing ? "animate-spin" : ""
            }`}
            aria-hidden="true"
          />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* 4-Tab Segmented Bar */}
      <div
        role="tablist"
        aria-label="Admin dashboard sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-white/[0.08] bg-[#130D20] p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-9 flex-1 items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-none ${
                active
                  ? "bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white"
                  : "text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F8FAFC]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white/[0.06] text-[#94A3B8]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      {isLoadingInitial ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : activeTab === "overview" ? (
        <OverviewTab
          users={users}
          liveEvents={activityLogs}
          isLivePaused={isLivePaused}
          onToggleLive={() => setIsLivePaused((prev) => !prev)}
          onSelectUserByUid={handleSelectUserByUid}
        />
      ) : activeTab === "students" ? (
        <StudentsTab
          users={users}
          customTitles={customTitles}
          hasMoreUsers={hasMoreUsers}
          isLoadingMore={isLoadingMoreUsers}
          onLoadMore={() => void handleLoadMoreUsers()}
          onInspectStudent={(student) => setInspectedUser(student)}
        />
      ) : activeTab === "controls" ? (
        <WebsiteControlsTab
          key={systemConfig.updatedAt}
          systemConfig={systemConfig}
          actor={actor}
          onAuditLogged={handleRefreshAudits}
        />
      ) : activeTab === "revenue" && role === "owner" ? (
        <RevenueProTab
          users={users}
          payments={payments}
          promoCodes={promoCodes}
          actor={actor}
          onPromoCodesChanged={setPromoCodes}
          onAuditLogged={handleRefreshAudits}
        />
      ) : (
        <HealthAuditTab
          users={users}
          activityLogs={activityLogs}
          errorLogs={errorLogs}
          auditLogs={auditLogs}
        />
      )}

      {/* Deep Inspection Drawer */}
      <StudentInspectorDrawer
        student={inspectedUser}
        currentCustomTitle={
          inspectedUser ? (customTitles[inspectedUser.uid] ?? null) : null
        }
        actor={actor}
        onClose={() => setInspectedUser(null)}
        onUserUpdated={handleUserUpdated}
        onCustomTitleUpdated={handleCustomTitleUpdated}
        onAuditLogged={handleRefreshAudits}
      />
    </div>
  );
}
