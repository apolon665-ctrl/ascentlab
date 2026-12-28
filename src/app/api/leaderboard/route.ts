import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminListCollection,
  isFirebaseAdminConfigured,
} from "@/lib/firebaseAdmin";
import { parseDonationSummary } from "@/lib/donations";
import {
  computeAltitudeMeters,
  computeAscentXp,
  getSummitTier,
  type LeaderboardEntry,
  type LeaderboardResponse,
} from "@/lib/leaderboard";
import { parseCustomTitle } from "@/lib/titles";
import type { StudyLevel } from "@/lib/types";

function isValidStudyLevel(value: unknown): value is StudyLevel {
  return (
    typeof value === "string" &&
    (STUDIO_CONFIG.studyLevels as readonly string[]).includes(value)
  );
}

/**
 * Public, privacy-safe AscentLab Summit Leaderboard API.
 * Reads `users` + `public_profiles` server-side via Admin SDK, strips all PII
 * (emails, billing/payment records, auth secrets), excludes suspended or opted-out
 * accounts, and returns ranked climbers with Ascent XP & Mountain Altitude.
 */
export async function GET() {
  try {
    if (!isFirebaseAdminConfigured()) {
      const empty: LeaderboardResponse = {
        entries: [],
        community: {
          totalClimbers: 0,
          totalSessionsGraded: 0,
          communityAvgClarity: 0,
          highestStreak: 0,
          topAltitudeMeters: 0,
        },
        generatedAt: Date.now(),
      };
      return NextResponse.json(empty);
    }

    const [userDocs, publicDocs] = await Promise.all([
      adminListCollection("users", 200),
      adminListCollection("public_profiles", 200),
    ]);

    const publicMap = new Map<string, Record<string, unknown>>();
    for (const p of publicDocs) {
      publicMap.set(p.id, p.data);
    }

    const nowMs = Date.now();
    const entries: LeaderboardEntry[] = [];

    for (const u of userDocs) {
      const d = u.data;
      if (Boolean(d.isSuspended)) continue;

      const pub = publicMap.get(u.id);
      if (pub && pub.showOnLeaderboard === false) continue;

      const displayName =
        (typeof pub?.displayName === "string" && pub.displayName.trim()) ||
        (typeof d.displayName === "string" && d.displayName.trim()) ||
        "Student";

      const username =
        typeof pub?.username === "string" && pub.username.trim()
          ? pub.username.trim()
          : null;

      // Custom uploaded/preset avatar overrides Google photo; "none" forces crisp initials
      const rawCustomPhoto =
        typeof pub?.customPhotoURL === "string" && pub.customPhotoURL.trim()
          ? pub.customPhotoURL.trim()
          : null;
      const googlePhoto =
        typeof d.photoURL === "string" && d.photoURL.trim()
          ? d.photoURL.trim()
          : null;
      const resolvedPhoto =
        rawCustomPhoto === "none"
          ? null
          : rawCustomPhoto || googlePhoto;

      const studyLevel: StudyLevel = isValidStudyLevel(pub?.studyLevel)
        ? pub.studyLevel
        : isValidStudyLevel(d.studyLevel)
          ? d.studyLevel
          : "High School / A-Level";

      const bio =
        typeof pub?.bio === "string" && pub.bio.trim()
          ? pub.bio.trim().slice(0, 140)
          : null;

      const totalSessions =
        typeof d.totalSessions === "number" && Number.isFinite(d.totalSessions)
          ? Math.max(0, Math.round(d.totalSessions))
          : 0;
      const averageClarityScore =
        typeof d.averageClarityScore === "number" &&
        Number.isFinite(d.averageClarityScore)
          ? Math.max(0, Math.min(100, Math.round(d.averageClarityScore)))
          : 0;
      const bestClarityScore =
        typeof d.bestClarityScore === "number" &&
        Number.isFinite(d.bestClarityScore)
          ? Math.max(0, Math.min(100, Math.round(d.bestClarityScore)))
          : 0;
      const streakDays =
        typeof d.streakDays === "number" && Number.isFinite(d.streakDays)
          ? Math.max(0, Math.round(d.streakDays))
          : 0;

      const emailRaw =
        typeof d.email === "string" ? d.email.trim().toLowerCase() : "";
      const isConfiguredOwner =
        emailRaw.length > 0 &&
        emailRaw === STUDIO_CONFIG.ownerEmail.trim().toLowerCase();
      const roleRaw =
        typeof d.role === "string" ? d.role.trim().toLowerCase() : "student";
      const roleBadge: "owner" | "admin" | null =
        isConfiguredOwner || roleRaw === "owner"
          ? "owner"
          : roleRaw === "admin"
            ? "admin"
            : null;

      const expiresMs =
        typeof d.planExpiresAt === "number" && Number.isFinite(d.planExpiresAt)
          ? d.planExpiresAt
          : null;
      const hasActiveSub =
        d.plan === "premium" && (expiresMs === null || expiresMs > nowMs);
      const isPro = hasActiveSub || roleBadge !== null;
      const isVIP = Boolean(d.isVIP);

      const computedXp = computeAscentXp({
        totalSessions,
        averageClarityScore,
        bestClarityScore,
        streakDays,
      });
      const customXpOverride =
        typeof d.customXp === "number" && Number.isFinite(d.customXp) && d.customXp >= 0
          ? Math.round(d.customXp)
          : null;
      const ascentXp = customXpOverride !== null ? customXpOverride : computedXp;
      const customAltitudeOverride =
        typeof d.customAltitudeMeters === "number" &&
        Number.isFinite(d.customAltitudeMeters) &&
        d.customAltitudeMeters >= 0
          ? Math.round(d.customAltitudeMeters)
          : null;
      const altitudeMeters =
        customAltitudeOverride !== null
          ? customAltitudeOverride
          : computeAltitudeMeters(ascentXp);
      const tier = getSummitTier(ascentXp);

      const lastActiveAt =
        typeof d.lastActiveAt === "number" && Number.isFinite(d.lastActiveAt)
          ? d.lastActiveAt
          : 0;

      entries.push({
        uid: u.id,
        displayName,
        username,
        photoURL: resolvedPhoto,
        studyLevel,
        bio,
        totalSessions,
        averageClarityScore,
        bestClarityScore,
        streakDays,
        ascentXp,
        altitudeMeters,
        tier,
        isPro,
        isVIP,
        roleBadge,
        customTitle: parseCustomTitle(pub?.customTitle),
        donationSummary: parseDonationSummary(d) ?? parseDonationSummary(pub),
        lastActiveAt,
      });
    }

    // Default sort: highest Ascent XP -> highest Average Clarity -> highest Total Sessions -> most recent
    entries.sort((a, b) => {
      if (b.ascentXp !== a.ascentXp) return b.ascentXp - a.ascentXp;
      if (b.averageClarityScore !== a.averageClarityScore) {
        return b.averageClarityScore - a.averageClarityScore;
      }
      if (b.totalSessions !== a.totalSessions) {
        return b.totalSessions - a.totalSessions;
      }
      return b.lastActiveAt - a.lastActiveAt;
    });

    const gradedEntries = entries.filter((e) => e.totalSessions > 0);
    const totalSessionsGraded = entries.reduce((acc, e) => acc + e.totalSessions, 0);
    const communityAvgClarity =
      gradedEntries.length > 0
        ? Math.round(
            gradedEntries.reduce((acc, e) => acc + e.averageClarityScore, 0) /
              gradedEntries.length,
          )
        : 0;
    const highestStreak = entries.reduce(
      (max, e) => Math.max(max, e.streakDays),
      0,
    );
    const topAltitudeMeters = entries[0]?.altitudeMeters ?? 0;

    const payload: LeaderboardResponse = {
      entries,
      community: {
        totalClimbers: entries.length,
        totalSessionsGraded,
        communityAvgClarity,
        highestStreak,
        topAltitudeMeters,
      },
      generatedAt: nowMs,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=5, stale-while-revalidate=10",
      },
    });
  } catch (err) {
    console.error("[/api/leaderboard] Error:", err);
    return NextResponse.json(
      { error: "Could not load leaderboard right now." },
      { status: 500 },
    );
  }
}
