import { NextResponse } from "next/server";
import { isValidPersonaId } from "@/config/studioConfig";
import {
  adminGetDoc,
  adminPatchDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import type { UserPreferences } from "@/lib/types";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * Authoritative server-side preferences update via Firebase Admin SDK.
 * Avoids client-side Firestore rule mismatches when server-managed fields
 * (like `customXp`, `customAltitudeMeters`, or supporter badges) exist on `users/{uid}`.
 */
export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        { error: "Server database is not configured." },
        { status: 503 },
      );
    }

    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json(
        { error: "Invalid session token." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as Partial<UserPreferences>;
    const userDoc = await adminGetDoc(`users/${verified.uid}`);
    if (!userDoc) {
      return NextResponse.json(
        { error: "User profile not found." },
        { status: 404 },
      );
    }
    if (Boolean(userDoc.isSuspended)) {
      return NextResponse.json(
        { error: "Account is suspended." },
        { status: 403 },
      );
    }

    const existing = (
      userDoc.preferences && typeof userDoc.preferences === "object"
        ? userDoc.preferences
        : {}
    ) as Record<string, unknown>;

    const nextPreferences: UserPreferences = {
      defaultPersona: isValidPersonaId(body.defaultPersona)
        ? body.defaultPersona
        : isValidPersonaId(existing.defaultPersona)
          ? existing.defaultPersona
          : "fifth_grader",
      voiceSpeed:
        body.voiceSpeed === 1 || body.voiceSpeed === 1.15
          ? body.voiceSpeed
          : existing.voiceSpeed === 1.15
            ? 1.15
            : 1,
      autoRespond:
        typeof body.autoRespond === "boolean"
          ? body.autoRespond
          : typeof existing.autoRespond === "boolean"
            ? existing.autoRespond
            : true,
      showDotGrid:
        typeof body.showDotGrid === "boolean"
          ? body.showDotGrid
          : typeof existing.showDotGrid === "boolean"
            ? existing.showDotGrid
            : true,
      muted:
        typeof body.muted === "boolean"
          ? body.muted
          : typeof existing.muted === "boolean"
            ? existing.muted
            : false,
    };

    await adminPatchDoc(`users/${verified.uid}`, {
      preferences: nextPreferences,
      lastActiveAt: Date.now(),
    });

    return NextResponse.json({
      ok: true,
      preferences: nextPreferences,
    });
  } catch (err) {
    console.error("[/api/profile/preferences] Error:", err);
    return NextResponse.json(
      { error: "Could not save preferences." },
      { status: 500 },
    );
  }
}
