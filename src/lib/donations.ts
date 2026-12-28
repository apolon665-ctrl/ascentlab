export type DonationTierId = "apple" | "coffee" | "pizza" | "party" | "diamond";

export interface DonationTier {
  id: DonationTierId;
  name: string;
  pluralName: string;
  emoji: string;
  priceUsd: number;
  tagline: string;
  actionLabel: string;
  pastTenseLabel: string;
  accentFrom: string;
  accentTo: string;
}

export const DONATION_TIERS: readonly DonationTier[] = [
  {
    id: "apple",
    name: "Apple",
    pluralName: "Apples",
    emoji: "🍎",
    priceUsd: 1,
    tagline: "Crisp snack for late-night bug fixing",
    actionLabel: "Buy an Apple",
    pastTenseLabel: "Bought an Apple",
    accentFrom: "#F43F5E",
    accentTo: "#FB7185",
  },
  {
    id: "coffee",
    name: "Coffee",
    pluralName: "Coffees",
    emoji: "☕",
    priceUsd: 3,
    tagline: "Fuel a fresh sprint of AscentLab features",
    actionLabel: "Buy a Coffee",
    pastTenseLabel: "Bought a Coffee",
    accentFrom: "#F59E0B",
    accentTo: "#FBBF24",
  },
  {
    id: "pizza",
    name: "Pizza",
    pluralName: "Pizzas",
    emoji: "🍕",
    priceUsd: 7,
    tagline: "Power a full study-night build session",
    actionLabel: "Buy a Pizza",
    pastTenseLabel: "Bought a Pizza",
    accentFrom: "#FB923C",
    accentTo: "#F43F5E",
  },
  {
    id: "party",
    name: "Study Party",
    pluralName: "Study Parties",
    emoji: "🎂",
    priceUsd: 15,
    tagline: "Sponsor servers & AI credits for classmates",
    actionLabel: "Sponsor a Study Party",
    pastTenseLabel: "Sponsored a Study Party",
    accentFrom: "#A855F7",
    accentTo: "#EC4899",
  },
  {
    id: "diamond",
    name: "Diamond Backer",
    pluralName: "Diamond Packs",
    emoji: "💎",
    priceUsd: 30,
    tagline: "Hall-of-Fame patron keeping AscentLab free",
    actionLabel: "Become a Diamond Backer",
    pastTenseLabel: "Diamond Supporter",
    accentFrom: "#38BDF8",
    accentTo: "#818CF8",
  },
] as const;

export const DONATION_TIER_MAP: Record<DonationTierId, DonationTier> = {
  apple: DONATION_TIERS[0],
  coffee: DONATION_TIERS[1],
  pizza: DONATION_TIERS[2],
  party: DONATION_TIERS[3],
  diamond: DONATION_TIERS[4],
};

export function isValidDonationTierId(value: unknown): value is DonationTierId {
  return typeof value === "string" && value in DONATION_TIER_MAP;
}

export interface DonationSummary {
  totalDonatedUsd: number;
  donationCount: number;
  treats: Partial<Record<DonationTierId, number>>;
  lastDonationLabel: string | null;
  lastDonationAt: number | null;
}

export function parseDonationSummary(
  source: Record<string, unknown> | null | undefined,
): DonationSummary | null {
  if (!source) return null;
  const totalDonatedUsd =
    typeof source.totalDonatedUsd === "number" &&
    Number.isFinite(source.totalDonatedUsd) &&
    source.totalDonatedUsd > 0
      ? Math.round(source.totalDonatedUsd * 100) / 100
      : 0;
  if (totalDonatedUsd <= 0) return null;

  const donationCount =
    typeof source.donationCount === "number" &&
    Number.isFinite(source.donationCount) &&
    source.donationCount > 0
      ? Math.round(source.donationCount)
      : 1;

  const treats: Partial<Record<DonationTierId, number>> = {};
  const rawTreats = source.donationTreats;
  if (rawTreats && typeof rawTreats === "object" && !Array.isArray(rawTreats)) {
    for (const tier of DONATION_TIERS) {
      const count = (rawTreats as Record<string, unknown>)[tier.id];
      if (typeof count === "number" && Number.isFinite(count) && count > 0) {
        treats[tier.id] = Math.round(count);
      }
    }
  }

  const lastDonationLabel =
    typeof source.lastDonationLabel === "string" && source.lastDonationLabel.trim()
      ? source.lastDonationLabel.trim().slice(0, 80)
      : null;

  const lastDonationAt =
    typeof source.lastDonationAt === "number" && Number.isFinite(source.lastDonationAt)
      ? source.lastDonationAt
      : null;

  return {
    totalDonatedUsd,
    donationCount,
    treats,
    lastDonationLabel,
    lastDonationAt,
  };
}

/**
 * Returns a clean human-readable supporter badge phrase for profiles, e.g.:
 * "Bought 2× Coffee ☕" or "Bought a Coffee ☕ · 1× Apple 🍎"
 */
export function formatSupporterBadge(summary: DonationSummary | null): string | null {
  if (!summary || summary.totalDonatedUsd <= 0) return null;

  const parts: string[] = [];
  // Order from highest tier down to show most impressive treats first
  const ordered = [...DONATION_TIERS].reverse();
  for (const tier of ordered) {
    const qty = summary.treats[tier.id] ?? 0;
    if (qty > 0) {
      parts.push(
        qty === 1
          ? `${tier.emoji} ${tier.name}`
          : `${tier.emoji} ${qty}× ${tier.pluralName}`,
      );
    }
  }

  if (parts.length === 0) {
    return summary.lastDonationLabel ?? `Supporter ($${summary.totalDonatedUsd})`;
  }
  if (parts.length === 1) {
    const topTier = ordered.find((t) => (summary.treats[t.id] ?? 0) > 0)!;
    const qty = summary.treats[topTier.id] ?? 1;
    return qty === 1
      ? `${topTier.pastTenseLabel} ${topTier.emoji}`
      : `Bought ${qty}× ${topTier.pluralName} ${topTier.emoji}`;
  }
  return `Gifted ${parts.slice(0, 3).join(" · ")}`;
}

export interface DonationSupporterEntry {
  uid: string;
  displayName: string;
  username: string | null;
  photoURL: string | null;
  roleBadge: "owner" | "admin" | null;
  totalDonatedUsd: number;
  donationCount: number;
  treats: Partial<Record<DonationTierId, number>>;
  lastDonationLabel: string | null;
  lastDonationNote: string | null;
  lastDonationAt: number;
}

export interface RecentDonationItem {
  id: string;
  uid: string;
  displayName: string;
  username: string | null;
  photoURL: string | null;
  tierId: DonationTierId;
  quantity: number;
  amountUsd: number;
  note: string | null;
  createdAt: number;
}

export interface DonationsBoardResponse {
  supporters: DonationSupporterEntry[];
  recentDonations: RecentDonationItem[];
  totals: {
    totalRaisedUsd: number;
    totalSupporters: number;
    totalTreats: number;
  };
  generatedAt: number;
}
