"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Award,
  Clock,
  Cloud,
  Flame,
  Image as ImageIcon,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { useAppearance } from "@/context/AppearanceContext";
import { useAuth } from "@/context/AuthContext";
import {
  ALL_PERSONA_IDS,
  PERSONA_META,
  SUBJECT_TAGS,
  type PersonaId,
  type SavedSessionRecord,
  type SubjectTag,
} from "@/lib/types";
import {
  AnimatedNumber,
  InteractiveCard,
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import { AppShell } from "@/components/AppShell";
import { ClarityTrendChart } from "@/components/ClarityTrendChart";
import { ConfirmModal } from "@/components/ConfirmModal";
import { PersonaAvatar } from "@/components/PersonaAvatar";
import { SessionReplayModal } from "@/components/SessionReplayModal";
import { CardSkeleton, Skeleton } from "@/components/Skeleton";
import { formatDuration } from "@/components/StudioHeader";

function formatShortDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function normalizeThumb(raw: string | null): string | null {
  if (!raw) return null;
  return raw.startsWith("data:image/") ? raw : `data:image/jpeg;base64,${raw}`;
}

function MiniScoreRing({ score }: { score: number }) {
  const { appearance } = useAppearance();
  const ringGradId = useId();
  const r = 17;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.max(0, Math.min(100, score)) / 100) * circ;
  const trackStroke =
    appearance === "white"
      ? "rgba(17, 13, 31, 0.11)"
      : "rgba(255,255,255,0.08)";
  const stopA = appearance === "white" ? "#6D28D9" : "#7C3AED";
  const stopB = appearance === "white" ? "#9333EA" : "#D946EF";

  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <defs>
          <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stopA} />
            <stop offset="100%" stopColor={stopB} />
          </linearGradient>
        </defs>
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={trackStroke}
          strokeWidth="3.5"
        />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={`url(#${ringGradId})`}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute font-mono text-xs font-bold text-[#F8FAFC]">
        {score}
      </span>
    </div>
  );
}

