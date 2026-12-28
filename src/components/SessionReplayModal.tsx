"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Eye,
  FileDown,
  Flame,
  GitBranch,
  HardDrive,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Microscope,
  RotateCcw,
  Timer,
  User,
  X,
} from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { useUpgradeModal } from "@/context/UpgradeModalContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { exportStudyNotesAsPdf } from "@/lib/exportPdf";
import {
  PERSONA_META,
  type SavedSessionRecord,
  type TranscriptTurn,
} from "@/lib/types";
import { MODAL_CARD_TRANSITION } from "@/components/motion/MotionPrimitives";
import { JargonHighlightedText } from "./JargonHighlightedText";
import { PersonaAvatar } from "./PersonaAvatar";
import { ProBadge } from "./ProBadge";
import { formatDuration } from "./StudioHeader";

interface SessionReplayModalProps {
  session: SavedSessionRecord | null;
  progressionLabel?: string | null;
  onClose: () => void;
  onPracticeNextRound: (session: SavedSessionRecord) => void;
}

function formatDateTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp));
  } catch {
    return "";
  }
}

function normalizeThumbnailSrc(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("data:image/")) return raw;
  return `data:image/jpeg;base64,${raw}`;
}

export function SessionReplayModal({
  session,
  progressionLabel,
  onClose,
  onPracticeNextRound,
}: SessionReplayModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const entitlements = useEntitlements();
  const { openUpgradeModal } = useUpgradeModal();
  const { showToast } = useToast();

  const [cardState, setCardState] = useState<{
    sessionId: string;
    index: number;
    flipped: boolean;
  }>({ sessionId: "", index: 0, flipped: false });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (session && !dialog.open) {
      dialog.showModal();
    }
  }, [session]);

  const report = session?.clarityReport;
  const meta = session ? PERSONA_META[session.persona] : null;
  const personaDisplayName =
    session?.persona === "custom" && session.customPersonaName
      ? session.customPersonaName
      : meta?.name ?? "";
  const thumbnailSrc = session
    ? normalizeThumbnailSrc(session.whiteboardThumbnail)
    : null;

  const activeCardIndex =
    session && cardState.sessionId === session.id ? cardState.index : 0;
  const isCardFlipped =
    session && cardState.sessionId === session.id ? cardState.flipped : false;

  const handleExportPdf = () => {
    if (!session || !report) return;
    if (!entitlements.canExportPdf) {
      onClose();
      openUpgradeModal({
        featureName: "Export Whiteboard & Notes as PDF",
        reason:
          "Download printable PDF study sheets with your saved whiteboard, Clarity Score, Deep Gap-Analysis, and flashcards.",
      });
      return;
    }
    const turns: TranscriptTurn[] = session.transcript.map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      persona: m.persona,
      timestamp: m.timestamp,
      flaggedJargon: m.flagged_jargon,
      whiteboardObservation: m.whiteboard_observation,
      gapDetected: m.gap_detected,
    }));
    const ok = exportStudyNotesAsPdf({
      topic: session.topic,
      subjectTag: session.subjectTag,
      personaName: personaDisplayName,
      roundNumber: session.roundNumber,
      whiteboardImageDataUrl: thumbnailSrc,
      report,
      turns,
    });
    if (!ok) {
      showToast("Allow popups in your browser to export your PDF study sheet.", "warning");
    }
  };

  return (
    <dialog
      id="session-replay-modal"
      ref={dialogRef}
      aria-labelledby="session-replay-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
          onClose();
        }
      }}
      className="studio-modal"
    >
      <AnimatePresence
        onExitComplete={() => {
          if (dialogRef.current?.open) {
            dialogRef.current.close();
          }
        }}
      >
        {session && report && meta && (
          <motion.div
            key={session.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="flex min-h-full w-full items-center justify-center p-3 sm:p-6"
          >
            <motion.div
              ref={cardRef}
              initial={
                prefersReduced
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.96, y: 10 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.96, y: 6 }
              }
              transition={MODAL_CARD_TRANSITION}
              className="ascent-glass-strong studio-modal-card flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl text-white shadow-[0_28px_80px_rgba(0,0,0,0.88)]"
            >
            {/* Modal Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C084FC]/16 bg-[#0D0A14]/70 px-5 py-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <PersonaAvatar persona={session.persona} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#D946EF]/45 bg-[#D946EF]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F5D0FE]">
                      Round {session.roundNumber}
                    </span>
                    <span className="rounded-full bg-[#414361]/55 px-2.5 py-0.5 text-[11px] font-semibold text-[#C4B5FD]">
                      {personaDisplayName}
                    </span>
                    {session.sessionMode === "oral_exam" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D946EF]/45 bg-[#D946EF]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                        <Timer className="h-3 w-3" aria-hidden="true" />
                        Oral Exam
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        session.source === "cloud"
                          ? "border-[#7C3AED]/50 bg-[#5F0099]/30 text-[#E9D5FF]"
                          : "border-[#C084FC]/18 bg-[#0D0A14]/60 text-[#9CA3AF]"
                      }`}
                    >
                      {session.source === "cloud" ? (
                        <Cloud
                          className="h-3 w-3 text-[#D946EF]"
                          aria-hidden="true"
                        />
                      ) : (
                        <HardDrive className="h-3 w-3" aria-hidden="true" />
                      )}
                      {session.source === "cloud"
                        ? "Firestore Synced"
                        : "Local Guest"}
                    </span>
                  </div>

                  <h2
                    id="session-replay-title"
                    className="mt-1.5 text-lg font-bold text-white"
                  >
                    {session.topic}
                  </h2>

                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
                    <span className="inline-flex items-center gap-1 font-mono text-[#C4B5FD]">
                      <Clock
                        className="h-3.5 w-3.5 text-[#D946EF]"
                        aria-hidden="true"
                      />
                      {formatDuration(session.durationSeconds)}
                    </span>
                    <span>{formatDateTime(session.createdAt)}</span>
                    {progressionLabel && (
                      <span className="rounded-full border border-[#7C3AED]/45 bg-[#7C3AED]/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E9D5FF]">
                        {progressionLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#C084FC]/25 bg-[#1a1229] px-3.5 py-1.5 text-xs font-semibold text-[#E9D5FF] transition-colors hover:border-[#D946EF]/60 hover:text-white"
                >
                  <FileDown className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
                  <span>Export PDF</span>
                  {!entitlements.canExportPdf && <ProBadge locked />}
                </button>
                <button
                  type="button"
                  autoFocus
                  aria-label="Close session replay"
                  onClick={onClose}
                  className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border border-[#C084FC]/18 bg-[#0D0A14]/70 text-[#C4B5FD] transition-colors hover:border-[#D946EF]/60 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Scrollable Replay Content */}
            <div className="studio-scroll flex-1 space-y-5 overflow-y-auto p-5">
              {/* Top Grid: Whiteboard Thumbnail + Clarity Score Summary */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Saved Whiteboard Drawing Thumbnail */}
                <section className="flex flex-col rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/75 p-4">
                  <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
                    <ImageIcon
                      className="h-4 w-4 text-[#D946EF]"
                      aria-hidden="true"
                    />
                    Saved Whiteboard Snapshot
                  </h3>

                  {thumbnailSrc ? (
                    <div className="overflow-hidden rounded-xl border border-[#C084FC]/18 bg-[#0D0A14]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumbnailSrc}
                        alt={`Saved whiteboard sketch for ${session.topic} Round ${session.roundNumber}`}
                        className="h-auto max-h-60 w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex min-h-[150px] flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#C084FC]/18 bg-[#161124]/60 px-4 py-6 text-center">
                      <ImageIcon
                        className="mb-2 h-6 w-6 text-[#414361]"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-medium text-[#9CA3AF]">
                        No whiteboard drawing saved for this session
                      </p>
                    </div>
                  )}

                  <div className="mt-3 rounded-xl border border-[#7C3AED]/35 bg-[#261845]/75 px-3 py-2.5 text-xs text-[#E9D5FF]">
                    <span className="font-semibold text-[#C4B5FD]">
                      Visual Feedback:{" "}
                    </span>
                    {report.whiteboard_feedback}
                  </div>
                </section>

                {/* Clarity Score Breakdown */}
                <section className="flex flex-col justify-between rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/75 p-4">
                  <div>
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
                      <Award
                        className="h-4 w-4 text-[#D946EF]"
                        aria-hidden="true"
                      />
                      Clarity Score Breakdown
                    </h3>

                    <div className="mt-3 flex items-center gap-4">
                      <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#D946EF]/65 bg-gradient-to-br from-[#5F0099]/40 to-[#7C3AED]/30 shadow-[0_0_24px_rgba(217,70,239,0.25)]">
                        <span className="font-mono text-3xl font-extrabold text-white">
                          {report.clarity_score}
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                          / 100
                        </span>
                      </div>

                      <div className="flex-1 space-y-2.5">
                        {[
                          {
                            label: "Simplicity",
                            value: report.subscores.simplicity,
                            gradient: "linear-gradient(90deg, #7C3AED, #D946EF)",
                          },
                          {
                            label: "Logical Flow",
                            value: report.subscores.logic,
                            gradient: "linear-gradient(90deg, #5F0099, #A855F7)",
                          },
                          {
                            label: "Visual Alignment",
                            value: report.subscores.visual_alignment,
                            gradient: "linear-gradient(90deg, #7C3AED, #38BDF8)",
                          },
                        ].map((bar) => (
                          <div key={bar.label}>
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="text-[#C4B5FD]">{bar.label}</span>
                              <span className="font-mono font-bold text-white">
                                {bar.value}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E1633]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.max(4, Math.min(100, bar.value))}%`,
                                  background: bar.gradient,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Next Challenge */}
                  <div className="mt-4 rounded-xl border border-[#D946EF]/40 bg-[#5F0099]/25 px-3.5 py-2.5 text-xs">
                    <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#F5D0FE]">
                      <Flame
                        className="h-3.5 w-3.5 text-[#D946EF]"
                        aria-hidden="true"
                      />
                      Refinement Challenge
                    </p>
                    <p className="mt-1 leading-relaxed text-[#E9D5FF]">
                      {report.next_challenge}
                    </p>
                  </div>
                </section>
              </div>

              {/* Strengths, Jargon, and Skipped Steps */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Strengths
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#E9D5FF]">
                    {report.strengths.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D946EF]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Jargon Flagged
                  </h3>
                  {report.flagged_jargon.length === 0 ? (
                    <p className="mt-2 text-xs text-[#9CA3AF]">
                      No unexplained jargon detected.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-xs">
                      {report.flagged_jargon.map((j, idx) => (
                        <li
                          key={idx}
                          className="rounded-lg border border-[#C084FC]/14 bg-[#1E1633] px-2.5 py-1.5"
                        >
                          <span className="font-semibold text-[#F5D0FE]">
                            {j.term}
                          </span>{" "}
                          <ArrowRight
                            className="inline h-3 w-3 text-[#9CA3AF]"
                            aria-hidden="true"
                          />{" "}
                          <span className="text-white">{j.simpler_way}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/70 p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C4B5FD]">
                    <GitBranch
                      className="h-3.5 w-3.5 text-[#A855F7]"
                      aria-hidden="true"
                    />
                    Skipped Steps
                  </h3>
                  {report.skipped_steps.length === 0 ? (
                    <p className="mt-2 text-xs text-[#9CA3AF]">
                      No conceptual gaps flagged.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#E9D5FF]">
                      {report.skipped_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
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
              </div>

              {/* AscentLab Pro Saved Deep Gap-Analysis & Interactive Flashcards */}
              {((report.deep_gap_analysis && report.deep_gap_analysis.length > 0) ||
                (report.flashcards && report.flashcards.length > 0)) && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {report.deep_gap_analysis &&
                    report.deep_gap_analysis.length > 0 && (
                      <section className="rounded-2xl border border-[#D946EF]/25 bg-[#0D0A14]/75 p-4">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
                            <Microscope
                              className="h-3.5 w-3.5 text-[#D946EF]"
                              aria-hidden="true"
                            />
                            Deep Gap-Analysis
                          </h3>
                          <ProBadge locked={false} label="AscentLab Pro" />
                        </div>
                        <div className="space-y-2">
                          {report.deep_gap_analysis.map((gap, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-white/[0.08] bg-[#1a1229] p-3 text-xs"
                            >
                              <p className="font-semibold text-white">
                                {gap.concept}
                              </p>
                              <p className="mt-1 text-[#CBD5E1]">
                                <span className="font-medium text-[#C4B5FD]">
                                  Why:{" "}
                                </span>
                                {gap.why_it_matters}
                              </p>
                              <p className="mt-1 text-emerald-200/95">
                                <span className="font-medium text-emerald-300">
                                  Fix:{" "}
                                </span>
                                {gap.how_to_fix}
                              </p>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                  {report.flashcards && report.flashcards.length > 0 && (() => {
                    const cards = report.flashcards;
                    const safeIdx = Math.min(activeCardIndex, cards.length - 1);
                    const card = cards[safeIdx];
                    return (
                      <section className="rounded-2xl border border-[#7C3AED]/30 bg-[#0D0A14]/75 p-4">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5D0FE]">
                            <Layers
                              className="h-3.5 w-3.5 text-[#A855F7]"
                              aria-hidden="true"
                            />
                            Saved Flashcards ({cards.length})
                          </h3>
                          <ProBadge locked={false} label="AscentLab Pro" />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCardState({
                              sessionId: session.id,
                              index: safeIdx,
                              flipped: !isCardFlipped,
                            })
                          }
                          className="flex min-h-[124px] w-full flex-col justify-between rounded-xl border border-purple-400/30 bg-[#1a1229] p-4 text-left transition-all hover:border-[#D946EF]/60"
                        >
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D946EF]">
                            {isCardFlipped
                              ? `Answer · Card ${safeIdx + 1} of ${cards.length}`
                              : `Question · Card ${safeIdx + 1} of ${cards.length} (tap to flip)`}
                          </span>
                          <p className="mt-2 text-sm font-medium leading-relaxed text-white">
                            {isCardFlipped ? card.back : card.front}
                          </p>
                          <span className="mt-2 text-[11px] text-[#94A3B8]">
                            {isCardFlipped
                              ? "Click to see question"
                              : "Click to reveal answer"}
                          </span>
                        </button>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={safeIdx === 0}
                            onClick={() =>
                              setCardState({
                                sessionId: session.id,
                                index: Math.max(0, safeIdx - 1),
                                flipped: false,
                              })
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/35 hover:text-white disabled:opacity-40"
                          >
                            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            Prev
                          </button>
                          <span className="font-mono text-[11px] text-[#94A3B8]">
                            {safeIdx + 1} / {cards.length}
                          </span>
                          <button
                            type="button"
                            disabled={safeIdx >= cards.length - 1}
                            onClick={() =>
                              setCardState({
                                sessionId: session.id,
                                index: Math.min(cards.length - 1, safeIdx + 1),
                                flipped: false,
                              })
                            }
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-[#1a1229] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-purple-400/35 hover:text-white disabled:opacity-40"
                          >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </section>
                    );
                  })()}
                </div>
              )}

              {/* Full Saved Transcript with Highlighted Jargon & Circular AI Avatars */}
              <section className="rounded-2xl border border-[#C084FC]/16 bg-[#0D0A14]/70 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
                    <MessageSquare
                      className="h-4 w-4 text-[#D946EF]"
                      aria-hidden="true"
                    />
                    Full Transcript Replay ({session.transcript.length}{" "}
                    {session.transcript.length === 1 ? "message" : "messages"})
                  </h3>
                  <span className="text-[11px] text-[#9CA3AF]">
                    Hover or click highlighted words for jargon notes
                  </span>
                </div>

                {session.transcript.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#C084FC]/18 px-4 py-6 text-center text-xs text-[#9CA3AF]">
                    Transcript messages were not saved for this older session.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {session.transcript.map((msg) => {
                      if (msg.role === "student") {
                        return (
                          <div key={msg.id} className="flex justify-end">
                            <article className="max-w-[90%] rounded-2xl rounded-tr-sm border border-[#C084FC]/18 bg-[#1E1633] px-3.5 py-2.5">
                              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#C4B5FD]">
                                <User
                                  className="h-3 w-3 text-[#D946EF]"
                                  aria-hidden="true"
                                />
                                <span>You</span>
                              </div>
                              <JargonHighlightedText
                                text={msg.text}
                                flaggedJargon={msg.flagged_jargon}
                              />
                            </article>
                          </div>
                        );
                      }

                      const msgPersona = msg.persona ?? session.persona;
                      return (
                        <div
                          key={msg.id}
                          className="flex items-start justify-start gap-2.5"
                        >
                          <PersonaAvatar
                            persona={msgPersona}
                            size={28}
                            className="mt-0.5"
                          />
                          <article className="max-w-[86%] rounded-2xl rounded-tl-sm border border-[#7C3AED]/35 bg-[#261845] px-3.5 py-2.5">
                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#E9D5FF]">
                              <span>{PERSONA_META[msgPersona].name}</span>
                            </div>
                            <p className="text-sm leading-relaxed text-white">
                              {msg.text}
                            </p>
                            {msg.whiteboard_observation && (
                              <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#C4B5FD]/25 bg-[#414361]/35 px-2.5 py-1.5 text-xs text-[#E9D5FF]">
                                <Eye
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4B5FD]"
                                  aria-hidden="true"
                                />
                                <span>
                                  <strong className="text-[#C4B5FD]">
                                    Canvas Sight:{" "}
                                  </strong>
                                  {msg.whiteboard_observation}
                                </span>
                              </div>
                            )}
                          </article>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C084FC]/16 bg-[#0D0A14]/75 px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-9 items-center justify-center rounded-full border border-[#C084FC]/20 bg-[#161124] px-4 py-2 text-xs font-semibold text-[#C4B5FD] transition-colors hover:border-[#D946EF]/60 hover:text-white"
              >
                Close Replay
              </button>
              <button
                type="button"
                onClick={() => {
                  onPracticeNextRound(session);
                  onClose();
                }}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#5F0099] via-[#7C3AED] to-[#D946EF] px-5 py-2 text-xs font-bold text-white shadow-[0_0_20px_rgba(124,58,237,0.4)] transition-all hover:brightness-110"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Practice Round {session.roundNumber + 1} on &ldquo;
                  {session.topic}&rdquo;
                </span>
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}
