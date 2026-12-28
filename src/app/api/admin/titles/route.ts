import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminGetDoc,
  adminListCollection,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import { parseCustomTitle, type CustomTitle } from "@/lib/titles";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * Verified Admin / Owner endpoint returning active custom titles keyed by uid
 * so `/admin` Students Directory and Inspector Drawer display live custom titles.
 */
export async function GET(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ titles: {} });
    }

    const idToken = extractBearerToken(request);
    if (!idToken) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified || !verified.emailVerified) {
      return NextResponse.json({ error: "Invalid session." }, { status: 401 });
    }

    const ownerEmail = STUDIO_CONFIG.ownerEmail.trim().toLowerCase();
    const isOwner = verified.email.trim().toLowerCase() === ownerEmail;
    if (!isOwner) {
      const callerDoc = await adminGetDoc(`users/${verified.uid}`);
      const role =
        typeof callerDoc?.role === "string"
          ? callerDoc.role.trim().toLowerCase()
          : "";
      if (role !== "admin" || Boolean(callerDoc?.isSuspended)) {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
    }

    const docs = await adminListCollection("public_profiles", 200);
    const titles: Record<string, CustomTitle> = {};
    for (const d of docs) {
      const parsed = parseCustomTitle(d.data.customTitle);
      if (parsed) {
        titles[d.id] = parsed;
      }
    }

    return NextResponse.json({ titles });
  } catch (err) {
    console.error("[/api/admin/titles] Error:", err);
    return NextResponse.json(
      { error: "Could not load custom titles." },
      { status: 500 },
    );
  }
}
