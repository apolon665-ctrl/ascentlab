"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  Ban,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  ListTodo,
  Play,
  RotateCcw,
  Shield,
  ShieldOff,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  clearStudentSessionAsAdmin,
  fetchUserSessions,
  fetchUserStudyQueue,
  moderateUserAsAdmin,
  setUserCustomTitleAsAdmin,
  setUserPlanAsOwner,
  type AdminActor,
} from "@/lib/db";
import type {
  AdminAuditAction,
  CustomTitle,
  PlanType,
  SavedSessionRecord,
  StudyQueueItem,
  UserProfile,
} from "@/lib/types";
import { useToast } from "@/context/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { CustomTitleBadge } from "@/components/CustomTitleBadge";
import { isSubscriptionActive } from "@/hooks/useEntitlements";
import { SessionReplayModal } from "@/components/SessionReplayModal";
import { Skeleton } from "@/components/Skeleton";
import { UserAvatar } from "@/components/UserAvatar";
import { formatDuration } from "@/components/StudioHeader";
import { CustomTitleEditor } from "./CustomTitleEditor";
import { formatRelativeTime, formatShortDateTime } from "./adminUtils";

interface StudentInspectorDrawerProps {
  student: UserProfile | null;
  currentCustomTitle: CustomTitle | null;
  actor: AdminActor;
  onClose: () => void;
  onUserUpdated: (updated: UserProfile) => void;
  onCustomTitleUpdated: (uid: string, nextTitle: CustomTitle | null) => void;
  onAuditLogged: () => void;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  variant: "danger" | "default";
  onExecute: () => Promise<void>;
}

