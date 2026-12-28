import {
  DONATION_TIER_MAP,
  DONATION_TIERS,
  isValidDonationTierId,
  parseDonationSummary,
  type DonationTierId,
} from "@/lib/donations";
import {
  adminGetDoc,
  adminPatchDoc,
  adminSetDoc,
} from "@/lib/firebaseAdmin";

export interface FulfillDonationInput {
  donationId: string;
  uid: string;
  tierId: DonationTierId;
  quantity: number;
  note?: string | null;
  providerTransactionId?: string | null;
}

export interface FulfillDonationResult {
  alreadyPaid: boolean;
  donationId: string;
  uid: string;
  amountUsd: number;
  lastDonationLabel: string;
}

/**
 * Idempotently fulfills a verified paid Polar.sh Buy Me a Coffee donation:
 * - Marks `donations/{donationId}` as `status: "paid"`
 * - Atomically updates `users/{uid}` and `public_profiles/{uid}` with the supporter badge & totals
 */
export async function fulfillPaidDonation(
  input: FulfillDonationInput,
): Promise<FulfillDonationResult> {
  const { donationId, uid, tierId, note, providerTransactionId } = input;
  const quantity = Math.max(1, Math.min(20, Math.round(input.quantity || 1)));
  if (!isValidDonationTierId(tierId)) {
    throw new Error(`Invalid donation tierId: ${String(tierId)}`);
  }

  const tier = DONATION_TIER_MAP[tierId];
  const amountUsd = Math.round(tier.priceUsd * quantity * 100) / 100;
  const lastDonationLabel =
    quantity === 1
      ? `${tier.pastTenseLabel} ${tier.emoji}`
      : `Bought ${quantity}× ${tier.pluralName} ${tier.emoji}`;

  // Idempotency guard: if this donationId is already marked paid, do not double-count
  const existingDonation = await adminGetDoc(`donations/${donationId}`);
  if (existingDonation && existingDonation.status === "paid") {
    return {
      alreadyPaid: true,
      donationId,
      uid,
      amountUsd,
      lastDonationLabel,
    };
  }

  const [userDoc, pubDoc] = await Promise.all([
    adminGetDoc(`users/${uid}`),
    adminGetDoc(`public_profiles/${uid}`),
  ]);

  const nowMs = Date.now();
  const prevSummary =
    parseDonationSummary(userDoc) ?? parseDonationSummary(pubDoc);
  const nextTotalUsd =
    Math.round(((prevSummary?.totalDonatedUsd ?? 0) + amountUsd) * 100) / 100;
  const nextCount = (prevSummary?.donationCount ?? 0) + 1;
  const nextTreats: Record<string, number> = {};
  for (const t of DONATION_TIERS) {
    const existing = prevSummary?.treats[t.id] ?? 0;
    if (existing > 0) nextTreats[t.id] = existing;
  }
  nextTreats[tierId] = (nextTreats[tierId] ?? 0) + quantity;

  const displayName =
    (typeof pubDoc?.displayName === "string" && pubDoc.displayName.trim()) ||
    (typeof userDoc?.displayName === "string" && userDoc.displayName.trim()) ||
    "Supporter";

  const photoURL =
    (typeof userDoc?.photoURL === "string" && userDoc.photoURL.trim()) || null;

  const cleanNote =
    typeof note === "string" && note.trim()
      ? note.replace(/\s+/g, " ").trim().slice(0, 160)
      : null;

  await adminSetDoc(`donations/${donationId}`, {
    uid,
    displayName,
    photoURL,
    tierId,
    tierName: tier.name,
    quantity,
    amountUsd,
    note: cleanNote,
    status: "paid",
    provider: "polar",
    providerTransactionId: providerTransactionId ?? null,
    createdAt:
      typeof existingDonation?.createdAt === "number"
        ? existingDonation.createdAt
        : nowMs,
    paidAt: nowMs,
  });

  const profilePatch: Record<string, unknown> = {
    totalDonatedUsd: nextTotalUsd,
    donationCount: nextCount,
    donationTreats: nextTreats,
    lastDonationLabel,
    lastDonationAt: nowMs,
    ...(cleanNote ? { lastDonationNote: cleanNote } : {}),
  };

  await Promise.all([
    adminPatchDoc(`users/${uid}`, profilePatch),
    adminPatchDoc(`public_profiles/${uid}`, {
      displayName,
      totalDonatedUsd: nextTotalUsd,
      donationCount: nextCount,
      donationTreats: nextTreats,
      lastDonationLabel,
      lastDonationAt: nowMs,
    }),
  ]);

  return {
    alreadyPaid: false,
    donationId,
    uid,
    amountUsd,
    lastDonationLabel,
  };
}
