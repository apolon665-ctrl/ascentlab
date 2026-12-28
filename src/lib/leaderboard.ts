import type { DonationSummary } from "./donations";
import type { CustomTitle } from "./titles";
import type { StudyLevel } from "./types";

export type SummitTierId =
  | "base_camp"
  | "timberline"
  | "cloud_ridge"
  | "alpine_peak"
  | "everest_summit";

export interface SummitTier {
  id: SummitTierId;
  name: string;
  minXp: number;
  nextTierXp: number | null;
  badgeColor: string;
  tagline: string;
}

export const SUMMIT_TIERS: ReadonlyArray<SummitTier> = [
  {
    id: "base_camp",
    name: "Base Camp",
    minXp: 0,
    nextTierXp: 350,
    badgeColor: "#94A3B8",
    tagline: "Packing intuition for the climb",
  },
  {
    id: "timberline",
    name: "Timberline",
    minXp: 350,
    nextTierXp: 900,
    badgeColor: "#34D399",
    tagline: "Finding your voice above the trees",
  },
  {
    id: "cloud_ridge",
    name: "Cloud Ridge",
    minXp: 900,
    nextTierXp: 2000,
    badgeColor: "#38BDF8",
    tagline: "Breaking concepts into crystal clarity",
  },
  {
    id: "alpine_peak",
    name: "Alpine Peak",
    minXp: 2000,
    nextTierXp: 4200,
    badgeColor: "#A855F7",
    tagline: "Zero jargon, pure deep understanding",
  },
  {
    id: "everest_summit",
    name: "Everest Summit",
    minXp: 4200,
    nextTierXp: null,
    badgeColor: "#F59E0B",
    tagline: "Feynman Mastery Legend (8,848m)",
  },
] as const;

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  username: string | null;
  photoURL: string | null;
  studyLevel: StudyLevel;
  bio: string | null;
  totalSessions: number;
  averageClarityScore: number;
  bestClarityScore: number;
  streakDays: number;
  ascentXp: number;
  altitudeMeters: number;
  tier: SummitTier;
  isPro: boolean;
  isVIP: boolean;
  roleBadge: "owner" | "admin" | null;
  customTitle: CustomTitle | null;
  donationSummary: DonationSummary | null;
  lastActiveAt: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  community: {
    totalClimbers: number;
    totalSessionsGraded: number;
    communityAvgClarity: number;
    highestStreak: number;
    topAltitudeMeters: number;
  };
  generatedAt: number;
}

/**
 * Rewards authentic Feynman mastery (Clarity Score quality + consistency + sessions)
 * rather than spamming low-effort empty sessions.
 */
export function computeAscentXp(stats: {
  totalSessions: number;
  averageClarityScore: number;
  bestClarityScore: number;
  streakDays: number;
}): number {
  const sessions = Math.max(0, Math.round(stats.totalSessions));
  const avg = Math.max(0, Math.min(100, Math.round(stats.averageClarityScore)));
  const best = Math.max(0, Math.min(100, Math.round(stats.bestClarityScore)));
  const streak = Math.max(0, Math.round(stats.streakDays));

  if (sessions === 0 && streak === 0) return 0;

  const sessionBase = sessions * 45;
  const masteryBonus = Math.round(sessions * avg * 1.4);
  const peakBonus = best * 3;
  const streakBonus = streak * 70;

  return sessionBase + masteryBonus + peakBonus + streakBonus;
}

/**
 * Maps Ascent XP smoothly to mountain elevation in meters (0m Base Camp -> 8,848m Everest).
 */
export function computeAltitudeMeters(xp: number): number {
  const safeXp = Math.max(0, xp);
  if (safeXp === 0) return 0;
  if (safeXp >= 4200) {
    return Math.min(8848, 7200 + Math.round(((safeXp - 4200) / 2800) * 1648));
  }
  return Math.round((safeXp / 4200) * 7200);
}

export function getSummitTier(xp: number): SummitTier {
  const safeXp = Math.max(0, xp);
  for (let i = SUMMIT_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeXp >= SUMMIT_TIERS[i].minXp) {
      return SUMMIT_TIERS[i];
    }
  }
  return SUMMIT_TIERS[0];
}
