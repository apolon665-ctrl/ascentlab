"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Award,
  Coffee,
  Compass,
  Crown,
  Flame,
  Layers,
  Mountain,
  RefreshCw,
  Search,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Target,
  Trophy,
  UserCog,
  Users,
  X,
  Zap,
} from "lucide-react";
import { STUDIO_CONFIG } from "@/config/studioConfig";
import { useAppearance } from "@/context/AppearanceContext";
import { useAuth } from "@/context/AuthContext";
import {
  DONATION_TIERS,
  formatSupporterBadge,
} from "@/lib/donations";
import {
  SUMMIT_TIERS,
  type LeaderboardEntry,
  type LeaderboardResponse,
  type SummitTierId,
} from "@/lib/leaderboard";
import { STUDY_LEVELS, type StudyLevel } from "@/lib/types";
import {
  AnimatedNumber,
  MODAL_CARD_TRANSITION,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { AppShell } from "./AppShell";
import { CustomTitleBadge } from "./CustomTitleBadge";
import { Skeleton } from "./Skeleton";
import { UserAvatar } from "./UserAvatar";

type LeaderboardTab = "xp" | "clarity" | "streak" | "sessions";

const TABS: ReadonlyArray<{
  id: LeaderboardTab;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof Mountain;
}> = [
  {
    id: "xp",
    label: "Summit Climb",
    shortLabel: "Summit",
    description: "Overall Ascent XP (Clarity + Consistency + Sessions)",
    icon: Mountain,
  },
  {
    id: "clarity",
    label: "Clarity Masters",
    shortLabel: "Clarity",
    description: "Highest average Feynman Clarity Score",
    icon: Award,
  },
  {
    id: "streak",
    label: "Streak Legends",
    shortLabel: "Streaks",
    description: "Longest consecutive active teaching streaks",
    icon: Flame,
  },
  {
    id: "sessions",
    label: "Most Dedicated",
    shortLabel: "Sessions",
    description: "Most graded teaching sessions completed",
    icon: Layers,
  },
];

function getTierIcon(id: SummitTierId) {
  switch (id) {
    case "everest_summit":
      return Crown;
    case "alpine_peak":
      return Zap;
    case "cloud_ridge":
      return Mountain;
    case "timberline":
      return Compass;
    default:
      return Target;
  }
}

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

function RoleTitleBadge({
  role,
  size = "sm",
}: {
  role: "owner" | "admin" | null;
  size?: "sm" | "md";
}) {
  if (!role) return null;
  const isOwner = role === "owner";
  const sizeClass =
    size === "md"
      ? "px-2.5 py-0.5 text-[10px]"
      : "px-2 py-0.5 text-[9px]";
  const iconClass = size === "md" ? "h-3 w-3 shrink-0" : "h-2.5 w-2.5 shrink-0";

  return (
    <span
      className={`${
        isOwner ? "role-badge-owner" : "role-badge-admin"
      } ${sizeClass}`}
    >
      {isOwner ? (
        <Crown className={iconClass} aria-hidden="true" />
      ) : (
        <ShieldCheck className={iconClass} aria-hidden="true" />
      )}
      <span>{isOwner ? "OWNER" : "ADMIN"}</span>
      {size === "md" && (
        <Sparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      )}
    </span>
  );
}

function ClimberAvatar({
  entry,
  size,
  fallbackRingClass,
}: {
  entry: LeaderboardEntry;
  size: 28 | 32 | 36 | 44 | 56 | 64 | 72 | 80;
  fallbackRingClass?: string;
}) {
  if (entry.roleBadge === "owner" || entry.roleBadge === "admin") {
    return (
      <div
        className={`role-avatar-halo ${
          entry.roleBadge === "owner"
            ? "role-avatar-halo-owner"
            : "role-avatar-halo-admin"
        }`}
      >
        <div className="role-avatar-inner">
          <UserAvatar
            name={entry.displayName}
            photoURL={entry.photoURL}
            size={size}
          />
        </div>
      </div>
    );
  }
  return (
    <UserAvatar
      name={entry.displayName}
      photoURL={entry.photoURL}
      size={size}
      className={fallbackRingClass}
    />
  );
}

function getRoleNameClass(role: "owner" | "admin" | null): string {
  if (role === "owner") return "role-name-owner";
  if (role === "admin") return "role-name-admin";
  return "text-[#F8FAFC]";
}

function getRivalGapText(
  myEntry: LeaderboardEntry,
  rivalEntry: LeaderboardEntry,
  tab: LeaderboardTab,
): string {
  switch (tab) {
    case "clarity": {
      const diff = Math.max(
        1,
        rivalEntry.averageClarityScore - myEntry.averageClarityScore + 1,
      );
      return `${diff} clarity ${diff === 1 ? "pt" : "pts"}`;
    }
    case "streak": {
      const diff = Math.max(1, rivalEntry.streakDays - myEntry.streakDays + 1);
      return `${diff} streak ${diff === 1 ? "day" : "days"}`;
    }
    case "sessions": {
      const diff = Math.max(
        1,
        rivalEntry.totalSessions - myEntry.totalSessions + 1,
      );
      return `${diff} ${diff === 1 ? "session" : "sessions"}`;
    }
    default: {
      const diff = Math.max(1, rivalEntry.ascentXp - myEntry.ascentXp + 1);
      return `${formatNumber(diff)} XP`;
    }
  }
}

function getMetricForTab(
  entry: LeaderboardEntry,
  tab: LeaderboardTab,
): { primary: string; sub: string } {
  switch (tab) {
    case "clarity":
      return {
        primary: `${entry.averageClarityScore}/100`,
        sub: `Best ${entry.bestClarityScore}`,
      };
    case "streak":
      return {
        primary: `${entry.streakDays}d`,
        sub: `${entry.totalSessions} sessions`,
      };
    case "sessions":
      return {
        primary: `${entry.totalSessions}`,
        sub: `${entry.averageClarityScore} avg`,
      };
    default:
      return {
        primary: `${formatNumber(entry.altitudeMeters)}m`,
        sub: `${formatNumber(entry.ascentXp)} XP`,
      };
  }
}

export function LeaderboardView() {
  const { user, publicProfile } = useAuth();
  const { appearance } = useAppearance();
  const prefersReduced = useReducedMotion();

  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<LeaderboardTab>("xp");
  const [levelFilter, setLevelFilter] = useState<StudyLevel | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClimber, setSelectedClimber] =
    useState<LeaderboardEntry | null>(null);

  const modalRef = useRef<HTMLDialogElement | null>(null);
  const modalCardRef = useRef<HTMLDivElement | null>(null);

  const fetchBoard = useCallback(async () => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/leaderboard", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as LeaderboardResponse;
      setData(json);
    } catch {
      setErrorMessage("Could not load the Summit Leaderboard right now.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/leaderboard", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<LeaderboardResponse>;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setErrorMessage(null);
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage("Could not load the Summit Leaderboard right now.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dialog = modalRef.current;
    if (!dialog) return;
    if (selectedClimber && !dialog.open) {
      dialog.showModal();
    }
  }, [selectedClimber]);

  const sortedEntries = useMemo(() => {
    const raw = data?.entries ?? [];
    const copy = [...raw];
    copy.sort((a, b) => {
      if (activeTab === "clarity") {
        // Put learners with >= 1 graded session ahead of 0-session learners
        const aHas = a.totalSessions > 0 ? 1 : 0;
        const bHas = b.totalSessions > 0 ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        if (b.averageClarityScore !== a.averageClarityScore) {
          return b.averageClarityScore - a.averageClarityScore;
        }
        if (b.bestClarityScore !== a.bestClarityScore) {
          return b.bestClarityScore - a.bestClarityScore;
        }
        return b.totalSessions - a.totalSessions;
      }
      if (activeTab === "streak") {
        if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
        return b.ascentXp - a.ascentXp;
      }
      if (activeTab === "sessions") {
        if (b.totalSessions !== a.totalSessions) {
          return b.totalSessions - a.totalSessions;
        }
        return b.averageClarityScore - a.averageClarityScore;
      }
      if (b.ascentXp !== a.ascentXp) return b.ascentXp - a.ascentXp;
      if (b.averageClarityScore !== a.averageClarityScore) {
        return b.averageClarityScore - a.averageClarityScore;
      }
      return b.totalSessions - a.totalSessions;
    });
    return copy;
  }, [activeTab, data?.entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, "");
    return sortedEntries.filter((entry) => {
      if (levelFilter !== "All" && entry.studyLevel !== levelFilter) {
        return false;
      }
      if (q) {
        const hay = `${entry.displayName} ${entry.username ?? ""} ${entry.bio ?? ""} ${entry.tier.name} ${entry.roleBadge ?? ""} ${entry.customTitle?.label ?? ""} ${entry.customTitle?.preset ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [levelFilter, searchQuery, sortedEntries]);

  // Global rank map (1-based across the current ranking lens)
  const rankMap = useMemo(() => {
    const map = new Map<string, number>();
    sortedEntries.forEach((e, idx) => map.set(e.uid, idx + 1));
    return map;
  }, [sortedEntries]);

  const myEntryIndex = useMemo(() => {
    if (!user) return -1;
    return sortedEntries.findIndex((e) => e.uid === user.uid);
  }, [sortedEntries, user]);

  const myEntry = myEntryIndex >= 0 ? sortedEntries[myEntryIndex] : null;
  const rivalEntry = myEntryIndex > 0 ? sortedEntries[myEntryIndex - 1] : null;

  const showPodium =
    !searchQuery.trim() && levelFilter === "All" && filteredEntries.length >= 1;
  const podiumTop3 = showPodium ? filteredEntries.slice(0, 3) : [];
  const listEntries = showPodium ? filteredEntries.slice(3) : filteredEntries;

  const isBeige = false;
  const isWhite = appearance === "white";

  const mountainStroke = isBeige
    ? "rgba(158, 71, 34, 0.24)"
    : isWhite
      ? "rgba(109, 40, 217, 0.18)"
      : "rgba(196, 181, 253, 0.18)";
  const mountainFillPrimary = isBeige
    ? "rgba(154, 66, 32, 0.11)"
    : isWhite
      ? "rgba(109, 40, 217, 0.08)"
      : "rgba(124, 58, 237, 0.18)";
  const mountainFillSecondary = isBeige
    ? "rgba(184, 86, 44, 0.07)"
    : isWhite
      ? "rgba(147, 51, 234, 0.05)"
      : "rgba(217, 70, 239, 0.10)";

  // Podium visual order: #2 (left), #1 (center highest), #3 (right)
  const podiumSlots: Array<{
    entry: LeaderboardEntry;
    rank: 1 | 2 | 3;
    orderClass: string;
    heightClass: string;
    medalLabel: string;
    medalTone: string;
  }> = [];
  if (podiumTop3[1]) {
    podiumSlots.push({
      entry: podiumTop3[1],
      rank: 2,
      orderClass: "order-2 sm:order-1 sm:mt-8",
      heightClass: "min-h-[210px]",
      medalLabel: "#2 · Silver Ridge",
      medalTone: isBeige
        ? "border-[#8C6D4F]/40 bg-[#E6D9C3] text-[#4A3522]"
        : isWhite
          ? "border-slate-300 bg-slate-100 text-slate-700"
          : "border-slate-300/35 bg-slate-400/15 text-slate-200",
    });
  }
  if (podiumTop3[0]) {
    podiumSlots.push({
      entry: podiumTop3[0],
      rank: 1,
      orderClass: "order-1 sm:order-2",
      heightClass: "min-h-[245px]",
      medalLabel: "#1 · Summit Leader",
      medalTone: isBeige
        ? "border-amber-700/40 bg-amber-600/18 text-amber-900"
        : isWhite
          ? "border-amber-500/40 bg-amber-100 text-amber-800"
          : "border-amber-400/45 bg-amber-400/18 text-amber-200",
    });
  }
  if (podiumTop3[2]) {
    podiumSlots.push({
      entry: podiumTop3[2],
      rank: 3,
      orderClass: "order-3 sm:mt-12",
      heightClass: "min-h-[195px]",
      medalLabel: "#3 · Bronze Ridge",
      medalTone: isBeige
        ? "border-[#9E4722]/35 bg-[#ECDAC3] text-[#7A2E14]"
        : isWhite
          ? "border-orange-300 bg-orange-50 text-orange-800"
          : "border-orange-400/35 bg-orange-500/15 text-orange-200",
    });
  }

  return (
    <AppShell>
      <div className="space-y-6 pb-12">
        {/* Stylized Topographic Mountain Summit Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#130D20] p-6 sm:p-8">
          {/* Custom SVG Topographic Mountain Range Backdrop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 960 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 w-full opacity-90"
          >
            <path
              d="M0 220 L0 165 L140 108 L260 154 L415 58 L540 132 L685 36 L825 124 L960 88 L960 220 Z"
              fill={mountainFillSecondary}
            />
            <path
              d="M0 220 L0 185 L180 128 L310 172 L480 42 L615 144 L765 78 L960 156 L960 220 Z"
              fill={mountainFillPrimary}
              stroke={mountainStroke}
              strokeWidth="1.5"
            />
            {/* Seasonal Snow-Capped Summit Peaks */}
            {STUDIO_CONFIG.seasonalTheme.christmasEnabled && (
              <>
                <polygon
                  points="480,42 442,71 462,67 478,78 495,66 516,70"
                  fill="rgba(224,242,254,0.38)"
                />
                <polygon
                  points="685,36 655,58 674,55 686,63 700,55 714,58"
                  fill="rgba(224,242,254,0.28)"
                />
                <polygon
                  points="765,78 738,91 756,89 768,96 781,88 794,92"
                  fill="rgba(224,242,254,0.3)"
                />
              </>
            )}
            <line
              x1="480"
              y1="14"
              x2="480"
              y2="42"
              stroke={mountainStroke}
              strokeDasharray="3 3"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#A855F7]/35 bg-[#7C3AED]/15 px-3 py-1 text-[11px] font-semibold text-[#C4B5FD]">
                  <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>AscentLab Summit · Live Mastery Rankings</span>
                </div>
                {STUDIO_CONFIG.seasonalTheme.christmasEnabled && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/30 bg-sky-400/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                    <Snowflake className="h-3 w-3 text-[#BAE6FD]" aria-hidden="true" />
                    <span>Winter Summit</span>
                  </div>
                )}
              </div>
              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-3xl">
                The Ascent Leaderboard
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
                Every Feynman explanation you teach clearly pushes your altitude
                higher — from <strong className="text-[#F8FAFC]">Base Camp (0m)</strong>{" "}
                all the way to{" "}
                <strong className="text-[#C4B5FD]">Everest Summit (8,848m)</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isRefreshing}
                onClick={() => void fetchBoard()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#1a1229] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/35 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#C4B5FD] ${
                    isRefreshing ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
              <Link
                href="/studio"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Climb Higher</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Live Community Elevation Telemetry */}
          <div className="relative z-10 mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {
                label: "Active Climbers",
                num: data?.community.totalClimbers ?? null,
                suffix: "",
                icon: Users,
              },
              {
                label: "Sessions Graded",
                num: data?.community.totalSessionsGraded ?? null,
                suffix: "",
                icon: Layers,
              },
              {
                label: "Community Clarity",
                num: data?.community.communityAvgClarity ?? null,
                suffix: "/100",
                icon: Award,
              },
              {
                label: "Top Elevation",
                num: data?.community.topAltitudeMeters ?? null,
                suffix: "m",
                icon: Mountain,
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/[0.08] bg-[#1a1229]/85 px-3.5 py-2.5 backdrop-blur-md"
                >
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#94A3B8]">
                    <span>{stat.label}</span>
                    <Icon
                      className="h-3.5 w-3.5 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 font-mono text-lg font-bold tracking-tight text-[#F8FAFC]">
                    {stat.num !== null ? (
                      <>
                        <AnimatedNumber
                          value={stat.num}
                          format={formatNumber}
                        />
                        {stat.suffix}
                      </>
                    ) : (
                      "—"
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Personal Altitude & Next Rival Card */}
        {user && myEntry ? (
          <section
            aria-label="Your current ascent status"
            className={`relative overflow-hidden rounded-2xl border bg-[#130D20] p-4 sm:p-5 ${
              myEntry.roleBadge === "owner"
                ? "role-card-owner"
                : myEntry.roleBadge === "admin"
                  ? "role-card-admin"
                  : "border-purple-400/30"
            }`}
          >
            {myEntry.roleBadge && (
              <span aria-hidden="true" className="role-card-sheen" />
            )}
            <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex items-center gap-3.5">
                <div className="relative">
                  <ClimberAvatar entry={myEntry} size={56} />
                  <span className="absolute -right-1 -bottom-1 z-10 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-1.5 font-mono text-[10px] font-bold text-white ring-2 ring-[#130D20]">
                    #{myEntryIndex + 1}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={`text-sm font-bold ${getRoleNameClass(
                        myEntry.roleBadge,
                      )}`}
                    >
                      Your Summit Position
                    </p>
                    <RoleTitleBadge role={myEntry.roleBadge} size="sm" />
                    {myEntry.customTitle && (
                      <CustomTitleBadge title={myEntry.customTitle} size="sm" />
                    )}
                    <span className="rounded-md border border-[#A855F7]/35 bg-[#7C3AED]/15 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">
                      {myEntry.tier.name} · {formatNumber(myEntry.altitudeMeters)}m
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    {rivalEntry ? (
                      <>
                        Just{" "}
                        <strong className="font-mono text-[#F8FAFC]">
                          {getRivalGapText(myEntry, rivalEntry, activeTab)}
                        </strong>{" "}
                        behind{" "}
                        <strong className="text-[#C4B5FD]">
                          {rivalEntry.username
                            ? `@${rivalEntry.username}`
                            : rivalEntry.displayName}
                        </strong>{" "}
                        (#{myEntryIndex}) — one sharp session can pass them!
                      </>
                    ) : (
                      <>
                        You hold the{" "}
                        <strong className="text-[#F8FAFC]">#1 Summit Crown</strong>{" "}
                        in this category! Keep your streak burning to defend it.
                      </>
                    )}
                  </p>
                  {myEntry.tier.nextTierXp && (
                    <div className="mt-2.5 max-w-sm">
                      <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                        <span>{formatNumber(myEntry.ascentXp)} XP</span>
                        <span>
                          Next tier: {formatNumber(myEntry.tier.nextTierXp)} XP
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1a1229]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF] transition-all duration-500"
                          style={{
                            width: `${Math.max(
                              6,
                              Math.min(
                                100,
                                Math.round(
                                  ((myEntry.ascentXp - myEntry.tier.minXp) /
                                    Math.max(
                                      1,
                                      myEntry.tier.nextTierXp -
                                        myEntry.tier.minXp,
                                    )) *
                                    100,
                                ),
                              ),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/settings"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#1a1229] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/35"
                >
                  <UserCog
                    className="h-3.5 w-3.5 text-[#C4B5FD]"
                    aria-hidden="true"
                  />
                  <span>
                    {publicProfile.username
                      ? `@${publicProfile.username}`
                      : "Claim @username & Photo"}
                  </span>
                </Link>
              </div>
            </div>
          </section>
        ) : !user ? (
          <section className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#130D20] px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-[#F8FAFC]">
                Ready to claim your @username &amp; start climbing?
              </p>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Create a free account to earn Ascent XP, unlock mountain tiers,
                and showcase your custom avatar on the Summit Leaderboard.
              </p>
            </div>
            <Link
              href="/auth?next=/leaderboard"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Join the Climb</span>
            </Link>
          </section>
        ) : null}

        {/* Ranking Lens Tabs + Search + Study Level Filters */}
        <section
          aria-label="Leaderboard controls"
          className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#130D20] p-4"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Ranking lenses"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#0D0916] p-1 sm:flex sm:flex-wrap"
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active ? "text-white" : "text-[#94A3B8] hover:text-[#F8FAFC]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="leaderboard-lens-pill"
                        transition={SNAPPY_SPRING}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-0 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="relative z-10 hidden sm:inline">
                      {tab.label}
                    </span>
                    <span className="relative z-10 sm:hidden">
                      {tab.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <label htmlFor="leaderboard-search" className="visually-hidden">
                Search climbers by name or username
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                id="leaderboard-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search @username or name..."
                className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-3 pl-10 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter by study level"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(["All", ...STUDY_LEVELS] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={levelFilter === lvl}
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    levelFilter === lvl
                      ? "border-purple-400/40 bg-[#1B1530] text-[#F8FAFC]"
                      : "border-white/[0.08] bg-[#1a1229]/70 text-[#94A3B8] hover:border-purple-400/25 hover:text-[#F8FAFC]"
                  }`}
                >
                  {lvl === "All" ? "All Levels" : lvl}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              {TABS.find((t) => t.id === activeTab)?.description}
            </p>
          </div>
        </section>

        {/* Main Content: Skeleton / Error / Podium + Ladder */}
        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Skeleton className="h-56 rounded-2xl" />
              <Skeleton className="h-64 rounded-2xl" />
              <Skeleton className="h-52 rounded-2xl" />
            </div>
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
            <Skeleton className="h-16 rounded-xl" />
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl border border-rose-500/30 bg-[#130D20] p-8 text-center">
            <p className="text-sm font-semibold text-[#F8FAFC]">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={() => void fetchBoard()}
              className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try Again</span>
            </button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#130D20] p-10 text-center">
            <Mountain
              className="mx-auto h-8 w-8 text-[#C4B5FD]"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">
              No climbers match your filter
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Try clearing your search or switching to All Levels.
            </p>
          </div>
        ) : (
          <>
            {/* Creative 3-Peak Mountain Podium */}
            {podiumSlots.length > 0 && (
              <section aria-label="Top 3 summit climbers">
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
                  {podiumSlots.map((slot) => {
                    const { entry, rank } = slot;
                    const metric = getMetricForTab(entry, activeTab);
                    const TierIcon = getTierIcon(entry.tier.id);
                    const isMe = user?.uid === entry.uid;

                    return (
                      <button
                        key={entry.uid}
                        type="button"
                        onClick={() => setSelectedClimber(entry)}
                        className={`group relative flex flex-col items-center justify-between overflow-hidden rounded-3xl border p-5 text-center transition-all hover:-translate-y-1 ${slot.orderClass} ${slot.heightClass} ${
                          entry.roleBadge === "owner"
                            ? "role-card-owner bg-[#161128]"
                            : entry.roleBadge === "admin"
                              ? "role-card-admin bg-[#161128]"
                              : rank === 1
                                ? "border-[#D946EF]/50 bg-[#161128] shadow-[0_18px_50px_rgba(124,58,237,0.22)]"
                                : "border-white/[0.08] bg-[#130D20] hover:border-purple-400/35"
                        }`}
                      >
                        {entry.roleBadge && (
                          <span aria-hidden="true" className="role-card-sheen" />
                        )}

                        {/* Peak Elevation Ribbon */}
                        <span
                          className={`relative z-10 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${slot.medalTone}`}
                        >
                          {rank === 1 && (
                            <Crown className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{slot.medalLabel}</span>
                        </span>

                        {/* Avatar with Radiant Role Halo or Summit Ring */}
                        <div className="relative z-10 mt-4">
                          <ClimberAvatar
                            entry={entry}
                            size={rank === 1 ? 72 : 56}
                            fallbackRingClass={
                              rank === 1
                                ? "ring-4 ring-[#7C3AED]/45"
                                : "ring-2 ring-white/[0.12]"
                            }
                          />
                          {isMe && (
                            <span className="absolute -bottom-1.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-[#7C3AED] px-2 py-0.5 text-[9px] font-bold uppercase text-white">
                              You
                            </span>
                          )}
                        </div>

                        {/* Exclusive Shining Role & Custom Title Plaques */}
                        {(entry.roleBadge || entry.customTitle) && (
                          <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                            <RoleTitleBadge role={entry.roleBadge} size="md" />
                            {entry.customTitle && (
                              <CustomTitleBadge
                                title={entry.customTitle}
                                size={entry.roleBadge ? "sm" : "md"}
                              />
                            )}
                          </div>
                        )}

                        {/* Name, @handle & Badges */}
                        <div className="relative z-10 mt-2.5 w-full">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <p
                              className={`max-w-[190px] truncate text-sm font-extrabold tracking-tight ${getRoleNameClass(
                                entry.roleBadge,
                              )}`}
                            >
                              {entry.displayName}
                            </p>
                            {entry.isPro && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-[#A855F7]/40 bg-[#7C3AED]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                                <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                                PRO
                              </span>
                            )}
                            {entry.isVIP && (
                              <span className="rounded border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                                VIP
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[#C4B5FD]">
                            {entry.username
                              ? `@${entry.username}`
                              : entry.studyLevel}
                          </p>
                          {entry.bio && (
                            <p className="mt-1.5 line-clamp-1 text-[11px] text-[#94A3B8]">
                              {entry.bio}
                            </p>
                          )}
                        </div>

                        {/* Metric Highlight + Tier */}
                        <div className="relative z-10 mt-4 w-full rounded-2xl border border-white/[0.08] bg-[#1a1229] px-3 py-2.5">
                          <div className="flex items-baseline justify-center gap-1.5">
                            <span className="font-mono text-xl font-extrabold tracking-tight text-[#F8FAFC]">
                              {metric.primary}
                            </span>
                            <span className="font-mono text-[11px] text-[#94A3B8]">
                              {metric.sub}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] text-[#94A3B8]">
                            <span className="inline-flex items-center gap-1 font-medium text-[#C4B5FD]">
                              <TierIcon className="h-3 w-3" aria-hidden="true" />
                              {entry.tier.name}
                            </span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-0.5 font-mono">
                              <Flame
                                className="h-3 w-3 text-amber-300"
                                aria-hidden="true"
                              />
                              {entry.streakDays}d
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Full Climbing Ladder */}
            {listEntries.length > 0 && (
              <section
                aria-label="Ranked climbers list"
                className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20]"
              >
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 text-xs font-semibold text-[#94A3B8] sm:px-5">
                  <span>
                    {showPodium ? "Climbing the Ridge" : "Filtered Climbers"} (
                    {listEntries.length})
                  </span>
                  <span className="hidden sm:inline">
                    Click any climber to inspect their expedition card
                  </span>
                </div>

                <ul className="divide-y divide-white/[0.06]">
                  {listEntries.map((entry) => {
                    const rank = rankMap.get(entry.uid) ?? 0;
                    const metric = getMetricForTab(entry, activeTab);
                    const TierIcon = getTierIcon(entry.tier.id);
                    const isMe = user?.uid === entry.uid;

                    return (
                      <li key={entry.uid}>
                        <button
                          type="button"
                          onClick={() => setSelectedClimber(entry)}
                          className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors sm:flex-nowrap sm:px-5 ${
                            entry.roleBadge === "owner"
                              ? "role-row-owner"
                              : entry.roleBadge === "admin"
                                ? "role-row-admin"
                                : isMe
                                  ? "bg-[#1B1530]/75 hover:bg-[#1B1530]"
                                  : "hover:bg-[#1a1229]/75"
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <span
                              className={`w-8 shrink-0 text-center font-mono text-sm font-bold ${
                                entry.roleBadge === "owner"
                                  ? "text-amber-300"
                                  : entry.roleBadge === "admin"
                                    ? "text-sky-300"
                                    : "text-[#94A3B8]"
                              }`}
                            >
                              #{rank}
                            </span>

                            <ClimberAvatar entry={entry} size={44} />

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`truncate text-sm font-bold ${getRoleNameClass(
                                    entry.roleBadge,
                                  )}`}
                                >
                                  {entry.displayName}
                                </span>
                                <RoleTitleBadge role={entry.roleBadge} size="sm" />
                                {entry.customTitle && (
                                  <CustomTitleBadge
                                    title={entry.customTitle}
                                    size="sm"
                                  />
                                )}
                                {isMe && (
                                  <span className="rounded bg-[#7C3AED] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                    You
                                  </span>
                                )}
                                {entry.isPro && (
                                  <span className="inline-flex items-center gap-0.5 rounded border border-[#A855F7]/40 bg-[#7C3AED]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                                    <Crown
                                      className="h-2.5 w-2.5"
                                      aria-hidden="true"
                                    />
                                    PRO
                                  </span>
                                )}
                                {entry.isVIP && (
                                  <span className="rounded border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                                    VIP
                                  </span>
                                )}
                              </div>

                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                                {entry.username && (
                                  <span className="font-mono text-[#C4B5FD]">
                                    @{entry.username}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-[11px]">
                                  <TierIcon
                                    className="h-3 w-3 text-[#C4B5FD]"
                                    aria-hidden="true"
                                  />
                                  {entry.tier.name}
                                </span>
                                <span className="hidden sm:inline">•</span>
                                <span className="hidden text-[11px] sm:inline">
                                  {entry.studyLevel}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right Stats Pills */}
                          <div className="flex shrink-0 items-center gap-3 pl-11 sm:pl-0">
                            <div className="hidden text-right md:block">
                              <p className="font-mono text-xs font-semibold text-[#F8FAFC]">
                                {entry.averageClarityScore}/100
                              </p>
                              <p className="text-[10px] text-[#94A3B8]">
                                Avg Clarity
                              </p>
                            </div>
                            <div className="hidden text-right md:block">
                              <p className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#F8FAFC]">
                                <Flame
                                  className="h-3 w-3 text-amber-300"
                                  aria-hidden="true"
                                />
                                {entry.streakDays}d
                              </p>
                              <p className="text-[10px] text-[#94A3B8]">
                                Streak
                              </p>
                            </div>
                            <div className="min-w-[84px] rounded-xl border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-right">
                              <p className="font-mono text-sm font-bold text-[#F8FAFC]">
                                {metric.primary}
                              </p>
                              <p className="font-mono text-[10px] text-[#C4B5FD]">
                                {metric.sub}
                              </p>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}

        {/* Mountain Tier Progression Guide */}
        <section
          aria-label="Ascent mountain elevation tiers"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                How Altitude &amp; Ascent XP Work
              </h2>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Earn Ascent XP from real Feynman clarity scores, daily streak
                momentum, and completed teaching rounds.
              </p>
            </div>
            <span className="rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 font-mono text-[11px] text-[#C4B5FD]">
              0m Base Camp → 8,848m Everest
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {SUMMIT_TIERS.map((tier) => {
              const Icon = getTierIcon(tier.id);
              const isMyTier = myEntry?.tier.id === tier.id;
              return (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-3 ${
                    isMyTier
                      ? "border-[#7C3AED] bg-[#1B1530]"
                      : "border-white/[0.08] bg-[#1a1229]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <Icon
                      className="h-4 w-4 text-[#C4B5FD]"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#94A3B8]">
                      {formatNumber(tier.minXp)}+ XP
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#F8FAFC]">
                    {tier.name}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-snug text-[#94A3B8]">
                    {tier.tagline}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Interactive Climber Expedition Card Modal */}
      <dialog
        ref={modalRef}
        aria-labelledby="climber-modal-title"
        onCancel={(e) => {
          e.preventDefault();
          setSelectedClimber(null);
        }}
        onClick={(e) => {
          if (
            modalCardRef.current &&
            !modalCardRef.current.contains(e.target as Node)
          ) {
            setSelectedClimber(null);
          }
        }}
        className="studio-modal"
      >
        <AnimatePresence
          onExitComplete={() => {
            if (modalRef.current?.open) {
              modalRef.current.close();
            }
          }}
        >
          {selectedClimber && (
            <motion.div
              key={selectedClimber.uid}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="flex min-h-full w-full items-center justify-center p-4"
            >
              <motion.div
                ref={modalCardRef}
                initial={
                  prefersReduced
                    ? { opacity: 1, scale: 1, y: 0 }
                    : { opacity: 0, scale: 0.96, y: 8 }
                }
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={
                  prefersReduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: 6 }
                }
                transition={MODAL_CARD_TRANSITION}
                className={`studio-modal-card relative w-full max-w-md overflow-hidden rounded-3xl border bg-[#130D20] p-6 text-[#F8FAFC] shadow-[0_28px_80px_rgba(0,0,0,0.85)] ${
                  selectedClimber.roleBadge === "owner"
                    ? "role-card-owner"
                    : selectedClimber.roleBadge === "admin"
                      ? "role-card-admin"
                      : "border-white/[0.1]"
                }`}
              >
              {selectedClimber.roleBadge && (
                <span aria-hidden="true" className="role-card-sheen" />
              )}
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <ClimberAvatar entry={selectedClimber} size={64} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2
                        id="climber-modal-title"
                        className={`truncate text-lg font-extrabold tracking-tight ${getRoleNameClass(
                          selectedClimber.roleBadge,
                        )}`}
                      >
                        {selectedClimber.displayName}
                      </h2>
                      <RoleTitleBadge
                        role={selectedClimber.roleBadge}
                        size="md"
                      />
                      {selectedClimber.customTitle && (
                        <CustomTitleBadge
                          title={selectedClimber.customTitle}
                          size="md"
                        />
                      )}
                      {selectedClimber.isPro && (
                        <span className="inline-flex items-center gap-0.5 rounded border border-[#A855F7]/40 bg-[#7C3AED]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                          <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                          PRO
                        </span>
                      )}
                      {selectedClimber.isVIP && (
                        <span className="rounded border border-fuchsia-400/35 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#F5D0FE]">
                          VIP
                        </span>
                      )}
                      {selectedClimber.donationSummary && (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                          <Coffee className="h-2.5 w-2.5" aria-hidden="true" />
                          Supporter
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-[#C4B5FD]">
                      {selectedClimber.username
                        ? `@${selectedClimber.username}`
                        : "Climber"}
                      {" · "}#{rankMap.get(selectedClimber.uid) ?? "—"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                      {selectedClimber.roleBadge === "owner"
                        ? `Platform Founder & Owner · ${selectedClimber.studyLevel}`
                        : selectedClimber.roleBadge === "admin"
                          ? `AscentLab Administrator · ${selectedClimber.studyLevel}`
                          : selectedClimber.studyLevel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close climber profile"
                  onClick={() => setSelectedClimber(null)}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#94A3B8] hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {selectedClimber.bio && (
                <p className="relative z-10 mt-4 rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2.5 text-xs leading-relaxed text-[#CBD5E1]">
                  &ldquo;{selectedClimber.bio}&rdquo;
                </p>
              )}

              {/* Buy Me a Coffee Supporter Profile Badge */}
              {selectedClimber.donationSummary && (
                <div className="relative z-10 mt-4 rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/12 via-orange-500/10 to-rose-500/12 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                      <Coffee className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                      {formatSupporterBadge(selectedClimber.donationSummary)}
                    </span>
                    <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-100">
                      ${selectedClimber.donationSummary.totalDonatedUsd.toLocaleString("en-US")}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DONATION_TIERS.filter(
                      (t) => (selectedClimber.donationSummary?.treats[t.id] ?? 0) > 0,
                    ).map((t) => {
                      const count = selectedClimber.donationSummary?.treats[t.id] ?? 0;
                      return (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#130D20]/75 px-2 py-0.5 text-[10px] font-semibold text-[#F8FAFC]"
                        >
                          <span>{t.emoji}</span>
                          <span>
                            {count}× {count === 1 ? t.name : t.pluralName}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Altitude Progress Bar */}
              <div className="relative z-10 mt-4 rounded-2xl border border-white/[0.08] bg-[#1a1229] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#C4B5FD]">
                    {selectedClimber.tier.name}
                  </span>
                  <span className="font-mono font-bold text-[#F8FAFC]">
                    {formatNumber(selectedClimber.altitudeMeters)}m / 8,848m
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#0D0916]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] to-[#D946EF]"
                    style={{
                      width: `${Math.max(
                        4,
                        Math.round(
                          (selectedClimber.altitudeMeters / 8848) * 100,
                        ),
                      )}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#94A3B8]">
                  {formatNumber(selectedClimber.ascentXp)} Ascent XP ·{" "}
                  {selectedClimber.tier.tagline}
                </p>
              </div>

              {/* 4 Core Mastery Metrics */}
              <div className="relative z-10 mt-4 grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: "Avg Clarity",
                    val: `${selectedClimber.averageClarityScore}/100`,
                  },
                  {
                    label: "Best Score",
                    val: `${selectedClimber.bestClarityScore}/100`,
                  },
                  {
                    label: "Daily Streak",
                    val: `${selectedClimber.streakDays} ${
                      selectedClimber.streakDays === 1 ? "day" : "days"
                    }`,
                  },
                  {
                    label: "Sessions",
                    val: String(selectedClimber.totalSessions),
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-xl border border-white/[0.08] bg-[#1a1229] px-3.5 py-2.5"
                  >
                    <p className="text-[11px] text-[#94A3B8]">{m.label}</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-[#F8FAFC]">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>
    </AppShell>
  );
}
