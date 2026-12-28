import { STUDIO_CONFIG } from "@/config/studioConfig";
import type { PaymentCurrency, PaymentProvider, PlanType } from "./types";
import {
  adminCommitWrites,
  adminGetDoc,
  toFirestoreValue,
} from "./firebaseAdmin";

export interface FulfillPaymentInput {
  paymentId: string;
  providerTransactionId?: string | null;
  expectedProvider?: PaymentProvider;
}

export interface FulfillPaymentResult {
  alreadyPaid: boolean;
  uid: string;
  planType: PlanType;
  planExpiresAt: Date | null;
}

/**
 * Computes the next AscentLab Pro expiration Date cleanly:
 * - Lifetime plans return `null` (never expires).
 * - Timed plans extend from `max(now, existingExpiresAt)` so renewing early never loses days.
 */
export function computeNewPlanExpiry(
  planType: PlanType,
  durationDays: number | null,
  existingExpiresAtMs: number | null,
): Date | null {
  if (planType === "lifetime" || durationDays === null) {
    return null;
  }
  const now = Date.now();
  const baseMs =
    existingExpiresAtMs && existingExpiresAtMs > now ? existingExpiresAtMs : now;
  return new Date(baseMs + Math.max(1, durationDays) * 24 * 60 * 60 * 1000);
}

/**
 * Idempotently fulfills a pending payment in Cloud Firestore using Firebase Admin privileges:
 * 1. Checks `payments/{paymentId}` — if already `"paid"`, returns immediately without double-extending.
 * 2. Atomically commits BOTH `payments/{paymentId}` (`status: "paid"`, `paidAt`) AND `users/{uid}`
 *    (`plan: "premium"`, `planType`, `planExpiresAt`, `streakFreezesLeft: 2`, `lastActiveAt`).
 */
export async function fulfillPaidPayment(
  input: FulfillPaymentInput,
): Promise<FulfillPaymentResult> {
  const paymentDoc = await adminGetDoc(`payments/${input.paymentId}`);
  if (!paymentDoc) {
    throw new Error(`Payment record "${input.paymentId}" not found.`);
  }

  const uid = typeof paymentDoc.uid === "string" ? paymentDoc.uid : "";
  const planType: PlanType =
    paymentDoc.planType === "yearly" || paymentDoc.planType === "lifetime"
      ? paymentDoc.planType
      : "monthly";

  if (!uid) {
    throw new Error(`Payment "${input.paymentId}" is missing a valid uid.`);
  }

  // Idempotency guard: duplicate webhook retries must never double-extend a subscription
  if (paymentDoc.status === "paid") {
    const existingUser = await adminGetDoc(`users/${uid}`);
    const existingExp =
      typeof existingUser?.planExpiresAt === "number"
        ? new Date(existingUser.planExpiresAt)
        : null;
    return {
      alreadyPaid: true,
      uid,
      planType,
      planExpiresAt: existingExp,
    };
  }

  const userDoc = await adminGetDoc(`users/${uid}`);
  const existingExpiresAtMs =
    typeof userDoc?.planExpiresAt === "number" ? userDoc.planExpiresAt : null;
  const existingFreezes =
    typeof userDoc?.streakFreezesLeft === "number"
      ? Math.round(userDoc.streakFreezesLeft)
      : 0;

  const planCfg = STUDIO_CONFIG.monetization.plans[planType];
  const nextExpiry = computeNewPlanExpiry(
    planType,
    planCfg.durationDays,
    existingExpiresAtMs,
  );
  const nextFreezes = Math.max(
    existingFreezes,
    STUDIO_CONFIG.monetization.proLimits.monthlyStreakFreezes,
  );
  const nowDate = new Date();

  await adminCommitWrites((docPrefix) => [
    {
      update: {
        name: `${docPrefix}/payments/${input.paymentId}`,
        fields: {
          status: toFirestoreValue("paid"),
          paidAt: toFirestoreValue(nowDate),
          ...(input.providerTransactionId
            ? {
                providerTransactionId: toFirestoreValue(
                  input.providerTransactionId.slice(0, 200),
                ),
              }
            : {}),
        },
      },
      updateMask: {
        fieldPaths: [
          "status",
          "paidAt",
          ...(input.providerTransactionId ? ["providerTransactionId"] : []),
        ],
      },
      currentDocument: { exists: true },
    },
    {
      update: {
        name: `${docPrefix}/users/${uid}`,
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
  ]);

  return {
    alreadyPaid: false,
    uid,
    planType,
    planExpiresAt: nextExpiry,
  };
}

export function getCanonicalPlanPrice(
  planType: PlanType,
  currency: PaymentCurrency,
): number {
  const cfg = STUDIO_CONFIG.monetization.plans[planType];
  return currency === "UZS" ? cfg.priceUzs : cfg.priceUsd;
}

export function isValidPaymentProvider(val: unknown): val is PaymentProvider {
  return (
    val === "polar" ||
    val === "payme" ||
    val === "click" ||
    val === "paddle" ||
    val === "stripe" ||
    val === "test"
  );
}
