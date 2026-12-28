"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Cloud,
  Crown,
  Flame,
  Gift,
  Layers,
  Lock,
  Play,
  Snowflake,
  Sparkles,
  Timer,
} from "lucide-react";
import { STUDIO_CONFIG, inferSubjectTag } from "@/config/studioConfig";
import { useAppearance } from "@/context/AppearanceContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useUpgradeModal } from "@/context/UpgradeModalContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import {
  ALL_PERSONA_IDS,
  PERSONA_META,
  PRESET_TOPICS,
  SUBJECT_TAGS,
  type PersonaId,
  type SavedSessionRecord,
  type SessionMode,
  type SubjectTag,
} from "@/lib/types";
import {
  AnimatedNumber,
  CursorGlowButton,
  InteractiveCard,
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";
import {
  CardSnowdrifts,
  HeroChristmasDecor,
  SantaHatOverlay,
} from "@/components/motion/ChristmasDecor";
import { HeroAmbientScene } from "@/components/motion/HeroAmbientScene";
import { AppShell } from "./AppShell";
import { AscentLabIcon } from "./AscentLabIcon";
import { PersonaAvatar } from "./PersonaAvatar";
import { PoweredByBadge } from "./PoweredByBadge";
import { ProBadge } from "./ProBadge";
import { SessionReplayModal } from "./SessionReplayModal";
import { CardSkeleton, Skeleton } from "./Skeleton";
import { formatDuration } from "./StudioHeader";

export function HomeDashboard() {
  const router = useRouter();
  const {
    user,
    profile,
    systemConfig,
    preferences,
    sessions,
    isAuthLoading,
    isDataLoading,
    updatePreferences,
    trackActivity,
  } = useAuth();
  const { appearance } = useAppearance();
  const { showToast } = useToast();
  const entitlements = useEntitlements();
  const { openUpgradeModal } = useUpgradeModal();

  const [topicInput, setTopicInput] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<SubjectTag | "auto">(
    "auto",
  );
  const [sessionMode, setSessionMode] = useState<SessionMode>("standard");
  const [customPersonaName, setCustomPersonaName] = useState(
    "IB Physics Oral Coach",
  );
  const [customPersonaInstructions, setCustomPersonaInstructions] = useState(
    "Challenge me with conceptual exam traps and require clear step-by-step cause and effect.",
  );
  const [bannerFailed, setBannerFailed] = useState(false);
  const [replaySession, setReplaySession] = useState<SavedSessionRecord | null>(
    null,
  );
  const [isLaunching, setIsLaunching] = useState(false);

  const prefersReduced = useReducedMotion();
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  // Subtle GPU-only panoramic hero depth (scroll + restrained hover parallax <= 8px)
  const { scrollY } = useScroll();
  const scrollParallaxY = useTransform(scrollY, [0, 320], [0, 9]);
  const hoverRawX = useMotionValue(0);
  const hoverRawY = useMotionValue(0);
  const hoverSpringX = useSpring(hoverRawX, { stiffness: 120, damping: 24, mass: 0.6 });
  const hoverSpringY = useSpring(hoverRawY, { stiffness: 120, damping: 24, mass: 0.6 });

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (prefersReduced || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
    hoverRawX.set(nx * -10);
    hoverRawY.set(ny * -6);
  };

  const handleHeroMouseLeave = () => {
    hoverRawX.set(0);
    hoverRawY.set(0);
  };

  const isFifthGraderEnabled = systemConfig.features.personaFifthGrader;
  const isExaminerEnabled = systemConfig.features.personaExaminer;

  const isPersonaEnabledByAdmin = (id: PersonaId): boolean => {
    if (id === "fifth_grader") return isFifthGraderEnabled;
    if (id === "examiner") return isExaminerEnabled;
    return true;
  };

  const activePersona: PersonaId = (() => {
    const preferred = preferences.defaultPersona;
    if (entitlements.canUsePersona(preferred) && isPersonaEnabledByAdmin(preferred)) {
      return preferred;
    }
    if (isFifthGraderEnabled) return "fifth_grader";
    return "examiner";
  })();

  const launchTopic = (rawTopic: string, explicitSubject?: SubjectTag) => {
    const clean = rawTopic.trim();
    if (!clean) return;
    if (!entitlements.canStartSession) {
      openUpgradeModal({
        featureName: "Unlimited Daily Sessions",
        reason: `You've used all ${entitlements.dailySessionLimit ?? 3} Free sessions today. Upgrade to AscentLab Pro for unlimited sessions and 20-minute deep-dive timers.`,
      });
      return;
    }
    const subject =
      explicitSubject ??
      (selectedSubject === "auto" ? inferSubjectTag(clean) : selectedSubject);
    trackActivity({
      action: "topic_search",
      topic: clean,
      subjectTag: subject,
      persona: activePersona,
    });
    const params = new URLSearchParams({
      topic: clean,
      persona: activePersona,
      subject,
    });
    if (sessionMode === "oral_exam" && entitlements.canUseOralExamMode) {
      params.set("mode", "oral_exam");
    }
    if (activePersona === "custom" && entitlements.canUseCustomPersona) {
      if (customPersonaName.trim()) {
        params.set("customName", customPersonaName.trim().slice(0, 80));
      }
      if (customPersonaInstructions.trim()) {
        params.set(
          "customInstructions",
          customPersonaInstructions.trim().slice(0, 300),
        );
      }
    }
    const targetUrl = `/studio?${params.toString()}`;
    if (prefersReduced) {
      router.push(targetUrl);
      return;
    }
    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    setIsLaunching(true);
    launchTimerRef.current = setTimeout(() => {
      router.push(targetUrl);
    }, 170);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    launchTopic(topicInput);
  };

  const firstName =
    (profile?.displayName || user?.displayName || user?.email?.split("@")[0] || "")
      .trim()
      .split(/\s+/)[0] || "Student";

  const recentSessions = sessions.slice(0, 3);

  // Derive stats cleanly from profile (or local sessions fallback)
  const totalSessions = profile?.totalSessions ?? sessions.length;
  const avgScore =
    profile?.averageClarityScore ??
    (sessions.length > 0
      ? Math.round(
          sessions.reduce((acc, s) => acc + s.clarityReport.clarity_score, 0) /
            sessions.length,
        )
      : 0);
  const streakDays = profile?.streakDays ?? (sessions.length > 0 ? 1 : 0);

  return (
    <AppShell fullBleed>
      <motion.div
        animate={
          isLaunching
            ? { opacity: 0, y: -14, scale: 0.985 }
            : { opacity: 1, y: 0, scale: 1 }
        }
        transition={{ duration: 0.18, ease: SMOOTH_EASE }}
        className="flex flex-1 flex-col bg-[#0D0916]"
      >
        {/* Google Travel–Inspired Panoramic Header with Restrained Parallax Depth */}
        <section
          ref={heroRef}
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="relative w-full overflow-hidden"
        >
          <div className="relative h-[230px] w-full sm:h-[265px] lg:h-[285px]">
            <motion.div
              aria-hidden="true"
              style={
                prefersReduced
                  ? undefined
                  : {
                      y: scrollParallaxY,
                      x: hoverSpringX,
                      translateY: hoverSpringY,
                      scale: 1.035,
                    }
              }
              className="h-full w-full will-change-transform"
            >
              {bannerFailed ? (
                <div className="h-full w-full bg-gradient-to-b from-[#1E1336] via-[#130D20] to-[#0D0916]" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/hero-banner-sky.jpg"
                  alt=""
                  aria-hidden="true"
                  onError={() => setBannerFailed(true)}
                  className="h-full w-full object-cover object-center"
                />
              )}
            </motion.div>

            {/* Continuous 60fps Living Crystal, Rotating Light Rays, Sparkles & Rising Ascent Motes */}
            <HeroAmbientScene />

            {/* Seasonal Fairy-Light Garland, Gliding Santa Sleigh & Decorated Christmas Pine Trees */}
            <HeroChristmasDecor />

            {/* Top-Left Google-Style Frosted Winter Edition Pill + Interactive Gift Surprise */}
            {STUDIO_CONFIG.seasonalTheme.christmasEnabled && (
              <div className="preserve-dark absolute top-3 left-3 z-20 flex items-center gap-1.5 sm:top-4 sm:left-5">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/20 bg-[#130D20]/75 px-3 py-1.5 text-[11px] font-medium leading-none text-[#E0F2FE] shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-md">
                  <Snowflake
                    className={`h-3 w-3 shrink-0 text-[#BAE6FD] ${
                      prefersReduced ? "" : "ascent-snowflake-spin"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="tracking-tight text-white/95">
                    {STUDIO_CONFIG.seasonalTheme.badgeLabel}
                  </span>
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#FDE68A] shadow-[0_0_8px_rgba(253,230,138,0.9)]"
                    aria-hidden="true"
                  />
                </div>
                <motion.button
                  type="button"
                  whileHover={prefersReduced ? undefined : { scale: 1.08, rotate: -6 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.92 }}
                  onClick={() =>
                    showToast(
                      "Happy Holidays from AscentLab & Dombit International School! Keep climbing toward 100% Clarity all winter.",
                      "info",
                    )
                  }
                  aria-label="Open holiday greeting"
                  title="Open Holiday Greeting"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-300/30 bg-gradient-to-br from-rose-500/30 to-amber-400/25 text-[#FDE68A] shadow-[0_6px_18px_rgba(244,63,94,0.25)] backdrop-blur-md transition-colors hover:border-amber-200/60 hover:text-white"
                >
                  <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                </motion.button>
              </div>
            )}

            {/* Top-Right Attribution Badge -> Dombit International School Instagram */}
            <div className="absolute top-3 right-3 z-20 sm:top-4 sm:right-5">
              <PoweredByBadge variant="hero" />
            </div>

            {/* Smooth gradient melt into active theme background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  appearance === "white"
                    ? "linear-gradient(to bottom, rgba(13,9,22,0.34) 0%, rgba(13,9,22,0.52) 56%, rgba(255,255,255,0.86) 88%, #FFFFFF 100%)"
                    : "linear-gradient(to bottom, rgba(13,9,22,0.28) 0%, rgba(13,9,22,0.42) 46%, rgba(13,9,22,0.84) 82%, #0D0916 100%)",
              }}
            />

            {/* Stage 1 (0ms): Centered Clean Title Overlay */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: SMOOTH_EASE }}
              className="preserve-dark pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center px-4 pb-12 text-center sm:pb-14"
            >
              {user && !isAuthLoading && (
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-[#130D20]/80 px-3 py-0.5 text-xs font-medium text-[#C4B5FD] backdrop-blur-md">
                  <span>Welcome back, {firstName}</span>
                  {entitlements.isPro && (
                    <span className="inline-flex items-center gap-0.5 rounded-full border border-[#A855F7]/45 bg-gradient-to-r from-[#7C3AED]/35 to-[#A855F7]/35 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#F5D0FE]">
                      <Crown className="h-2.5 w-2.5 text-[#C4B5FD]" aria-hidden="true" />
                      PRO
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center justify-center gap-3">
                <span className="relative inline-flex shrink-0">
                  <AscentLabIcon size={38} />
                  <SantaHatOverlay size="lg" />
                </span>
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
                  {STUDIO_CONFIG.appName}
                </h1>
              </div>
              <p className="mt-2 rounded-full bg-[#0D0916]/45 px-3.5 py-0.5 text-sm font-medium text-[#F8FAFC] backdrop-blur-sm sm:text-base">
                {STUDIO_CONFIG.appTagline}
              </p>
            </motion.div>
          </div>
        </section>

        {/* Main Content Container */}
        <main className="relative z-20 mx-auto -mt-8 flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 pb-14 sm:-mt-10 sm:px-6">
          {/* Stage 2 (80ms): Floating Launch Bar with Sculpted Snowdrifts & Continuous Border Beam */}
          <motion.section
            aria-label="Start a teaching session"
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08, ease: SMOOTH_EASE }}
            className="relative"
          >
            <CardSnowdrifts variant="launch" />
            <div className="ascent-border-beam-wrap shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
            {!prefersReduced && (
              <div
                aria-hidden="true"
                className={`ascent-border-beam-spinner ${
                  STUDIO_CONFIG.seasonalTheme.christmasEnabled
                    ? "ascent-border-beam-winter"
                    : ""
                }`}
              />
            )}
            <div
              className={`relative rounded-[15px] border border-white/[0.08] bg-[#130D20]/95 p-5 backdrop-blur-xl sm:p-6 ${
                STUDIO_CONFIG.seasonalTheme.christmasEnabled
                  ? "ascent-winter-frost-rim"
                  : ""
              }`}
            >
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="home-topic-input"
                      className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]"
                    >
                      <span className="relative flex h-2 w-2" aria-hidden="true">
                        {!prefersReduced && (
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#D946EF] opacity-75" />
                        )}
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#D946EF]" />
                      </span>
                      Start a Feynman Session
                    </label>

                  {entitlements.isPro ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D946EF]/35 bg-[#D946EF]/12 px-2 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                      <Crown className="h-2.5 w-2.5 text-[#D946EF]" aria-hidden="true" />
                      Unlimited · {entitlements.sessionMaxMinutes}m timer
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openUpgradeModal({
                          featureName: "Unlimited Daily Sessions",
                          reason:
                            "Free accounts include 3 sessions per day (5-minute timer). Upgrade to AscentLab Pro for unlimited sessions and 20-minute deep dives.",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-white/[0.1] bg-[#1a1229] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#CBD5E1] transition-colors hover:border-[#D946EF]/50 hover:text-white"
                    >
                      <span>
                        {entitlements.dailySessionsUsed}/{entitlements.dailySessionLimit} today
                      </span>
                      <span className="text-[#D946EF]">· Upgrade</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Oral Exam Simulator Toggle (Pro) */}
                  <button
                    type="button"
                    aria-pressed={sessionMode === "oral_exam"}
                    onClick={() => {
                      if (!entitlements.canUseOralExamMode) {
                        openUpgradeModal({
                          featureName: "Timed Oral Exam Simulator",
                          reason:
                            "Simulate real timed oral exams with stricter follow-ups, zero hand-holding, and formal mark-scheme feedback.",
                        });
                        return;
                      }
                      setSessionMode((m) =>
                        m === "oral_exam" ? "standard" : "oral_exam",
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                      sessionMode === "oral_exam" && entitlements.canUseOralExamMode
                        ? "border-[#D946EF]/60 bg-[#D946EF]/15 text-[#F5D0FE]"
                        : "border-white/[0.08] bg-[#1a1229] text-[#CBD5E1] hover:border-purple-400/25 hover:text-white"
                    }`}
                  >
                    <Timer className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                    <span>Oral Exam Mode</span>
                    {!entitlements.canUseOralExamMode && <ProBadge locked />}
                  </button>

                  <label
                    htmlFor="home-subject-select"
                    className="text-[11px] font-medium text-[#94A3B8]"
                  >
                    Subject:
                  </label>
                  <select
                    id="home-subject-select"
                    value={selectedSubject}
                    onChange={(e) =>
                      setSelectedSubject(e.target.value as SubjectTag | "auto")
                    }
                    className="rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#F8FAFC] transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                  >
                    <option value="auto" className="bg-[#130D20]">
                      Auto-detect
                    </option>
                    {SUBJECT_TAGS.map((tag) => (
                      <option key={tag} value={tag} className="bg-[#130D20]">
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="home-topic-input"
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="What concept will you teach today?"
                  className="min-h-11 flex-1 rounded-xl border border-white/[0.08] bg-[#1a1229] px-4 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8]/70 transition-colors hover:border-purple-400/25 focus:border-[#7C3AED] focus:outline-none"
                />
                <motion.button
                  type="submit"
                  disabled={!topicInput.trim() || isLaunching}
                  whileTap={topicInput.trim() ? { scale: 0.97 } : undefined}
                  transition={SNAPPY_SPRING}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-5 py-2.5 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 ${
                    topicInput.trim() ? "ascent-cta-sheen" : ""
                  }`}
                >
                  <span>Start Session</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </motion.button>
              </div>

              {/* Stage 3 (staggered 35ms each): Quick-Start Preset Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#C4B5FD]" aria-hidden="true" />
                  Quick start:
                </span>
                {PRESET_TOPICS.map((preset, idx) => (
                  <motion.button
                    key={preset}
                    type="button"
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: prefersReduced ? 0 : 0.11 + idx * 0.035,
                      ease: SMOOTH_EASE,
                    }}
                    whileHover={prefersReduced ? undefined : { y: -1.5 }}
                    whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                    onClick={() => launchTopic(preset, inferSubjectTag(preset))}
                    className="rounded-lg border border-white/[0.08] bg-[#1a1229] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/35 hover:text-[#F8FAFC]"
                  >
                    {preset}
                  </motion.button>
                ))}
              </div>
            </form>

            {/* Stage 4 (160ms): Persona Selector with Cursor Glow + Shared layoutId Ring */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.16, ease: SMOOTH_EASE }}
              className="mt-5 border-t border-white/[0.08] pt-5"
            >
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#94A3B8]">
                  Choose your AI listener
                </p>
                {!entitlements.isPro && (
                  <button
                    type="button"
                    onClick={() =>
                      openUpgradeModal({
                        featureName: "All Pro AI Personas & Custom Builder",
                        reason:
                          "Unlock Strict Exam Grader, University Professor, Skeptical Debater, and build your own custom AI interviewer.",
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C4B5FD] hover:text-white"
                  >
                    <Lock className="h-3 w-3 text-[#D946EF]" aria-hidden="true" />
                    <span>Unlock 4 Pro Personas</span>
                  </button>
                )}
              </div>

              <div
                role="group"
                aria-label="Choose AI listener persona"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {ALL_PERSONA_IDS.map((id) => {
                  const meta = PERSONA_META[id];
                  const isEnabledByAdmin = isPersonaEnabledByAdmin(id);
                  const isLockedByPlan = !entitlements.canUsePersona(id);
                  const selected =
                    activePersona === id && isEnabledByAdmin && !isLockedByPlan;
                  return (
                    <CursorGlowButton
                      key={id}
                      type="button"
                      disabled={!isEnabledByAdmin}
                      aria-pressed={selected}
                      onClick={() => {
                        if (!isEnabledByAdmin) return;
                        if (isLockedByPlan) {
                          openUpgradeModal({
                            featureName: meta.name,
                            reason: `${meta.name} (${meta.roleTag}) is an AscentLab Pro persona. Upgrade to unlock all 5 examiners plus the Custom Persona Builder.`,
                          });
                          return;
                        }
                        void updatePreferences({ defaultPersona: id });
                      }}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        selected
                          ? "border-transparent bg-[#1B1530]"
                          : isLockedByPlan
                            ? "border-white/[0.08] bg-[#1a1229]/75 hover:border-[#D946EF]/40"
                            : "border-white/[0.08] bg-[#1a1229]/75 hover:border-purple-400/25"
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="active-persona-ring"
                          transition={SNAPPY_SPRING}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-0 rounded-xl border-2 border-[#D946EF]/75 bg-[#7C3AED]/[0.08]"
                        />
                      )}
                      <div className="relative z-10 flex w-full items-start gap-2.5">
                        <PersonaAvatar persona={id} size={44} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="line-clamp-1 text-xs font-semibold tracking-tight text-[#F8FAFC]">
                              {id === "custom" ? "Custom AI Coach" : meta.name}
                            </span>
                            {!isEnabledByAdmin ? (
                              <span className="shrink-0 rounded-md border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Paused
                              </span>
                            ) : isLockedByPlan ? (
                              <ProBadge locked />
                            ) : (
                              <span
                                aria-hidden="true"
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                  selected
                                    ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                                    : "border-white/[0.16] bg-transparent text-transparent"
                                }`}
                              >
                                <Check className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[10px] font-medium text-[#C4B5FD]">
                            {meta.roleTag}
                          </p>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#94A3B8]">
                            {meta.tagline}
                          </p>
                        </div>
                      </div>
                    </CursorGlowButton>
                  );
                })}
              </div>

              {/* Pro Custom Persona Builder Inline Drawer */}
              <AnimatePresence initial={false}>
                {activePersona === "custom" && entitlements.canUseCustomPersona && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: SMOOTH_EASE }}
                    className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-[#D946EF]/35 bg-[#1a1229] p-3.5 sm:grid-cols-2"
                  >
                    <div>
                      <label
                        htmlFor="home-custom-persona-name"
                        className="mb-1 block text-[11px] font-semibold text-[#F5D0FE]"
                      >
                        Custom AI Interviewer Name
                      </label>
                      <input
                        id="home-custom-persona-name"
                        type="text"
                        value={customPersonaName}
                        onChange={(e) => setCustomPersonaName(e.target.value)}
                        placeholder="e.g., AP Biology Examiner"
                        className="min-h-9 w-full rounded-lg border border-white/[0.08] bg-[#130D20] px-3 py-1.5 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="home-custom-persona-instructions"
                        className="mb-1 block text-[11px] font-semibold text-[#F5D0FE]"
                      >
                        Questioning Style &amp; Focus
                      </label>
                      <input
                        id="home-custom-persona-instructions"
                        type="text"
                        value={customPersonaInstructions}
                        onChange={(e) =>
                          setCustomPersonaInstructions(e.target.value)
                        }
                        placeholder="e.g., Ask tough edge-case questions and test diagrams"
                        className="min-h-9 w-full rounded-lg border border-white/[0.08] bg-[#130D20] px-3 py-1.5 text-xs text-white focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
            </div>
            </div>
          </motion.section>

          {/* Guest Sync Banner OR Signed-In 3-Stat Strip (Stage 4: 180ms) */}
          {isAuthLoading || isDataLoading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
            </div>
          ) : user ? (
            <motion.section
              aria-label="Your learning stats"
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.18, ease: SMOOTH_EASE }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-3"
            >
              <InteractiveCard
                enableTap={false}
                className="rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-3.5 hover:border-purple-400/25"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#94A3B8]">
                      Study Streak
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#F8FAFC]">
                      <AnimatedNumber value={streakDays} />{" "}
                      <span className="font-sans text-xs font-medium text-[#94A3B8]">
                        {streakDays === 1 ? "day" : "days"}
                      </span>
                    </p>
                    {entitlements.isPro && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-sky-300">
                        <Snowflake className="h-3 w-3" aria-hidden="true" />
                        <span>{entitlements.streakFreezesLeft} freezes ready</span>
                      </p>
                    )}
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#D946EF]">
                    <Flame className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
              </InteractiveCard>

              <InteractiveCard
                enableTap={false}
                className="rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-3.5 hover:border-purple-400/25"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#94A3B8]">
                      Sessions Completed
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#F8FAFC]">
                      <AnimatedNumber value={totalSessions} />
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#C4B5FD]">
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
              </InteractiveCard>

              <InteractiveCard
                enableTap={false}
                className="rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-3.5 hover:border-purple-400/25"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-[#94A3B8]">
                      Average Clarity Score
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-[#F8FAFC]">
                      <AnimatedNumber value={avgScore} />
                      <span className="text-xs font-normal text-[#94A3B8]">
                        /100
                      </span>
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#A855F7]">
                    <Award className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
              </InteractiveCard>
            </motion.section>
          ) : (
            <motion.section
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.18, ease: SMOOTH_EASE }}
              className="flex flex-col items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#130D20] px-4 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#1a1229] text-[#C4B5FD]">
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                    Try Guest Mode now, or sync across devices for free
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    Create a free account to save your scores, streaks, and
                    whiteboard drawings in the cloud.
                  </p>
                </div>
              </div>
              <Link
                href="/auth"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-purple-400/25 bg-[#1a1229] px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-purple-400/50 hover:bg-[#1E1833]"
              >
                <span>Create Free Account</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </motion.section>
          )}

          {/* 3 Most Recent Sessions for 1-Click Review */}
          <section aria-label="Recent teaching sessions" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-tight text-[#F8FAFC]">
                Recent Sessions
              </h2>
              <Link
                href="/vault"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C4B5FD] transition-colors hover:text-white"
              >
                <span>Open My Vault</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {isDataLoading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <CardSkeleton />
                <CardSkeleton />
                <CardSkeleton />
              </div>
            ) : recentSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#130D20]/60 px-5 py-8 text-center">
                <p className="text-sm font-medium text-[#F8FAFC]">
                  No graded sessions yet
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Launch a topic above, explain it out loud, and finish to see
                  your Clarity Score and whiteboard replay here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {recentSessions.map((session) => (
                  <CursorGlowButton
                    key={session.id}
                    type="button"
                    liftY={-2}
                    onClick={() => setReplaySession(session)}
                    className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#130D20] p-4 text-left transition-colors hover:border-purple-400/30 hover:bg-[#1a1229]"
                  >
                    <div className="relative z-10 flex h-full w-full flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-md border border-white/[0.08] bg-[#1a1229] px-2 py-0.5 text-[10px] font-medium text-[#C4B5FD]">
                            {session.subjectTag}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#F8FAFC]">
                            {session.clarityReport.clarity_score}
                            <span className="text-[10px] font-normal text-[#94A3B8]">
                              /100
                            </span>
                          </span>
                        </div>

                        <h3 className="mt-2.5 line-clamp-1 text-sm font-semibold tracking-tight text-[#F8FAFC] group-hover:text-white">
                          {session.topic}
                        </h3>

                        <div className="mt-1.5 flex items-center gap-2.5 text-[11px] text-[#94A3B8]">
                          <span>Round {session.roundNumber}</span>
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {formatDuration(session.durationSeconds)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] font-medium text-[#C4B5FD]">
                        <span className="inline-flex items-center gap-1">
                          <Play className="h-3 w-3 fill-current text-[#C4B5FD]" aria-hidden="true" />
                          Review Replay
                        </span>
                        <span className="text-[#94A3B8]">
                          {PERSONA_META[session.persona].shortName}
                        </span>
                      </div>
                    </div>
                  </CursorGlowButton>
                ))}
              </div>
            )}
          </section>
        </main>
      </motion.div>

      {/* 1-Click Session Replay Modal */}
      <SessionReplayModal
        session={replaySession}
        onClose={() => setReplaySession(null)}
        onPracticeNextRound={(session) => {
          const params = new URLSearchParams({
            topic: session.topic,
            persona: session.persona,
            subject: session.subjectTag,
          });
          router.push(`/studio?${params.toString()}`);
        }}
      />
    </AppShell>
  );
}
