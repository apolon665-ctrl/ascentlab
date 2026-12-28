import { NextResponse } from "next/server";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import {
  adminCommitWrites,
  adminGetDoc,
  isFirebaseAdminConfigured,
  toFirestoreValue,
  verifyFirebaseIdToken,
} from "@/lib/firebaseAdmin";
import { computeNewPlanExpiry } from "@/lib/paymentFulfillment";
import type { PlanType } from "@/lib/types";

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function POST(request: Request) {
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: "Please sign in before redeeming an activation code." },
      { status: 401 },
    );
  }

  const verifiedUser = await verifyFirebaseIdToken(token);
  if (!verifiedUser) {
    return NextResponse.json(
      { error: "Your session expired. Sign in again to redeem your code." },
      { status: 401 },
    );
  }

  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server-side Firebase Admin credentials are not configured yet. Add FIREBASE_SERVICE_ACCOUNT_JSON to .env.local or your host secrets to enable promo code redemption.",
        code: "MISSING_FIREBASE_ADMIN_CREDENTIALS",
      },
      { status: 500 },
    );
  }

  let body: { code?: string };
  try {
    body = (await request.json()) as { code?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const normalizedCode = (body.code ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");

  if (normalizedCode.length < 3 || normalizedCode.length > 40) {
    return NextResponse.json(
      { error: "Enter a valid activation code (3–40 letters or numbers)." },
      { status: 400 },
    );
  }

  try {
    const promoDoc = await adminGetDoc(`promo_codes/${normalizedCode}`);
    if (!promoDoc) {
      return NextResponse.json(
        { error: `Activation code "${normalizedCode}" was not found.` },
        { status: 404 },
      );
    }

    if (promoDoc.active !== true) {
      return NextResponse.json(
        { error: `Activation code "${normalizedCode}" is currently inactive.` },
        { status: 400 },
      );
    }

    const maxUses =
      typeof promoDoc.maxUses === "number" ? Math.round(promoDoc.maxUses) : 1;
    const usedCount =
      typeof promoDoc.usedCount === "number"
        ? Math.round(promoDoc.usedCount)
        : 0;

    if (usedCount >= maxUses) {
      return NextResponse.json(
        {
          error: `Activation code "${normalizedCode}" has reached its maximum uses.`,
        },
        { status: 400 },
      );
    }

    // Prevent the same user from redeeming the same promo code more than once
    const existingRedemption = await adminGetDoc(
      `promo_codes/${normalizedCode}/redemptions/${verifiedUser.uid}`,
    );
    if (existingRedemption) {
      return NextResponse.json(
        { error: `You have already redeemed "${normalizedCode}".` },
        { status: 409 },
      );
    }

    const durationDays =
      typeof promoDoc.durationDays === "number" && promoDoc.durationDays >= 1
        ? Math.round(promoDoc.durationDays)
        : 30;
    const planType: PlanType =
      promoDoc.planType === "lifetime" || promoDoc.planType === "yearly"
        ? promoDoc.planType
        : "monthly";

    const userDoc = await adminGetDoc(`users/${verifiedUser.uid}`);
    const existingExpiresAtMs =
      typeof userDoc?.planExpiresAt === "number" ? userDoc.planExpiresAt : null;
    const existingFreezes =
      typeof userDoc?.streakFreezesLeft === "number"
        ? Math.round(userDoc.streakFreezesLeft)
        : 0;

    const nextExpiry = computeNewPlanExpiry(
      planType,
      planType === "lifetime" ? null : durationDays,
      existingExpiresAtMs,
    );
    const nextFreezes = Math.max(
      existingFreezes,
      STUDIO_CONFIG.monetization.proLimits.monthlyStreakFreezes,
    );

    const nowDate = new Date();
    const paymentId = `promo_${normalizedCode}_${Date.now()}_${verifiedUser.uid.slice(0, 6)}`;

    // Atomic multi-document commit:
    // 1. Create per-user redemption marker with `exists: false` precondition (blocks race conditions)
    // 2. Atomically increment `promo_codes/{code}.usedCount` by 1
    // 3. Upgrade `users/{uid}` to AscentLab Pro immediately (triggers frontend live onSnapshot!)
    // 4. Write a $0 promo receipt in `payments/{paymentId}` for transparent history
    await adminCommitWrites((docPrefix) => [
      {
        update: {
          name: `${docPrefix}/promo_codes/${normalizedCode}/redemptions/${verifiedUser.uid}`,
          fields: {
            uid: toFirestoreValue(verifiedUser.uid),
            email: toFirestoreValue(verifiedUser.email.slice(0, 200)),
            redeemedAt: toFirestoreValue(nowDate),
          },
        },
        currentDocument: { exists: false },
      },
      {
        transform: {
          document: `${docPrefix}/promo_codes/${normalizedCode}`,
          fieldTransforms: [
            {
              fieldPath: "usedCount",
              increment: { integerValue: "1" },
            },
          ],
        },
      },
      {
        update: {
          name: `${docPrefix}/users/${verifiedUser.uid}`,
          fields: {
            plan: toFirestoreValue("premium"),
            planType: toFirestoreValue(planType),
            planExpiresAt: toFirestoreValue(nextExpiry),
            streakFreezesLeft: toFirestoreValue(nextFreezes),
            lastActiveAt: toFirestoreValue(nowDate),
          },
        },
        updateMask: {
          fieldPaths: [
            "plan",
            "planType",
            "planExpiresAt",
            "streakFreezesLeft",
            "lastActiveAt",
          ],
        },
        currentDocument: { exists: true },
      },
      {
        update: {
          name: `${docPrefix}/payments/${paymentId}`,
          fields: {
            uid: toFirestoreValue(verifiedUser.uid),
            email: toFirestoreValue(verifiedUser.email.slice(0, 200)),
            amount: toFirestoreValue(0),
            currency: toFirestoreValue("USD"),
            provider: toFirestoreValue("promo"),
            status: toFirestoreValue("paid"),
            planType: toFirestoreValue(planType),
            providerTransactionId: toFirestoreValue(null),
            promoCode: toFirestoreValue(normalizedCode),
            createdAt: toFirestoreValue(nowDate),
            paidAt: toFirestoreValue(nowDate),
          },
        },
        currentDocument: { exists: false },
      },
    ]);

    return NextResponse.json({
      ok: true,
      code: normalizedCode,
      planType,
      durationDays: planType === "lifetime" ? null : durationDays,
      planExpiresAt: nextExpiry ? nextExpiry.toISOString() : null,
      message:
        planType === "lifetime"
          ? `Code "${normalizedCode}" applied — Lifetime AscentLab Pro unlocked!`
          : `Code "${normalizedCode}" applied — AscentLab Pro unlocked for ${durationDays} days!`,
    });
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status === 409 || status === 412) {
      return NextResponse.json(
        { error: `You have already redeemed "${normalizedCode}".` },
        { status: 409 },
      );
    }
    const message =
      err instanceof Error ? err.message : "Could not redeem activation code.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
