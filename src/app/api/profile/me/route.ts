import { NextResponse } from "next/server";
import {
  adminGetDoc,
  adminPatchDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import { parseCustomTitle } from "@/lib/titles";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function GET(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({
        username: null,
        customPhotoURL: null,
        bio: "",
        showOnLeaderboard: true,
        customTitle: null,
      });
    }

    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json({ error: "Invalid session token." }, { status: 401 });
    }

    const [pub, userDoc] = await Promise.all([
      adminGetDoc(`public_profiles/${verified.uid}`),
      adminGetDoc(`users/${verified.uid}`),
    ]);

    // Ensure every user document in Firestore has `customXp` and `customAltitudeMeters`
    // initialized (null by default) so the Owner can inspect or edit them directly in Firebase Console.
    if (userDoc) {
      const missingOverrides: Record<string, null> = {};
      if (!("customXp" in userDoc)) {
        missingOverrides.customXp = null;
      }
      if (!("customAltitudeMeters" in userDoc)) {
        missingOverrides.customAltitudeMeters = null;
      }
      if (Object.keys(missingOverrides).length > 0) {
        adminPatchDoc(`users/${verified.uid}`, missingOverrides).catch((patchErr) => {
          console.warn("[/api/profile/me] Could not initialize custom override fields:", patchErr);
        });
      }
    }

    if (!pub) {
      return NextResponse.json({
        username: null,
        customPhotoURL: null,
        bio: "",
        showOnLeaderboard: true,
        customTitle: null,
      });
    }

    return NextResponse.json({
      username:
        typeof pub.username === "string" && pub.username.trim()
          ? pub.username.trim()
          : null,
      customPhotoURL:
        typeof pub.customPhotoURL === "string" && pub.customPhotoURL.trim()
          ? pub.customPhotoURL.trim()
          : null,
      bio: typeof pub.bio === "string" ? pub.bio : "",
      showOnLeaderboard:
        typeof pub.showOnLeaderboard === "boolean"
          ? pub.showOnLeaderboard
          : true,
      customTitle: parseCustomTitle(pub.customTitle),
    });
  } catch (err) {
    console.error("[/api/profile/me] Error:", err);
    return NextResponse.json(
      { error: "Could not load public profile settings." },
      { status: 500 },
    );
  }
}
