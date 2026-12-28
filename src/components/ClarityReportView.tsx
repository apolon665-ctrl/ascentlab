"use client";

import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileDown,
  Flame,
  GitBranch,
  Layers,
  Lock,
  Microscope,
  Plus,
  RotateCcw,
} from "lucide-react";
import { useAppearance } from "@/context/AppearanceContext";
import type { GradeResponse } from "@/lib/types";
import {
  AnimatedNumber,
  SMOOTH_EASE,
} from "@/components/motion/MotionPrimitives";
import { ProBadge } from "./ProBadge";

const PRISM_SPARKLES = [
  { id: "s1", x: -52, y: -44, size: 6, delay: 0.42, color: "#D946EF" },
  { id: "s2", x: 54, y: -40, size: 5, delay: 0.5, color: "#C4B5FD" },
  { id: "s3", x: 64, y: 6, size: 6, delay: 0.56, color: "#A855F7" },
  { id: "s4", x: -62, y: 10, size: 5, delay: 0.46, color: "#F5D0FE" },
  { id: "s5", x: -38, y: 52, size: 5, delay: 0.6, color: "#D946EF" },
  { id: "s6", x: 42, y: 48, size: 6, delay: 0.52, color: "#C4B5FD" },
  { id: "s7", x: 0, y: -64, size: 7, delay: 0.48, color: "#F5D0FE" },
  { id: "s8", x: 14, y: 60, size: 4, delay: 0.64, color: "#A855F7" },
] as const;

interface ClarityReportViewProps {
  topic: string;
  roundNumber: number;
  previousScore?: number | null;
  report: GradeResponse;
  isPro?: boolean;
  onExportPdf?: () => void;
  onAddGapToQueue?: (concept: string, note: string) => void;
  onUnlockFeature?: (featureName: string, reason: string) => void;
  onStartNextRound: () => void;
  onBackToTranscript: () => void;
}

function getScoreTier(score: number): {
  label: string;
  badgeClass: string;
} {
  if (score >= 85) {
    return {
      label: "Ascent Master",
      badgeClass: "border-[#D946EF]/55 bg-[#D946EF]/18 text-[#F5D0FE]",
    };
  }
  if (score >= 65) {
    return {
      label: "Clear Communicator",
      badgeClass: "border-[#7C3AED]/55 bg-[#7C3AED]/20 text-[#E9D5FF]",
    };
  }
  return {
    label: "Building Intuition",
    badgeClass: "border-[#C4B5FD]/35 bg-[#414361]/45 text-[#C4B5FD]",
  };
}