export default function VaultPage() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const {
    user,
    profile,
    sessions,
    isAuthLoading,
    isDataLoading,
    refreshCloudData,
    removeSession,
  } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<SubjectTag | "All">("All");
  const [personaFilter, setPersonaFilter] = useState<PersonaId | "All">("All");
  const [replayTarget, setReplayTarget] = useState<{
    session: SavedSessionRecord;
    progressionLabel: string | null;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavedSessionRecord | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const progressionMap = useMemo(() => {
    const byTopic = new Map<string, SavedSessionRecord[]>();
    for (const s of sessions) {
      const key = s.topic.trim().toLowerCase();
      const arr = byTopic.get(key) ?? [];
      arr.push(s);
      byTopic.set(key, arr);
    }
    const map = new Map<string, string>();
    for (const [key, arr] of byTopic.entries()) {
      if (arr.length < 2) continue;
      const sorted = [...arr].sort((a, b) =>
        a.roundNumber !== b.roundNumber
          ? a.roundNumber - b.roundNumber
          : a.createdAt - b.createdAt,
      );
      const condensed =
        sorted.length <= 3 ? sorted : [sorted[0], sorted[sorted.length - 1]];
      map.set(
        key,
        condensed
          .map((item) => `Round ${item.roundNumber}: ${item.clarityReport.clarity_score}`)
          .join(" → "),
      );
    }
    return map;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (subjectFilter !== "All" && s.subjectTag !== subjectFilter) {
        return false;
      }
      if (personaFilter !== "All" && s.persona !== personaFilter) {
        return false;
      }
      if (q && !s.topic.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [personaFilter, searchQuery, sessions, subjectFilter]);

  const totalSessions = profile?.totalSessions ?? sessions.length;
  const avgClarity =
    profile?.averageClarityScore ??
    (sessions.length > 0
      ? Math.round(
          sessions.reduce((acc, s) => acc + s.clarityReport.clarity_score, 0) /
            sessions.length,
        )
      : 0);
  const bestScore =
    profile?.bestClarityScore ??
    (sessions.length > 0
      ? Math.max(...sessions.map((s) => s.clarityReport.clarity_score))
      : 0);
  const streakDays = profile?.streakDays ?? (sessions.length > 0 ? 1 : 0);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await removeSession(pendingDelete);
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#F8FAFC]">
              My Vault
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Track your clarity score growth, revisit saved whiteboard
              drawings, and review past sessions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <button
                type="button"
                disabled={isDataLoading}
                onClick={() => void refreshCloudData()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/25 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#C4B5FD] ${
                    isDataLoading ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
                <span>Sync Cloud</span>
              </button>
            ) : (
              <Link
                href="/auth?next=/vault"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-purple-400/25 bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/50"
              >
                <Cloud className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                <span>Sign In to Sync</span>
              </Link>
            )}
          </div>
        </div>

        {/* 4 KPI Analytics Cards */}
        {isAuthLoading || isDataLoading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : (
          <section
            aria-label="Key learning metrics"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            {[
              {
                label: "Total Sessions",
                value: totalSessions,
                suffix: "",
                icon: Layers,
                iconColor: "text-[#C4B5FD]",
              },
              {
                label: "Average Clarity",
                value: avgClarity,
                suffix: "/100",
                icon: Award,
                iconColor: "text-[#A855F7]",
              },
              {
                label: "Best Score",
                value: bestScore,
                suffix: "/100",
                icon: Trophy,
                iconColor: "text-[#D946EF]",
              },
              {
                label: "Study Streak",
                value: streakDays,
                suffix: streakDays === 1 ? " day" : " days",
                icon: Flame,
                iconColor: "text-amber-300",
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <InteractiveCard
                  key={kpi.label}
                  enableTap={false}
                  className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-4 hover:border-purple-400/25"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#94A3B8]">
                      {kpi.label}
                    </span>
                    <Icon
                      className={`h-4 w-4 ${kpi.iconColor}`}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#F8FAFC]">
                    <AnimatedNumber value={kpi.value} />
                    {kpi.suffix && (
                      <span className="font-sans text-xs font-normal text-[#94A3B8]">
                        {kpi.suffix}
                      </span>
                    )}
                  </p>
                </InteractiveCard>
              );
            })}
          </section>
        )}

        {/* Clarity Score Trend Chart */}
        <section
          aria-label="Clarity score trend"
          className="rounded-2xl border border-white/[0.08] bg-[#130D20] p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                Clarity Score Trend
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Chronological clarity scores across your recent teaching rounds
              </p>
            </div>
            <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-2 py-0.5 font-mono text-[11px] text-[#94A3B8]">
              Last {Math.min(sessions.length, 16)} sessions
            </span>
          </div>

          {isDataLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : (
            <ClarityTrendChart sessions={sessions} />
          )}
        </section>

        {/* Search & Filter Controls */}
        <section
          aria-label="Filter saved sessions"
          className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#130D20] p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <label htmlFor="vault-search" className="visually-hidden">
                Search saved sessions by topic
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                id="vault-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by topic..."
                className="min-h-10 w-full rounded-xl border border-white/[0.08] bg-[#1a1229] py-2 pr-3 pl-10 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            {/* Persona Filter Pills */}
            <div
              role="group"
              aria-label="Filter by AI persona"
              className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0D0916] p-1"
            >
              <button
                type="button"
                aria-pressed={personaFilter === "All"}
                onClick={() => setPersonaFilter("All")}
                className={`min-h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  personaFilter === "All"
                    ? "bg-[#1a1229] text-[#F8FAFC]"
                    : "text-[#94A3B8] hover:text-[#F8FAFC]"
                }`}
              >
                All Personas
              </button>
              {ALL_PERSONA_IDS.map((pid) => (
                <button
                  key={pid}
                  type="button"
                  aria-pressed={personaFilter === pid}
                  onClick={() => setPersonaFilter(pid)}
                  className={`min-h-8 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    personaFilter === pid
                      ? "bg-[#1a1229] text-[#F8FAFC]"
                      : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  {PERSONA_META[pid].shortName}
                </button>
              ))}
            </div>
          </div>

          {/* Subject Filter Pills */}
          <div
            role="group"
            aria-label="Filter by subject"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(["All", ...SUBJECT_TAGS] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={subjectFilter === tag}
                onClick={() => setSubjectFilter(tag)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  subjectFilter === tag
                    ? "border-purple-400/35 bg-[#1B1530] text-[#F8FAFC]"
                    : "border-white/[0.08] bg-[#1a1229]/60 text-[#94A3B8] hover:border-purple-400/25 hover:text-[#F8FAFC]"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </section>

        {/* Session Cards Grid */}
        {isDataLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#130D20]/60 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#F8FAFC]">
              {sessions.length === 0
                ? "Your Vault is empty"
                : "No sessions match your filters"}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {sessions.length === 0
                ? "Start a Feynman session in the Studio and click Finish & Grade to save your first replay."
                : "Try clearing your search or switching subject/persona filters."}
            </p>
            {sessions.length === 0 && (
              <Link
                href="/studio"
                className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Open Studio</span>
              </Link>
            )}
          </div>
        ) : (
          <motion.div
            layout
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <AnimatePresence mode="popLayout">
              {filteredSessions.map((session) => {
                const thumb = normalizeThumb(session.whiteboardThumbnail);
                const progression =
                  progressionMap.get(session.topic.trim().toLowerCase()) ?? null;

                return (
                  <motion.article
                    key={session.id}
                    layout={!prefersReduced}
                    initial={
                      prefersReduced
                        ? false
                        : { opacity: 0, scale: 0.97, y: 10 }
                    }
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={
                      prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, scale: 0.96, y: 6 }
                    }
                    whileHover={prefersReduced ? undefined : { y: -2 }}
                    transition={{
                      layout: SNAPPY_SPRING,
                      duration: 0.24,
                      ease: SMOOTH_EASE,
                    }}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08] bg-[#130D20] transition-colors hover:border-purple-400/30"
                  >
                  {/* Whiteboard Thumbnail Preview */}
                  <div className="relative h-36 w-full border-b border-white/[0.08] bg-[#0D0916]">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumb}
                        alt={`Whiteboard sketch for ${session.topic} Round ${session.roundNumber}`}
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#94A3B8]/60">
                        <ImageIcon className="h-5 w-5" aria-hidden="true" />
                        <span className="text-[11px]">No sketch saved</span>
                      </div>
                    )}

                    <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-white/[0.1] bg-[#130D20]/90 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD] backdrop-blur-sm">
                        {session.subjectTag}
                      </span>
                      <span className="rounded-md border border-white/[0.1] bg-[#130D20]/90 px-2 py-0.5 font-mono text-[10px] font-medium text-[#CBD5E1] backdrop-blur-sm">
                        Round {session.roundNumber}
                      </span>
                      {session.sessionMode === "oral_exam" && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200 backdrop-blur-sm">
                          <Timer className="h-2.5 w-2.5" aria-hidden="true" />
                          Oral Exam
                        </span>
                      )}
                      {session.clarityReport.flashcards &&
                        session.clarityReport.flashcards.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/25 bg-[#1B1330]/90 px-2 py-0.5 text-[10px] font-semibold text-[#F5D0FE] backdrop-blur-sm">
                            <Sparkles
                              className="h-2.5 w-2.5 text-[#D946EF]"
                              aria-hidden="true"
                            />
                            {session.clarityReport.flashcards.length} Cards
                          </span>
                        )}
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-semibold tracking-tight text-[#F8FAFC]">
                            {session.topic}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-xs text-[#94A3B8]">
                            <span className="inline-flex items-center gap-1.5">
                              <PersonaAvatar persona={session.persona} size={28} />
                              <span>
                                {session.persona === "custom" &&
                                session.customPersonaName
                                  ? session.customPersonaName
                                  : PERSONA_META[session.persona].shortName}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {formatDuration(session.durationSeconds)}
                            </span>
                            <span>{formatShortDate(session.createdAt)}</span>
                          </div>
                        </div>

                        <MiniScoreRing
                          score={session.clarityReport.clarity_score}
                        />
                      </div>

                      {progression && (
                        <div className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 font-mono text-[11px] font-medium text-[#C4B5FD]">
                          <TrendingUp
                            className="h-3 w-3 shrink-0 text-[#D946EF]"
                            aria-hidden="true"
                          />
                          <span className="truncate">{progression}</span>
                        </div>
                      )}
                    </div>

                    {/* Card Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setReplayTarget({
                              session,
                              progressionLabel: progression,
                            })
                          }
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/25"
                        >
                          <Play
                            className="h-3 w-3 fill-current text-[#C4B5FD]"
                            aria-hidden="true"
                          />
                          <span>View Replay</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const params = new URLSearchParams({
                              topic: session.topic,
                              persona: session.persona,
                              subject: session.subjectTag,
                            });
                            if (session.sessionMode === "oral_exam") {
                              params.set("mode", "oral_exam");
                            }
                            if (
                              session.persona === "custom" &&
                              session.customPersonaName
                            ) {
                              params.set("customName", session.customPersonaName);
                            }
                            router.push(`/studio?${params.toString()}`);
                          }}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-transparent px-2.5 py-1 text-xs font-medium text-[#94A3B8] transition-colors hover:border-purple-400/25 hover:text-[#F8FAFC]"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Round {session.roundNumber + 1}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        aria-label={`Delete ${session.topic} Round ${session.roundNumber}`}
                        onClick={() => setPendingDelete(session)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#94A3B8] transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Session Replay Modal */}
      <SessionReplayModal
        session={replayTarget?.session ?? null}
        progressionLabel={replayTarget?.progressionLabel ?? null}
        onClose={() => setReplayTarget(null)}
        onPracticeNextRound={(session) => {
          const params = new URLSearchParams({
            topic: session.topic,
            persona: session.persona,
            subject: session.subjectTag,
          });
          if (session.sessionMode === "oral_exam") {
            params.set("mode", "oral_exam");
          }
          if (session.persona === "custom" && session.customPersonaName) {
            params.set("customName", session.customPersonaName);
          }
          router.push(`/studio?${params.toString()}`);
        }}
      />

      {/* In-App Styled Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingDelete)}
        title="Delete saved session?"
        description={
          pendingDelete
            ? `Permanently delete "${pendingDelete.topic}" (Round ${pendingDelete.roundNumber}) along with its transcript and whiteboard snapshot? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Session"
        destructive
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
