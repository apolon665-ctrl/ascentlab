"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { useAuth } from "@/context/AuthContext";
import {
  FREE_PERSONA_IDS,
  type PersonaId,
  type PlanType,
  type UserPlan,
} from "@/lib/types";

export type ProFeatureKey =
  | "unlimited_sessions"
  | "extended_timer"
  | "pro_personas"
  | "custom_persona"
  | "photo_upload"
  | "pdf_export"
  | "deep_gap_analysis"
  | "auto_flashcards"
  | "unlimited_queue"
  | "oral_exam_mode"
  | "streak_freezes";

export interface Entitlements {
  /** True if user has active AscentLab Pro (paid/promo subscription OR Owner/Admin override). */
  isPro: boolean;
  /** True if user has an active paid/promo subscription specifically (ignoring Admin override). */
  hasActiveSubscription: boolean;
  /** True if Pro access is granted via Owner or Admin role override. */
  isAdminOverride: boolean;
  /** True if user previously had `plan === "premium"` but `planExpiresAt` is now in the past. */
  isExpiredPro: boolean;
  /** Effective plan tier after checking expiration and Admin override. */
  effectivePlan: UserPlan;
  /** Raw Firestore plan type (`"monthly" | "yearly" | "lifetime" | null`). */
  planType: PlanType | null;
  /** Raw expiration timestamp in ms (`null` for Lifetime or Free). */
  planExpiresAt: number | null;
  /** Whole days remaining until expiration (`null` for Lifetime or Free). */
  daysUntilExpiry: number | null;

  /** Daily session limit (`3` for Free, `null` for Pro unlimited). */
  dailySessionLimit: number | null;
  /** Sessions already used today (YYYY-MM-DD). */
  dailySessionsUsed: number;
  /** Remaining sessions today (`null` when unlimited). */
  dailySessionsRemaining: number | null;
  /** True if user can start another Feynman session today. */
  canStartSession: boolean;

  /** Max single-session timer duration (`5` min Free, `20` min Pro). */
  sessionMaxMinutes: number;
  /** Max single-session timer duration in seconds (`300` Free, `1200` Pro). */
  sessionMaxSeconds: number;

  /** Study Queue cap (`5` for Free, `null` for Pro unlimited). */
  studyQueueLimit: number | null;
  /** Returns true if user can add another topic given current queue length. */
  canAddToStudyQueue: (currentQueueCount: number) => boolean;

  /** Monthly streak freezes remaining (`2`/mo for Pro, `0` for Free). */
  streakFreezesLeft: number;

  /** Feature capability flags */
  canUsePersona: (personaId: PersonaId) => boolean;
  canUseProPersonas: boolean;
  canUseCustomPersona: boolean;
  canUploadDiagramPhoto: boolean;
  canExportPdf: boolean;
  canUseDeepGapAnalysis: boolean;
  canUseAutoFlashcards: boolean;
  canUseOralExamMode: boolean;

  /** Generic helper for feature-gate components and modals. */
  canAccessFeature: (feature: ProFeatureKey) => boolean;
}

/**
 * Pure helper usable on both client and server to check if a UserProfile-like
 * record has an active AscentLab Pro subscription (excluding role overrides).
 */
export function isSubscriptionActive(
  plan: UserPlan | undefined,
  planExpiresAt: number | null | undefined,
  nowMs: number,
): boolean {
  if (plan !== "premium") return false;
  if (planExpiresAt === null || planExpiresAt === undefined) return true;
  return planExpiresAt > nowMs;
}

