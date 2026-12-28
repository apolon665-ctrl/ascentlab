import { NextResponse } from "next/server";
import {
  adminGetDoc,
  adminListCollection,
  adminPatchDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

function getDateStringOffset(daysAgo: number, baseDateStr: string): string {
  const [y, m, d] = baseDateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - daysAgo);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function todayUtcString(): string {
  const now = new Date();
  const yy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Authoritatively recalculates a student's session stats (`totalSessions`,
 * `averageClarityScore`, `bestClarityScore`, `streakDays`, `lastSessionDate`,
 * `dailySessionsUsed`) on the server from their actual Firestore `users/{uid}/sessions`
 * documents using Admin SDK. Prevents client-side permission failures and leaderboard tampering.
 */
export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Server Firebase Admin SDK is not configured." },
        { status: 503 },
      );
    }

    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json({ error: "Invalid session token." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      today?: string;
      event?: "completed" | "deleted" | "reconcile";
    };

    const today =
      typeof body.today === "string" &&
      /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(body.today)
        ? body.today
        : todayUtcString();

    const eventType = body.event ?? "completed";

    const [userDoc, sessionDocs] = await Promise.all([
      adminGetDoc(`users/${verified.uid}`),
      adminListCollection(`users/${verified.uid}/sessions`, 100),
    ]);

    if (!userDoc) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }
    if (Boolean(userDoc.isSuspended)) {
      return NextResponse.json({ error: "Account is suspended." }, { status: 403 });
    }

    const scores: number[] = [];
    for (const s of sessionDocs) {
      const report = s.data.clarityReport as Record<string, unknown> | undefined;
      const rawScore = report?.clarity_score;
      if (typeof rawScore === "number" && Number.isFinite(rawScore)) {
        scores.push(Math.max(0, Math.min(100, Math.round(rawScore))));
      }
    }

    const totalSessions = scores.length;
    const averageClarityScore =
      totalSessions > 0
        ? Math.round(scores.reduce((acc, v) => acc + v, 0) / totalSessions)
        : 0;
    const bestClarityScore = totalSessions > 0 ? Math.max(...scores) : 0;

    const prevLastDate =
      typeof userDoc.lastSessionDate === "string" ? userDoc.lastSessionDate : null;
    const prevStreak =
      typeof userDoc.streakDays === "number" && userDoc.streakDays >= 0
        ? Math.round(userDoc.streakDays)
        : 0;
    const prevFreezes =
      typeof userDoc.streakFreezesLeft === "number" && userDoc.streakFreezesLeft >= 0
        ? Math.round(userDoc.streakFreezesLeft)
        : 0;
    const prevDaily =
      typeof userDoc.dailySessionsUsed === "number" && userDoc.dailySessionsUsed >= 0
        ? Math.round(userDoc.dailySessionsUsed)
        : 0;

    let streakDays = prevStreak;
    let lastSessionDate: string | null = prevLastDate;
    let streakFreezesLeft = prevFreezes;
    let usedStreakFreeze = false;
    let dailySessionsUsed = prevDaily;

    if (totalSessions === 0) {
      streakDays = 0;
      lastSessionDate = null;
    } else if (eventType === "completed" || (eventType === "reconcile" && prevStreak === 0)) {
      if (!prevLastDate) {
        streakDays = 1;
      } else if (prevLastDate === today) {
        streakDays = Math.max(1, prevStreak);
      } else if (prevLastDate === getDateStringOffset(1, today)) {
        streakDays = Math.max(1, prevStreak) + 1;
      } else if (
        prevLastDate === getDateStringOffset(2, today) &&
        prevStreak > 0 &&
        prevFreezes > 0
      ) {
        streakDays = prevStreak + 1;
        streakFreezesLeft = Math.max(0, prevFreezes - 1);
        usedStreakFreeze = true;
      } else {
        streakDays = 1;
      }
      lastSessionDate = today;
      dailySessionsUsed = prevLastDate === today ? Math.max(1, prevDaily) : 1;
    }

    const now = new Date();
    await adminPatchDoc(`users/${verified.uid}`, {
      totalSessions,
      averageClarityScore,
      bestClarityScore,
      streakDays,
      lastSessionDate,
      dailySessionsUsed,
      streakFreezesLeft,
      lastActiveAt: now,
    });

    return NextResponse.json({
      ok: true,
      usedStreakFreeze,
      stats: {
        totalSessions,
        averageClarityScore,
        bestClarityScore,
        streakDays,
        lastSessionDate,
        dailySessionsUsed,
        streakFreezesLeft,
      },
    });
  } catch (err) {
    console.error("[/api/profile/sync-stats] Error:", err);
    return NextResponse.json(
      { error: "Could not sync session stats right now." },
      { status: 500 },
    );
  }
}