export function ClarityReportView({
  topic,
  roundNumber,
  previousScore,
  report,
  isPro = false,
  onExportPdf,
  onAddGapToQueue,
  onUnlockFeature,
  onStartNextRound,
  onBackToTranscript,
}: ClarityReportViewProps) {
  const { appearance } = useAppearance();
  const prefersReduced = useReducedMotion();
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [queuedConcepts, setQueuedConcepts] = useState<string[]>([]);
  const gradientId = useId();

  const clampedScore = Math.max(0, Math.min(100, report.clarity_score));
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const targetStrokeOffset =
    circumference - (clampedScore / 100) * circumference;
  const isHighMastery = clampedScore >= 85;

  const tier = getScoreTier(report.clarity_score);
  const delta =
    typeof previousScore === "number"
      ? report.clarity_score - previousScore
      : null;

  const isBeige = false;
  const isWhite = appearance === "white";

  const subscores = [
    {
      label: "Simplicity",
      value: report.subscores.simplicity,
      gradient: isBeige
        ? "linear-gradient(90deg, #9A4220, #C26B3E)"
        : isWhite
          ? "linear-gradient(90deg, #6D28D9, #9333EA)"
          : "linear-gradient(90deg, #7C3AED, #D946EF)",
    },
    {
      label: "Logical Flow",
      value: report.subscores.logic,
      gradient: isBeige
        ? "linear-gradient(90deg, #7C3316, #B45309)"
        : isWhite
          ? "linear-gradient(90deg, #5B21B6, #7C3AED)"
          : "linear-gradient(90deg, #5F0099, #A855F7)",
    },
    {
      label: "Visual Alignment",
      value: report.subscores.visual_alignment,
      gradient: isBeige
        ? "linear-gradient(90deg, #9A4220, #0369A1)"
        : isWhite
          ? "linear-gradient(90deg, #6D28D9, #0284C7)"
          : "linear-gradient(90deg, #7C3AED, #38BDF8)",
    },
  ];

  return (
    <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 transition-all duration-300">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D946EF]">
            Clarity Score Report • Round {roundNumber}
          </p>
          <h2 className="text-base font-bold text-white">{topic}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[#C084FC]/25 bg-[#1a1229] px-3 py-1 text-xs font-medium text-[#E9D5FF] transition-colors hover:border-[#D946EF]/55 hover:text-white"
            >
              <FileDown className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
              <span>Export PDF</span>
              {!isPro && <ProBadge locked />}
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTranscript}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#C084FC]/20 bg-[#0D0A14]/70 px-3 py-1 text-xs font-medium text-[#C4B5FD] transition-colors hover:border-[#D946EF]/55 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Transcript</span>
          </button>
        </div>
      </div>

      {/* Royal-Purple to Electric-Orchid Circular Gauge + 3 Sub-Score Bars */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#C084FC]/18 bg-[#0D0A14]/75 p-4 sm:grid-cols-[144px_1fr] sm:items-center">
        <div className="flex flex-col items-center justify-center">
          <div className="relative flex h-32 w-32 items-center justify-center">
            <svg
              role="img"
              aria-label={`Overall clarity score ${report.clarity_score} out of 100`}
              viewBox="0 0 120 120"
              className={`h-32 w-32 -rotate-90 ${
                appearance === "original"
                  ? "drop-shadow-[0_0_16px_rgba(217,70,239,0.3)]"
                  : ""
              }`}
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop
                    offset="0%"
                    stopColor={
                      isBeige ? "#9A4220" : isWhite ? "#6D28D9" : "#7C3AED"
                    }
                  />
                  <stop
                    offset="100%"
                    stopColor={
                      isBeige ? "#C26B3E" : isWhite ? "#9333EA" : "#D946EF"
                    }
                  />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={
                  isBeige
                    ? "rgba(94, 67, 40, 0.16)"
                    : isWhite
                      ? "rgba(17, 13, 31, 0.11)"
                      : "rgba(65, 67, 97, 0.55)"
                }
                strokeWidth="10"
              />
              <motion.circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={`url(#${gradientId})`}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{
                  strokeDashoffset: prefersReduced
                    ? targetStrokeOffset
                    : circumference,
                }}
                animate={{ strokeDashoffset: targetStrokeOffset }}
                transition={
                  prefersReduced
                    ? { duration: 0.01 }
                    : { duration: 0.9, ease: SMOOTH_EASE }
                }
              />
            </svg>

            {/* Restrained Prism Sparkles for 85+ Mastery Scores */}
            {isHighMastery && !prefersReduced && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                {PRISM_SPARKLES.map((sp) => (
                  <motion.span
                    key={sp.id}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
                    animate={{
                      x: sp.x,
                      y: sp.y,
                      scale: [0, 1.15, 0.7, 0],
                      opacity: [0, 0.95, 0.75, 0],
                      rotate: 45,
                    }}
                    transition={{
                      duration: 1.25,
                      delay: sp.delay,
                      ease: SMOOTH_EASE,
                    }}
                    style={{
                      width: sp.size,
                      height: sp.size,
                      backgroundColor: sp.color,
                    }}
                    className="absolute rounded-[1.5px]"
                  />
                ))}
              </div>
            )}

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <AnimatedNumber
                value={report.clarity_score}
                duration={0.9}
                className="font-mono text-3xl font-extrabold text-white"
              />
              <span className="text-[10px] font-medium uppercase tracking-wider text-[#C4B5FD]">
                / 100
              </span>
            </div>
          </div>

          <motion.span
            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.25, ease: SMOOTH_EASE }}
            className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tier.badgeClass}`}
          >
            <Award className="h-3 w-3" aria-hidden="true" />
            {tier.label}
          </motion.span>

          {delta !== null && (
            <span
              className={`mt-1 text-[11px] font-semibold ${
                delta >= 0 ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {delta >= 0 ? `+${delta}` : delta} pts vs Round {roundNumber - 1}
            </span>
          )}
        </div>

        {/* 3 Sub-Score Bars (staggered 100ms apart) */}
        <div className="space-y-3">
          {subscores.map((sub, idx) => {
            const pct = Math.max(4, Math.min(100, sub.value));
            return (
              <div key={sub.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#E9D5FF]">{sub.label}</span>
                  <span className="font-mono font-bold text-white">
                    <AnimatedNumber value={sub.value} duration={0.7} />%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#1E1633]">
                  <motion.div
                    initial={prefersReduced ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={
                      prefersReduced
                        ? { duration: 0.01 }
                        : {
                            duration: 0.65,
                            delay: 0.14 + idx * 0.1,
                            ease: SMOOTH_EASE,
                          }
                    }
                    className="h-full origin-left rounded-full"
                    style={{
                      width: `${pct}%`,
                      background: sub.gradient,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* What You Explained Well */}
      <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/65 p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          What You Explained Well
        </h3>
        <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#E9D5FF]">
          {report.strengths.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Unexplained Jargon Detected */}
      <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/65 p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D946EF]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Unexplained Jargon Detected
        </h3>
        {report.flagged_jargon.length === 0 ? (
          <p className="mt-2 text-xs text-[#C4B5FD]">
            Zero unexplained textbook buzzwords slipped through — great
            plain-English clarity!
          </p>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {report.flagged_jargon.map((item, idx) => (
              <li
                key={idx}
                className="rounded-xl border border-[#C084FC]/14 bg-[#1E1633]/80 px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-[#D946EF]/20 px-1.5 py-0.5 font-semibold text-[#F5D0FE]">
                    {item.term}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <span className="text-white">{item.simpler_way}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Skipped Steps & Conceptual Gaps */}
      <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/65 p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
          <GitBranch className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
          Skipped Steps &amp; Conceptual Gaps
        </h3>
        {report.skipped_steps.length === 0 ? (
          <p className="mt-2 text-xs text-[#C4B5FD]">
            No major logical jumps detected — every step connected smoothly.
          </p>
        ) : (
          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#E9D5FF]">
            {report.skipped_steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#A855F7]"
                />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Whiteboard Visual Feedback */}
      <section className="rounded-2xl border border-[#7C3AED]/35 bg-[#261845]/75 p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
          <Eye className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
          Whiteboard Visual Feedback
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[#E9D5FF]">
          {report.whiteboard_feedback}
        </p>
      </section>

      {/* AscentLab Pro: Deep Gap-Analysis */}
      <section className="rounded-2xl border border-[#C084FC]/20 bg-[#0D0A14]/75 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
            <Microscope className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
            Deep Gap-Analysis
          </h3>
          <ProBadge locked={!isPro} label={isPro ? "AscentLab Pro" : "Pro"} />
        </div>

        {isPro && report.deep_gap_analysis && report.deep_gap_analysis.length > 0 ? (
          <div className="mt-3 space-y-2.5">
            {report.deep_gap_analysis.map((gap, idx) => {
              const alreadyQueued = queuedConcepts.includes(gap.concept);
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-white">{gap.concept}</p>
                    {onAddGapToQueue && (
                      <button
                        type="button"
                        disabled={alreadyQueued}
                        onClick={() => {
                          setQueuedConcepts((prev) => [...prev, gap.concept]);
                          onAddGapToQueue(
                            gap.concept,
                            `Gap from "${topic}": ${gap.how_to_fix}`,
                          );
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-purple-400/30 bg-[#1B1530] px-2 py-0.5 text-[10px] font-semibold text-[#F5D0FE] transition-colors hover:border-[#D946EF] disabled:opacity-50"
                      >
                        {alreadyQueued ? (
                          <>
                            <CheckCircle2 className="h-2.5 w-2.5 text-emerald-300" aria-hidden="true" />
                            <span>Queued</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Queue</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-[#CBD5E1]">
                    <span className="font-medium text-[#C4B5FD]">Why it matters: </span>
                    {gap.why_it_matters}
                  </p>
                  <p className="mt-1 text-emerald-200/95">
                    <span className="font-medium text-emerald-300">How to fix: </span>
                    {gap.how_to_fix}
                  </p>
                </div>
              );
            })}
          </div>
        ) : isPro ? (
          <p className="mt-2 text-xs text-[#94A3B8]">
            No deep conceptual blind spots flagged on this round.
          </p>
        ) : (
          <div className="mt-2.5 rounded-xl border border-[#D946EF]/25 bg-[#1a1229]/80 p-3.5">
            <p className="text-xs leading-relaxed text-[#CBD5E1]">
              Pinpoint the exact underlying concepts missing from your
              explanation, why examiners test them, and how to fix each one.
            </p>
            <button
              type="button"
              onClick={() =>
                onUnlockFeature?.(
                  "Deep Gap-Analysis",
                  "Reveal exact missing concepts, exam rationale, and step-by-step fixes after every graded session.",
                )
              }
              className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Unlock Deep Gap-Analysis</span>
            </button>
          </div>
        )}
      </section>

      {/* AscentLab Pro: Auto-Generated Active-Recall Flashcards */}
      <section className="rounded-2xl border border-[#C084FC]/20 bg-[#0D0A14]/75 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
            <Layers className="h-4 w-4 text-[#A855F7]" aria-hidden="true" />
            Auto-Generated Flashcards
          </h3>
          <ProBadge locked={!isPro} label={isPro ? "AscentLab Pro" : "Pro"} />
        </div>

        {isPro && report.flashcards && report.flashcards.length > 0 ? (
          (() => {
            const safeIdx = Math.min(cardIndex, report.flashcards.length - 1);
            const activeCard = report.flashcards[safeIdx];
            return (
              <div className="mt-3 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setCardFlipped((f) => !f)}
                  className="flex min-h-[112px] w-full flex-col justify-between rounded-xl border border-purple-400/30 bg-[#1a1229] p-4 text-left transition-all hover:border-[#D946EF]/60"
                >
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D946EF]">
                    {cardFlipped
                      ? `Answer · Card ${safeIdx + 1} of ${report.flashcards.length}`
                      : `Question · Card ${safeIdx + 1} of ${report.flashcards.length} (tap to flip)`}
                  </span>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-white">
                    {cardFlipped ? activeCard.back : activeCard.front}
                  </p>
                  <span className="mt-2 text-[11px] text-[#94A3B8]">
                    {cardFlipped ? "Click to see question" : "Click to reveal answer"}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={safeIdx === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setCardFlipped(false);
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {safeIdx + 1} / {report.flashcards.length}
                  </span>
                  <button
                    type="button"
                    disabled={safeIdx >= report.flashcards.length - 1}
                    onClick={() => {
                      setCardIndex((i) =>
                        Math.min((report.flashcards?.length ?? 1) - 1, i + 1),
                      );
                      setCardFlipped(false);
                    }}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/30 hover:text-white disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()
        ) : isPro ? (
          <p className="mt-2 text-xs text-[#94A3B8]">
            Flashcards will appear automatically on your next graded session.
          </p>
        ) : (
          <div className="mt-2.5 rounded-xl border border-[#D946EF]/25 bg-[#1a1229]/80 p-3.5">
            <p className="text-xs leading-relaxed text-[#CBD5E1]">
              Automatically turn your weak spots and flagged jargon into
              interactive Q&amp;A flashcards right after grading.
            </p>
            <button
              type="button"
              onClick={() =>
                onUnlockFeature?.(
                  "Auto-Generated Flashcards",
                  "Turn every session's conceptual gaps into ready-to-review active-recall flashcards automatically.",
                )
              }
              className="mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-3 py-1.5 text-xs font-semibold text-white transition-all hover:brightness-110"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Unlock Auto-Flashcards</span>
            </button>
          </div>
        )}
      </section>

      {/* Step 4: Simplify & Refine Challenge */}
      <section className="rounded-2xl border border-[#D946EF]/45 bg-gradient-to-br from-[#5F0099]/35 via-[#1E1633]/90 to-[#7C3AED]/25 p-4">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
          <Flame className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
          Step 4 — Simplify &amp; Refine Challenge
        </h3>
        <p className="mt-2 text-sm font-medium leading-relaxed text-white">
          {report.next_challenge}
        </p>

        <button
          type="button"
          onClick={onStartNextRound}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#5F0099] via-[#7C3AED] to-[#D946EF] px-4 py-2.5 text-sm font-bold text-white shadow-[0_0_26px_rgba(217,70,239,0.35)] transition-all duration-300 hover:brightness-110"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>
            Try Round {roundNumber + 1} (Beat Your Score: {report.clarity_score})
          </span>
        </button>
      </section>
    </div>
  );
}
