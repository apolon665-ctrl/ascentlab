import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  DONATION_TIER_MAP,
  DONATION_TIERS,
  isValidDonationTierId,
  parseDonationSummary,
  type DonationSupporterEntry,
  type DonationTierId,
  type DonationsBoardResponse,
  type RecentDonationItem,
} from "@/lib/donations";
import {
  adminGetDoc,
  adminListCollection,
  adminSetDoc,
  isFirebaseAdminConfigured,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

/**
 * Public, privacy-safe Buy Me a Coffee Supporter Leaderboard & Recent Donations feed.
 */
export async function GET() {
  try {
    if (!isFirebaseAdminConfigured()) {
      const empty: DonationsBoardResponse = {
        supporters: [],
        recentDonations: [],
        totals: { totalRaisedUsd: 0, totalSupporters: 0, totalTreats: 0 },
        generatedAt: Date.now(),
      };
      return NextResponse.json(empty);
    }

    const [userDocs, publicDocs, donationDocs] = await Promise.all([
      adminListCollection("users", 200),
      adminListCollection("public_profiles", 200),
      adminListCollection("donations", 80),
    ]);

    const publicMap = new Map<string, Record<string, unknown>>();
    for (const p of publicDocs) {
      publicMap.set(p.id, p.data);
    }

    const supporters: DonationSupporterEntry[] = [];
    let totalRaisedUsd = 0;
    let totalTreats = 0;

    for (const u of userDocs) {
      const d = u.data;
      if (Boolean(d.isSuspended)) continue;

      const pub = publicMap.get(u.id);
      const summary =
        parseDonationSummary(d) ?? parseDonationSummary(pub);
      if (!summary) continue;

      const displayName =
        (typeof pub?.displayName === "string" && pub.displayName.trim()) ||
        (typeof d.displayName === "string" && d.displayName.trim()) ||
        "Supporter";

      const username =
        typeof pub?.username === "string" && pub.username.trim()
          ? pub.username.trim()
          : null;

      const rawCustomPhoto =
        typeof pub?.customPhotoURL === "string" && pub.customPhotoURL.trim()
          ? pub.customPhotoURL.trim()
          : null;
      const googlePhoto =
        typeof d.photoURL === "string" && d.photoURL.trim()
          ? d.photoURL.trim()
          : null;
      const photoURL =
        rawCustomPhoto === "none" ? null : rawCustomPhoto || googlePhoto;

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

      const lastDonationNote =
        typeof d.lastDonationNote === "string" && d.lastDonationNote.trim()
          ? d.lastDonationNote.trim().slice(0, 160)
          : null;

      totalRaisedUsd += summary.totalDonatedUsd;
      for (const tier of DONATION_TIERS) {
        totalTreats += summary.treats[tier.id] ?? 0;
      }

      supporters.push({
        uid: u.id,
        displayName,
        username,
        photoURL,
        roleBadge,
        totalDonatedUsd: summary.totalDonatedUsd,
        donationCount: summary.donationCount,
        treats: summary.treats,
        lastDonationLabel: summary.lastDonationLabel,
        lastDonationNote,
        lastDonationAt: summary.lastDonationAt ?? 0,
      });
    }

    supporters.sort((a, b) => {
      if (b.totalDonatedUsd !== a.totalDonatedUsd) {
        return b.totalDonatedUsd - a.totalDonatedUsd;
      }
      if (b.donationCount !== a.donationCount) {
        return b.donationCount - a.donationCount;
      }
      return b.lastDonationAt - a.lastDonationAt;
    });

    const recentDonations: RecentDonationItem[] = [];
    for (const item of donationDocs) {
      const dd = item.data;
      if (dd.status && dd.status !== "paid") continue;
      if (!isValidDonationTierId(dd.tierId)) continue;
      const amountUsd =
        typeof dd.amountUsd === "number" && Number.isFinite(dd.amountUsd)
          ? Math.round(dd.amountUsd * 100) / 100
          : 0;
      if (amountUsd <= 0) continue;

      const uid = typeof dd.uid === "string" ? dd.uid : "";
      const pub = publicMap.get(uid);
      const rawCustomPhoto =
        typeof pub?.customPhotoURL === "string" && pub.customPhotoURL.trim()
          ? pub.customPhotoURL.trim()
          : null;
      const fallbackPhoto =
        typeof dd.photoURL === "string" && dd.photoURL.trim()
          ? dd.photoURL.trim()
          : null;

      recentDonations.push({
        id: item.id,
        uid,
        displayName:
          (typeof pub?.displayName === "string" && pub.displayName.trim()) ||
          (typeof dd.displayName === "string" && dd.displayName.trim()) ||
          "Supporter",
        username:
          typeof pub?.username === "string" && pub.username.trim()
            ? pub.username.trim()
            : null,
        photoURL:
          rawCustomPhoto === "none" ? null : rawCustomPhoto || fallbackPhoto,
        tierId: dd.tierId,
        quantity:
          typeof dd.quantity === "number" && Number.isFinite(dd.quantity)
            ? Math.max(1, Math.round(dd.quantity))
            : 1,
        amountUsd,
        note:
          typeof dd.note === "string" && dd.note.trim()
            ? dd.note.trim().slice(0, 160)
            : null,
        createdAt:
          typeof dd.createdAt === "number" && Number.isFinite(dd.createdAt)
            ? dd.createdAt
            : 0,
      });
    }

    recentDonations.sort((a, b) => b.createdAt - a.createdAt);

    const payload: DonationsBoardResponse = {
      supporters: supporters.slice(0, 100),
      recentDonations: recentDonations.slice(0, 20),
      totals: {
        totalRaisedUsd: Math.round(totalRaisedUsd * 100) / 100,
        totalSupporters: supporters.length,
        totalTreats,
      },
      generatedAt: Date.now(),
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=10, s-maxage=15",
      },
    });
  } catch (err) {
    console.error("[/api/donations GET] Error:", err);
    return NextResponse.json(
      { error: "Failed to load supporter leaderboard." },
      { status: 500 },
    );
  }
}

