import { NextResponse } from "next/server";
import { validateUsername } from "@/lib/avatars";
import {
  adminGetDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const raw = url.searchParams.get("username") ?? "";
    const check = validateUsername(raw);

    if (!check.valid) {
      return NextResponse.json({
        available: false,
        normalized: check.normalized,
        reason: check.error,
      });
    }

    if (!check.normalized) {
      return NextResponse.json({
        available: true,
        normalized: "",
        reason: "Optional — pick a unique @handle for the leaderboard.",
      });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({
        available: true,
        normalized: check.normalized,
      });
    }

    let callerUid: string | null = null;
    const token = extractBearerToken(request);
    if (token) {
      const verified = await verifyFirebaseIdToken(token).catch(() => null);
      callerUid = verified?.uid ?? null;
    }

    const existing = await adminGetDoc(`usernames/${check.normalized}`);
    if (!existing) {
      return NextResponse.json({
        available: true,
        normalized: check.normalized,
        reason: `@${check.normalized} is available!`,
      });
    }

    if (callerUid && existing.uid === callerUid) {
      return NextResponse.json({
        available: true,
        isCurrentUser: true,
        normalized: check.normalized,
        reason: `@${check.normalized} is your current handle.`,
      });
    }

    return NextResponse.json({
      available: false,
      normalized: check.normalized,
      reason: `@${check.normalized} is already taken. Try adding numbers or an underscore.`,
    });
  } catch (err) {
    console.error("[/api/profile/check-username] Error:", err);
    return NextResponse.json(
      { available: false, error: "Could not verify username availability." },
      { status: 500 },
    );
  }
}