export function StudentInspectorDrawer({
  student,
  currentCustomTitle,
  actor,
  onClose,
  onUserUpdated,
  onCustomTitleUpdated,
  onAuditLogged,
}: StudentInspectorDrawerProps) {
  const { showToast } = useToast();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [sessions, setSessions] = useState<SavedSessionRecord[]>([]);
  const [queue, setQueue] = useState<StudyQueueItem[]>([]);
  const [loadedUid, setLoadedUid] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);
  const [replaySession, setReplaySession] = useState<SavedSessionRecord | null>(
    null,
  );
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );
  const [actionBanner, setActionBanner] = useState<{
    uid: string;
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [drawerNowMs] = useState<number>(() => Date.now());

  const isLoadingDetails = Boolean(student) && loadedUid !== student?.uid;
  const studentHasActivePro = Boolean(
    student &&
      isSubscriptionActive(student.plan, student.planExpiresAt, drawerNowMs),
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (student && !dialog.open) {
      dialog.showModal();
    } else if (!student && dialog.open) {
      dialog.close();
    }
  }, [student]);

  useEffect(() => {
    if (!student) return;
    let active = true;
    const targetUid = student.uid;

    void Promise.all([
      fetchUserSessions(targetUid),
      fetchUserStudyQueue(targetUid),
    ])
      .then(([fetchedSessions, fetchedQueue]) => {
        if (!active) return;
        setSessions(fetchedSessions);
        setQueue(fetchedQueue);
        setLoadedUid(targetUid);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[AdminInspector] Load student details failed:", err);
        setSessions([]);
        setQueue([]);
        setLoadedUid(targetUid);
        showToast("Could not load this student's cloud sessions.", "error");
      });

    return () => {
      active = false;
    };
  }, [showToast, student]);

  const isActorOwner = actor.role === "owner";
  const isTargetOwner = student?.role === "owner";
  const isTargetSelf = student?.uid === actor.uid;
  const canModerateTarget =
    Boolean(student) &&
    !isTargetOwner &&
    !isTargetSelf &&
    (isActorOwner || student?.role === "student");
  const canToggleVipTarget = Boolean(student) && (canModerateTarget || isActorOwner);
  const canEditTitleTarget = Boolean(student) && (canModerateTarget || isActorOwner);
  const visibleBanner =
    student && actionBanner?.uid === student.uid ? actionBanner : null;

  const runModeration = async (
    patch: {
      role?: "student" | "admin";
      isSuspended?: boolean;
      isVIP?: boolean;
      streakDays?: number;
      lastSessionDate?: string | null;
    },
    action: AdminAuditAction,
    details: string,
    successToast: string,
  ) => {
    if (!student) return;
    setIsMutating(true);
    setActionBanner(null);
    try {
      const confirmed = await moderateUserAsAdmin(
        actor,
        student,
        patch,
        action,
        details,
      );
      onUserUpdated({
        ...student,
        ...patch,
        ...confirmed,
        lastActiveAt: Date.now(),
      });
      onAuditLogged();
      setActionBanner({ uid: student.uid, type: "success", text: successToast });
      showToast(successToast, "success");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Moderation action failed.";
      setActionBanner({ uid: student.uid, type: "error", text: message });
      showToast(message, "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handlePlanOverride = async (
    input:
      | { plan: "premium"; planType: PlanType; durationDays: number | null }
      | { plan: "free" },
    successToast: string,
  ) => {
    if (!student) return;
    setIsMutating(true);
    setActionBanner(null);
    try {
      const updatedFields = await setUserPlanAsOwner(actor, student, input);
      onUserUpdated({
        ...student,
        ...updatedFields,
        lastActiveAt: Date.now(),
      });
      onAuditLogged();
      setActionBanner({ uid: student.uid, type: "success", text: successToast });
      showToast(successToast, "success");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Could not update AscentLab Pro plan.";
      setActionBanner({ uid: student.uid, type: "error", text: message });
      showToast(message, "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveCustomTitle = async (nextTitle: CustomTitle) => {
    if (!student) return;
    setIsMutating(true);
    setActionBanner(null);
    try {
      const confirmed = await setUserCustomTitleAsAdmin(
        actor,
        student,
        nextTitle,
      );
      onCustomTitleUpdated(student.uid, confirmed);
      onAuditLogged();
      const msg = `Granted "${nextTitle.label}" title to ${student.displayName}.`;
      setActionBanner({ uid: student.uid, type: "success", text: msg });
      showToast(msg, "success");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save custom title.";
      setActionBanner({ uid: student.uid, type: "error", text: message });
      showToast(message, "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleRemoveCustomTitle = async () => {
    if (!student) return;
    setIsMutating(true);
    setActionBanner(null);
    try {
      await setUserCustomTitleAsAdmin(actor, student, null);
      onCustomTitleUpdated(student.uid, null);
      onAuditLogged();
      const msg = `Removed custom title from ${student.displayName}.`;
      setActionBanner({ uid: student.uid, type: "success", text: msg });
      showToast(msg, "success");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not remove custom title.";
      setActionBanner({ uid: student.uid, type: "error", text: message });
      showToast(message, "error");
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!pendingConfirm) return;
    const fn = pendingConfirm.onExecute;
    try {
      await fn();
    } finally {
      setPendingConfirm(null);
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-label="Student Inspector"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClick={(e) => {
          if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
            onClose();
          }
        }}
        className="history-drawer"
      >
        {student && (
          <div className="flex h-full w-full justify-end">
            <div
              ref={sheetRef}
              className="flex h-full w-full max-w-2xl flex-col border-l border-white/[0.08] bg-[#0F0C19] text-[#F8FAFC] shadow-[-20px_0_60px_rgba(0,0,0,0.75)]"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] bg-[#130D20] px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    name={student.displayName}
                    email={student.email}
                    photoURL={student.photoURL}
                    size={44}
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-base font-bold tracking-tight text-[#F8FAFC]">
                        {student.displayName}
                      </h2>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          student.role === "owner"
                            ? "border-amber-400/35 bg-amber-400/15 text-amber-200"
                            : student.role === "admin"
                              ? "border-purple-400/35 bg-purple-500/20 text-purple-200"
                              : "border-white/[0.1] bg-[#1a1229] text-[#94A3B8]"
                        }`}
                      >
                        {student.role}
                      </span>
                      {student.isVIP && (
                        <span className="rounded-md border border-[#D946EF]/40 bg-[#D946EF]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                          VIP
                        </span>
                      )}
                      {currentCustomTitle && (
                        <CustomTitleBadge title={currentCustomTitle} size="xs" />
                      )}
                      {studentHasActivePro && (
                        <span className="rounded-md border border-[#7C3AED]/45 bg-gradient-to-r from-[#7C3AED]/25 to-[#D946EF]/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#F5D0FE]">
                          PRO{student.planType ? ` · ${student.planType}` : ""}
                        </span>
                      )}
                      {student.isSuspended && (
                        <span className="rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          Suspended
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-[#94A3B8]">
                      {student.email} • {student.studyLevel}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                      UID: {student.uid} • Active{" "}
                      {formatRelativeTime(student.lastActiveAt)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Close inspector"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] transition-colors hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
                {/* Student Stats Strip */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
                    <p className="text-[11px] text-[#94A3B8]">Sessions</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#F8FAFC]">
                      {student.totalSessions}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
                    <p className="text-[11px] text-[#94A3B8]">Avg Clarity</p>
                    <p className="mt-1 font-mono text-lg font-bold text-[#C4B5FD]">
                      {student.averageClarityScore}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
                    <p className="text-[11px] text-[#94A3B8]">Best Score</p>
                    <p className="mt-1 font-mono text-lg font-bold text-emerald-300">
                      {student.bestClarityScore}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3">
                    <p className="text-[11px] text-[#94A3B8]">Streak</p>
                    <p className="mt-1 font-mono text-lg font-bold text-amber-300">
                      {student.streakDays}d
                    </p>
                  </div>
                </div>

                {/* Moderation & Owner-Only Role Controls */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Moderation Actions
                    </h3>
                    {!canModerateTarget && (
                      <span className="text-[11px] text-[#64748B]">
                        {isTargetOwner
                          ? "Owner role & access are protected"
                          : isTargetSelf
                            ? "Cannot suspend your own account"
                            : "Only Owner can moderate other Admins"}
                      </span>
                    )}
                  </div>

                  {visibleBanner && (
                    <div
                      role={visibleBanner.type === "error" ? "alert" : "status"}
                      className={`mb-3 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                        visibleBanner.type === "error"
                          ? "border-rose-500/35 bg-rose-500/12 text-rose-200"
                          : "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                      }`}
                    >
                      {visibleBanner.type === "error" ? (
                        <AlertCircle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="leading-relaxed">{visibleBanner.text}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!canModerateTarget || isMutating}
                      onClick={() =>
                        setPendingConfirm({
                          title: student.isSuspended
                            ? `Unsuspend ${student.displayName}?`
                            : `Suspend ${student.displayName}?`,
                          description: student.isSuspended
                            ? "This restores full access to AscentLab immediately."
                            : "This immediately locks the student out of AscentLab and blocks all database writes until unsuspended.",
                          confirmLabel: student.isSuspended
                            ? "Unsuspend Account"
                            : "Suspend Account",
                          variant: student.isSuspended ? "default" : "danger",
                          onExecute: () =>
                            runModeration(
                              { isSuspended: !student.isSuspended },
                              student.isSuspended
                                ? "unsuspend_user"
                                : "suspend_user",
                              student.isSuspended
                                ? `Unsuspended account ${student.email}`
                                : `Suspended account ${student.email}`,
                              student.isSuspended
                                ? `${student.displayName} unsuspended.`
                                : `${student.displayName} suspended.`,
                            ),
                        })
                      }
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        student.isSuspended
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                          : "border-rose-500/35 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20"
                      }`}
                    >
                      {student.isSuspended ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {student.isSuspended
                          ? "Unsuspend Account"
                          : "Suspend Account"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!canToggleVipTarget || isMutating}
                      onClick={() =>
                        setPendingConfirm({
                          title: student.isVIP
                            ? `Remove VIP badge from ${student.displayName}?`
                            : `Grant VIP / Beta Tester badge to ${student.displayName}?`,
                          description:
                            "Updates the student's VIP status in Cloud Firestore and records this action in the immutable admin audit log.",
                          confirmLabel: student.isVIP
                            ? "Remove VIP"
                            : "Grant VIP Badge",
                          variant: "default",
                          onExecute: () =>
                            runModeration(
                              { isVIP: !student.isVIP },
                              "toggle_vip",
                              student.isVIP
                                ? `Removed VIP badge from ${student.email}`
                                : `Granted VIP / Beta Tester badge to ${student.email}`,
                              student.isVIP
                                ? "VIP badge removed."
                                : "VIP badge granted.",
                            ),
                        })
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#D946EF]/35 bg-[#D946EF]/12 px-3 py-1.5 text-xs font-semibold text-[#F5D0FE] transition-colors hover:bg-[#D946EF]/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {student.isVIP ? "Remove VIP Badge" : "Grant VIP Badge"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        !canModerateTarget ||
                        isMutating ||
                        student.streakDays === 0
                      }
                      onClick={() =>
                        setPendingConfirm({
                          title: `Reset study streak for ${student.displayName}?`,
                          description: `Resets their streak from ${student.streakDays} days back to 0 and clears lastSessionDate.`,
                          confirmLabel: "Reset Streak",
                          variant: "danger",
                          onExecute: () =>
                            runModeration(
                              { streakDays: 0, lastSessionDate: null },
                              "reset_streak",
                              `Reset streak for ${student.email} (was ${student.streakDays} days)`,
                              "Study streak reset to 0.",
                            ),
                        })
                      }
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#1a1229] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-amber-400/35 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Streak</span>
                    </button>
                  </div>

                  {/* Owner-Only Role Promotion / Demotion */}
                  <div className="mt-4 border-t border-white/[0.08] pt-3.5">
                    <div className="mb-2 flex items-center gap-1.5">
                      <Crown
                        className="h-3.5 w-3.5 text-amber-300"
                        aria-hidden="true"
                      />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                        Owner-Only Role Control
                      </span>
                    </div>

                    {isActorOwner && !isTargetOwner && !isTargetSelf ? (
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => {
                          const promoting = student.role === "student";
                          setPendingConfirm({
                            title: promoting
                              ? `Promote ${student.displayName} to Admin?`
                              : `Demote ${student.displayName} to Student?`,
                            description: promoting
                              ? "Admins can view all student data, moderate students, update feature flags, and publish banners (only you as Owner can manage roles or Maintenance Mode)."
                              : "Removes Admin Panel access immediately and reverts this account to a regular Student role.",
                            confirmLabel: promoting
                              ? "Promote to Admin"
                              : "Demote to Student",
                            variant: promoting ? "default" : "danger",
                            onExecute: () =>
                              runModeration(
                                { role: promoting ? "admin" : "student" },
                                promoting ? "promote_admin" : "demote_admin",
                                promoting
                                  ? `Promoted ${student.email} from student to admin`
                                  : `Demoted ${student.email} from admin to student`,
                                promoting
                                  ? `${student.displayName} promoted to Admin.`
                                  : `${student.displayName} demoted to Student.`,
                              ),
                          });
                        }}
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                          student.role === "student"
                            ? "border-amber-400/35 bg-amber-400/12 text-amber-200 hover:bg-amber-400/20"
                            : "border-rose-500/35 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20"
                        }`}
                      >
                        {student.role === "student" ? (
                          <>
                            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Promote to Admin</span>
                          </>
                        ) : (
                          <>
                            <ShieldOff
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Demote to Student</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        {isTargetOwner
                          ? "Bootstrap Owner role cannot be changed."
                          : !isActorOwner
                            ? "Only the platform Owner can promote or demote Admin roles."
                            : "Select another account to manage Admin roles."}
                      </p>
                    )}
                  </div>

                  {/* Owner-Only AscentLab Pro Manual Grant / Revoke Override */}
                  <div className="mt-4 border-t border-white/[0.08] pt-3.5">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Crown
                          className="h-3.5 w-3.5 text-[#D946EF]"
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F5D0FE]">
                          Owner-Only AscentLab Pro Override
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-[#94A3B8]">
                        {studentHasActivePro
                          ? student.planExpiresAt
                            ? `Expires ${new Date(student.planExpiresAt).toLocaleDateString()}`
                            : "Lifetime Pass"
                          : "Currently Free"}
                      </span>
                    </div>

                    {isActorOwner ? (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setPendingConfirm({
                              title: `Grant 30-Day AscentLab Pro to ${student.displayName}?`,
                              description:
                                "Immediately upgrades this user to AscentLab Pro (Monthly · 30 days) with 2 streak freezes and logs the override in admin_logs.",
                              confirmLabel: "Grant 30-Day Pro",
                              variant: "default",
                              onExecute: () =>
                                handlePlanOverride(
                                  {
                                    plan: "premium",
                                    planType: "monthly",
                                    durationDays: 30,
                                  },
                                  `Granted 30-day AscentLab Pro to ${student.displayName}.`,
                                ),
                            })
                          }
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-purple-400/35 bg-[#1B1530] px-3 py-1 text-xs font-semibold text-[#F5D0FE] transition-colors hover:border-[#D946EF] disabled:opacity-40"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                          <span>Grant 30d Pro</span>
                        </button>

                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setPendingConfirm({
                              title: `Grant 1-Year AscentLab Pro to ${student.displayName}?`,
                              description:
                                "Immediately upgrades this user to AscentLab Pro (Yearly · 365 days) and logs the override in admin_logs.",
                              confirmLabel: "Grant 1-Year Pro",
                              variant: "default",
                              onExecute: () =>
                                handlePlanOverride(
                                  {
                                    plan: "premium",
                                    planType: "yearly",
                                    durationDays: 365,
                                  },
                                  `Granted 1-year AscentLab Pro to ${student.displayName}.`,
                                ),
                            })
                          }
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-purple-400/35 bg-[#1B1530] px-3 py-1 text-xs font-semibold text-[#F5D0FE] transition-colors hover:border-[#D946EF] disabled:opacity-40"
                        >
                          <span>Grant 1yr Pro</span>
                        </button>

                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() =>
                            setPendingConfirm({
                              title: `Grant Lifetime AscentLab Pro to ${student.displayName}?`,
                              description:
                                "Unlocks AscentLab Pro permanently (no expiration date) and logs the action in admin_logs.",
                              confirmLabel: "Grant Lifetime Pro",
                              variant: "default",
                              onExecute: () =>
                                handlePlanOverride(
                                  {
                                    plan: "premium",
                                    planType: "lifetime",
                                    durationDays: null,
                                  },
                                  `Granted Lifetime AscentLab Pro to ${student.displayName}.`,
                                ),
                            })
                          }
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 px-3 py-1 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/20 disabled:opacity-40"
                        >
                          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Grant Lifetime</span>
                        </button>

                        {studentHasActivePro && (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              setPendingConfirm({
                                title: `Revoke AscentLab Pro from ${student.displayName}?`,
                                description:
                                  "Immediately reverts this account back to the Free tier (3 sessions/day, 5-min timer) and logs the revocation in admin_logs.",
                                confirmLabel: "Revoke Pro",
                                variant: "danger",
                                onExecute: () =>
                                  handlePlanOverride(
                                    { plan: "free" },
                                    `Revoked AscentLab Pro from ${student.displayName}.`,
                                  ),
                              })
                            }
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-1 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-40"
                          >
                            <span>Revoke Pro</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#64748B]">
                        Only the platform Owner can grant or revoke AscentLab Pro
                        subscriptions.
                      </p>
                    )}
                  </div>
                </section>

                {/* Custom Shining Student Title Studio (Admin & Owner) */}
                <CustomTitleEditor
                  key={`${student.uid}:${currentCustomTitle?.label ?? ""}:${currentCustomTitle?.preset ?? ""}:${currentCustomTitle?.font ?? ""}:${currentCustomTitle?.color ?? ""}`}
                  student={student}
                  currentTitle={currentCustomTitle}
                  canEdit={canEditTitleTarget}
                  isSaving={isMutating}
                  onSave={handleSaveCustomTitle}
                  onRemove={handleRemoveCustomTitle}
                />

                {/* Study Queue */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    <ListTodo
                      className="h-3.5 w-3.5 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                    <span>Study Queue ({queue.length})</span>
                  </h3>

                  {isLoadingDetails ? (
                    <div className="space-y-2">
                      <Skeleton className="h-9 w-full rounded-lg" />
                      <Skeleton className="h-9 w-full rounded-lg" />
                    </div>
                  ) : queue.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No topics in this student&apos;s Study Queue yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {queue.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#1a1229] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p
                              className={`truncate font-medium ${
                                item.completed
                                  ? "text-[#94A3B8] line-through"
                                  : "text-[#F8FAFC]"
                              }`}
                            >
                              {item.topic}
                            </p>
                            <p className="text-[10px] text-[#64748B]">
                              {item.subjectTag}
                              {item.notes ? ` • ${item.notes}` : ""}
                            </p>
                          </div>
                          {item.latestClarityScore !== null && (
                            <span className="shrink-0 rounded-md border border-purple-400/25 bg-[#7C3AED]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#E9D5FF]">
                              {item.latestClarityScore}/100
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Session History + Replay + Clear Stuck Sessions */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4">
                  <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                    <Award
                      className="h-3.5 w-3.5 text-[#D946EF]"
                      aria-hidden="true"
                    />
                    <span>Graded Sessions ({sessions.length})</span>
                  </h3>

                  {isLoadingDetails ? (
                    <div className="space-y-2.5">
                      <Skeleton className="h-20 w-full rounded-xl" />
                      <Skeleton className="h-20 w-full rounded-xl" />
                    </div>
                  ) : sessions.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No graded sessions saved in Cloud Firestore yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {sessions.map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-col gap-2.5 rounded-xl border border-white/[0.08] bg-[#1a1229] p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                                {s.subjectTag}
                              </span>
                              <span className="font-mono text-[10px] text-[#94A3B8]">
                                Round {s.roundNumber}
                              </span>
                              <span className="font-mono text-[10px] text-[#64748B]">
                                • {formatShortDateTime(s.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-sm font-semibold text-[#F8FAFC]">
                              {s.topic}
                            </p>
                            <div className="mt-1 flex items-center gap-3 text-[11px] text-[#94A3B8]">
                              <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                                <Flame className="h-3 w-3" aria-hidden="true" />
                                {s.clarityReport.clarity_score}/100
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {formatDuration(s.durationSeconds)}
                              </span>
                              <span>
                                {s.persona === "examiner"
                                  ? "Examiner"
                                  : "5th-Grader"}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReplaySession(s)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-purple-400/30 bg-[#7C3AED]/15 px-2.5 py-1 text-xs font-semibold text-[#E9D5FF] transition-colors hover:bg-[#7C3AED]/30"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Replay</span>
                            </button>

                            {(isActorOwner || student.role === "student") && (
                              <button
                                type="button"
                                disabled={isMutating}
                                title="Clear stuck session"
                                aria-label={`Clear session ${s.topic}`}
                                onClick={() =>
                                  setPendingConfirm({
                                    title: `Clear "${s.topic}" (Round ${s.roundNumber})?`,
                                    description:
                                      "Permanently removes this session document from Cloud Firestore and logs the moderation action in admin_logs.",
                                    confirmLabel: "Clear Session",
                                    variant: "danger",
                                    onExecute: async () => {
                                      setIsMutating(true);
                                      try {
                                        await clearStudentSessionAsAdmin(
                                          actor,
                                          student,
                                          s,
                                        );
                                        setSessions((prev) =>
                                          prev.filter((item) => item.id !== s.id),
                                        );
                                        onAuditLogged();
                                        showToast(
                                          "Session cleared and logged.",
                                          "success",
                                        );
                                      } catch (err) {
                                        showToast(
                                          err instanceof Error
                                            ? err.message
                                            : "Failed to clear session.",
                                          "error",
                                        );
                                      } finally {
                                        setIsMutating(false);
                                      }
                                    },
                                  })
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-[#130D20] text-[#94A3B8] transition-colors hover:border-rose-500/35 hover:text-rose-300 disabled:opacity-40"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}
      </dialog>

      {/* Read-only Session Replay Modal */}
      <SessionReplayModal
        session={replaySession}
        onClose={() => setReplaySession(null)}
        onPracticeNextRound={() => {
          setReplaySession(null);
          showToast("Read-only Admin Replay mode.", "info");
        }}
      />

      {/* Styled In-App Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ""}
        description={pendingConfirm?.description ?? ""}
        confirmLabel={pendingConfirm?.confirmLabel ?? "Confirm"}
        destructive={pendingConfirm?.variant === "danger"}
        isBusy={isMutating}
        onCancel={() => {
          if (!isMutating) setPendingConfirm(null);
        }}
        onConfirm={() => void handleConfirmExecute()}
      />
    </>
  );
}