/**
 * Records a verified Buy Me a Coffee treat donation, updates the supporter's
 * Firestore profile & public_profiles badge, and adds them to the Supporter Leaderboard.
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
        { error: "Sign in to support AscentLab and earn your profile badge." },
        { status: 401 },
      );
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return NextResponse.json(
        { error: "Invalid session token. Please sign in again." },
        { status: 401 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      tierId?: unknown;
      quantity?: unknown;
      note?: unknown;
    };

    if (!isValidDonationTierId(body.tierId)) {
      return NextResponse.json(
        { error: "Please choose a valid treat tier." },
        { status: 400 },
      );
    }

    const tierId: DonationTierId = body.tierId;
    const tier = DONATION_TIER_MAP[tierId];
    const quantity =
      typeof body.quantity === "number" && Number.isFinite(body.quantity)
        ? Math.max(1, Math.min(20, Math.round(body.quantity)))
        : 1;
    const note =
      typeof body.note === "string"
        ? body.note.replace(/\s+/g, " ").trim().slice(0, 160)
        : "";

    const [userDoc, pubDoc] = await Promise.all([
      adminGetDoc(`users/${verified.uid}`),
      adminGetDoc(`public_profiles/${verified.uid}`),
    ]);

    if (userDoc && Boolean(userDoc.isSuspended)) {
      return NextResponse.json(
        { error: "Suspended accounts cannot submit donations." },
        { status: 403 },
      );
    }

    const amountUsd = Math.round(tier.priceUsd * quantity * 100) / 100;
    const amountCents = Math.round(amountUsd * 100);
    const nowMs = Date.now();
    const donationId = `don_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

    const polarToken = (process.env.POLAR_ACCESS_TOKEN ?? "").trim();
    if (!polarToken) {
      return NextResponse.json(
        {
          error:
            "Polar payment gateway is not configured on this server yet. Set POLAR_ACCESS_TOKEN in your server secrets.",
        },
        { status: 503 },
      );
    }

    const serverMode = (process.env.POLAR_SERVER ?? "production")
      .trim()
      .toLowerCase();
    const apiBase =
      serverMode === "sandbox"
        ? "https://sandbox-api.polar.sh"
        : "https://api.polar.sh";

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      request.headers.get("origin") ||
      "https://ai.ascentlab.workers.dev"
    ).replace(/\/+$/, "");

    // 1. Resolve the real Polar.sh one-time Pay-What-You-Want donation product
    const envProductMap: Record<DonationTierId, string | undefined> = {
      apple: process.env.POLAR_DONATION_APPLE,
      coffee: process.env.POLAR_DONATION_COFFEE,
      pizza: process.env.POLAR_DONATION_PIZZA,
      party: process.env.POLAR_DONATION_PARTY,
      diamond: process.env.POLAR_DONATION_DIAMOND,
    };

    const polarProductId = (
      envProductMap[tierId] ??
      process.env.POLAR_DONATION_PRODUCT ??
      "98c2faba-254c-4755-88d4-954f59080841"
    ).trim();

    if (!polarProductId) {
      return NextResponse.json(
        { error: "Polar donation product is not configured." },
        { status: 503 },
      );
    }

    // 2. Store a pending donation record (NOT counted on leaderboard until Polar webhook confirms `order.paid`)
    const displayName =
      (typeof pubDoc?.displayName === "string" && pubDoc.displayName.trim()) ||
      (typeof userDoc?.displayName === "string" && userDoc.displayName.trim()) ||
      verified.email?.split("@")[0] ||
      "Supporter";

    const photoURL =
      (typeof userDoc?.photoURL === "string" && userDoc.photoURL.trim()) ||
      null;

    await adminSetDoc(`donations/${donationId}`, {
      uid: verified.uid,
      displayName,
      photoURL,
      tierId,
      tierName: tier.name,
      quantity,
      amountUsd,
      note: note || null,
      status: "pending",
      provider: "polar",
      createdAt: nowMs,
    });

    // 3. Create real Polar.sh Checkout Session (exact same pattern as AscentLab Pro)
    const metadata: Record<string, string> = {
      kind: "donation",
      donationId,
      uid: verified.uid,
      tierId,
      quantity: String(quantity),
    };
    if (note) {
      metadata.note = note;
    }

    const baseCheckoutPayload: Record<string, unknown> = {
      products: [polarProductId],
      customer_email: verified.email || undefined,
      external_customer_id: verified.uid,
      success_url: `${siteUrl}/support?thanks=1&tier=${tierId}&qty=${quantity}&checkout_id={CHECKOUT_ID}`,
      metadata,
    };

    // Try pre-filling the exact treat amount first; if Polar rejects `amount` (e.g., 422),
    // immediately fall back to the exact AscentLab Pro payload (without `amount`).
    let checkoutRes = await fetch(`${apiBase}/v1/checkouts/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${polarToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...baseCheckoutPayload,
        amount: amountCents,
      }),
    });

    if (!checkoutRes.ok && checkoutRes.status === 422) {
      checkoutRes = await fetch(`${apiBase}/v1/checkouts/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${polarToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(baseCheckoutPayload),
      });
    }

    const checkoutJson = (await checkoutRes.json().catch(() => ({}))) as {
      url?: string;
      detail?: string | Array<{ msg?: string }>;
      error?: string;
    };

    if (!checkoutRes.ok || !checkoutJson.url) {
      const detailMsg = Array.isArray(checkoutJson.detail)
        ? checkoutJson.detail.map((d) => d.msg).filter(Boolean).join("; ")
        : typeof checkoutJson.detail === "string"
          ? checkoutJson.detail
          : checkoutJson.error;
      console.error(
        "[/api/donations] Polar checkout creation failed:",
        checkoutRes.status,
        checkoutJson,
      );
      return NextResponse.json(
        {
          error:
            detailMsg ||
            `Could not create Polar checkout session (HTTP ${checkoutRes.status}).`,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      ok: true,
      checkoutUrl: checkoutJson.url,
      donationId,
      amountUsd,
    });
  } catch (err) {
    console.error("[/api/donations POST] Error:", err);
    return NextResponse.json(
      { error: "Could not record your donation right now. Please try again." },
      { status: 500 },
    );
  }
}