export function useEntitlements(): Entitlements {
  const { profile, isOwner, isAdmin, dailySessionsUsedToday } = useAuth();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const planExpiresAt = profile?.planExpiresAt ?? null;
  const rawPlan: UserPlan = profile?.plan ?? "free";
  const rawPlanType: PlanType | null = profile?.planType ?? null;

  // Keep expiration check fresh once per minute only when a timed Pro plan is active
  useEffect(() => {
    if (rawPlan !== "premium" || planExpiresAt === null) return;
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [planExpiresAt, rawPlan]);

  const hasActiveSubscription = isSubscriptionActive(
    rawPlan,
    planExpiresAt,
    nowMs,
  );
  const isAdminOverride = Boolean(isOwner || isAdmin);
  const isPro = isAdminOverride || hasActiveSubscription;
  const isExpiredPro = rawPlan === "premium" && !hasActiveSubscription;

  const daysUntilExpiry = useMemo<number | null>(() => {
    if (!hasActiveSubscription || planExpiresAt === null) return null;
    const diffMs = Math.max(0, planExpiresAt - nowMs);
    return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  }, [hasActiveSubscription, nowMs, planExpiresAt]);

  const { freeLimits, proLimits } = STUDIO_CONFIG.monetization;

  const dailySessionLimit = isPro
    ? proLimits.dailySessionLimit
    : freeLimits.dailySessionLimit;

  const dailySessionsRemaining =
    dailySessionLimit === null
      ? null
      : Math.max(0, dailySessionLimit - dailySessionsUsedToday);

  const canStartSession =
    dailySessionLimit === null || dailySessionsUsedToday < dailySessionLimit;

  const sessionMaxMinutes = isPro
    ? proLimits.sessionMaxMinutes
    : freeLimits.sessionMaxMinutes;
  const sessionMaxSeconds = sessionMaxMinutes * 60;

  const studyQueueLimit = isPro
    ? proLimits.studyQueueLimit
    : freeLimits.studyQueueLimit;

  const canAddToStudyQueue = useCallback(
    (currentQueueCount: number): boolean => {
      if (studyQueueLimit === null) return true;
      return currentQueueCount < studyQueueLimit;
    },
    [studyQueueLimit],
  );

  const canUsePersona = useCallback(
    (personaId: PersonaId): boolean => {
      if (isPro) return true;
      return (FREE_PERSONA_IDS as readonly string[]).includes(personaId);
    },
    [isPro],
  );

  const canAccessFeature = useCallback(
    (feature: ProFeatureKey): boolean => {
      void feature;
      return isPro;
    },
    [isPro],
  );

  const streakFreezesLeft = isPro
    ? Math.max(
        profile?.streakFreezesLeft ?? 0,
        isAdminOverride ? proLimits.monthlyStreakFreezes : 0,
      )
    : 0;

  return useMemo<Entitlements>(
    () => ({
      isPro,
      hasActiveSubscription,
      isAdminOverride,
      isExpiredPro,
      effectivePlan: isPro ? "premium" : "free",
      planType: rawPlanType,
      planExpiresAt,
      daysUntilExpiry,
      dailySessionLimit,
      dailySessionsUsed: dailySessionsUsedToday,
      dailySessionsRemaining,
      canStartSession,
      sessionMaxMinutes,
      sessionMaxSeconds,
      studyQueueLimit,
      canAddToStudyQueue,
      streakFreezesLeft,
      canUsePersona,
      canUseProPersonas: isPro,
      canUseCustomPersona: isPro,
      canUploadDiagramPhoto: isPro,
      canExportPdf: isPro,
      canUseDeepGapAnalysis: isPro,
      canUseAutoFlashcards: isPro,
      canUseOralExamMode: isPro,
      canAccessFeature,
    }),
    [
      canAccessFeature,
      canAddToStudyQueue,
      canStartSession,
      canUsePersona,
      dailySessionLimit,
      dailySessionsRemaining,
      dailySessionsUsedToday,
      daysUntilExpiry,
      hasActiveSubscription,
      isAdminOverride,
      isExpiredPro,
      isPro,
      planExpiresAt,
      rawPlanType,
      sessionMaxMinutes,
      sessionMaxSeconds,
      streakFreezesLeft,
      studyQueueLimit,
    ],
  );
}
