"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Award, Eye, Loader2, Mic, Sparkles, User } from "lucide-react";
import {
  PERSONA_META,
  type PersonaId,
  type TranscriptTurn,
} from "@/lib/types";
import { SMOOTH_EASE } from "@/components/motion/MotionPrimitives";
import { JargonHighlightedText } from "./JargonHighlightedText";
import { PersonaAvatar } from "./PersonaAvatar";

interface TranscriptFeedProps {
  turns: TranscriptTurn[];
  topic: string;
  persona: PersonaId;
  liveTranscript: string;
  isThinking: boolean;
  roundNumber: number;
  previousChallenge?: string | null;
  readyToGrade?: boolean;
  isGrading?: boolean;
  onFinishAndGrade?: () => void;
}

export function TranscriptFeed({
  turns,
  topic,
  persona,
  liveTranscript,
  isThinking,
  roundNumber,
  previousChallenge,
  readyToGrade = false,
  isGrading = false,
  onFinishAndGrade,
}: TranscriptFeedProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  // Scroll strictly inside the chat feed container so the outer page never extends or jumps
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  }, [turns.length, liveTranscript, isThinking, readyToGrade, prefersReduced]);

  const personaMeta = PERSONA_META[persona];

  return (
    <div
      ref={scrollContainerRef}
      aria-label="Live teaching transcript"
      aria-live="polite"
      className="studio-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-4"
    >
      {/* Round 2+ Challenge Banner */}
      {roundNumber > 1 && previousChallenge && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: SMOOTH_EASE }}
          className="rounded-2xl border border-[#D946EF]/35 bg-[#5F0099]/25 p-3.5 text-xs"
        >
          <p className="font-bold uppercase tracking-wider text-[#F5D0FE]">
            Round {roundNumber} — Simplify &amp; Refine Challenge
          </p>
          <p className="mt-1 leading-relaxed text-[#E9D5FF]">
            {previousChallenge}
          </p>
        </motion.div>
      )}

      {/* Empty State */}
      <AnimatePresence mode="wait">
        {turns.length === 0 && !liveTranscript && !isThinking && (
          <motion.div
            key="transcript-empty"
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: SMOOTH_EASE }}
            className="flex h-full min-h-[170px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#C084FC]/18 bg-[#0D0A14]/45 px-5 py-6 text-center"
          >
            <PersonaAvatar persona={persona} size={48} className="mb-3" />
            <p className="text-sm font-semibold text-white">
              {topic.trim()
                ? `Ready to teach \u201C${topic.trim()}\u201D`
                : "Pick a topic to start teaching"}
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#9CA3AF]">
              Tap the mic or type below to explain it in plain English.{" "}
              <span className="font-semibold text-[#C4B5FD]">
                {personaMeta.name}
              </span>{" "}
              will catch unexplained jargon and inspect your whiteboard.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Conversation Turns with crisp bubble entrances */}
      {turns.map((turn) => {
        if (turn.role === "student") {
          const jargonCount = turn.flaggedJargon?.length ?? 0;
          return (
            <motion.div
              key={turn.id}
              initial={
                prefersReduced ? false : { opacity: 0, y: 12, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.26, ease: SMOOTH_EASE }}
              className="flex justify-end"
            >
              <article className="max-w-[90%] rounded-2xl rounded-tr-sm border border-[#C084FC]/18 bg-[#1E1633] px-3.5 py-2.5 shadow-sm transition-colors duration-200">
                <div className="mb-1 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C4B5FD]">
                    <User className="h-3 w-3 text-[#D946EF]" aria-hidden="true" />
                    You
                  </span>
                  {jargonCount > 0 && (
                    <motion.span
                      initial={prefersReduced ? false : { scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                      className="rounded-full border border-[#D946EF]/35 bg-[#D946EF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F5D0FE]"
                    >
                      {jargonCount} jargon {jargonCount === 1 ? "term" : "terms"}
                    </motion.span>
                  )}
                </div>
                <JargonHighlightedText
                  text={turn.text}
                  flaggedJargon={turn.flaggedJargon}
                />
              </article>
            </motion.div>
          );
        }

        const aiPersona = turn.persona ?? persona;
        const aiMeta = PERSONA_META[aiPersona];

        return (
          <motion.div
            key={turn.id}
            initial={
              prefersReduced ? false : { opacity: 0, y: 12, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.28, ease: SMOOTH_EASE }}
            className="flex items-start justify-start gap-2.5"
          >
            {/* Crisp 28px Circular AI Avatar beside every AI bubble */}
            <PersonaAvatar persona={aiPersona} size={28} className="mt-0.5" />

            <article className="max-w-[86%] rounded-2xl rounded-tl-sm border border-[#7C3AED]/35 bg-[#261845] px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-colors duration-200">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[#E9D5FF]">
                  {aiMeta.name}
                </span>

                {turn.gapDetected && (
                  <span className="rounded-full border border-[#D946EF]/40 bg-[#D946EF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#F5D0FE]">
                    Gap Probed
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-white">{turn.text}</p>

              {/* Crisp Lavender Canvas Sight Vision Badge */}
              {turn.whiteboardObservation && (
                <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#C4B5FD]/25 bg-[#414361]/35 px-2.5 py-2 text-xs text-[#E9D5FF]">
                  <Eye
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4B5FD]"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-semibold text-[#C4B5FD]">
                      Canvas Sight:{" "}
                    </span>
                    <span className="text-white/90">
                      {turn.whiteboardObservation}
                    </span>
                  </div>
                </div>
              )}
            </article>
          </motion.div>
        );
      })}

      {/* Real-time Interim Speech Preview Bubble */}
      <AnimatePresence>
        {liveTranscript && (
          <motion.div
            key="live-interim-bubble"
            initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: SMOOTH_EASE }}
            className="flex justify-end"
          >
            <div className="max-w-[90%] rounded-2xl rounded-tr-sm border border-[#D946EF]/50 bg-[#D946EF]/12 px-3.5 py-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#F5D0FE]">
                <Mic
                  className="h-3 w-3 animate-pulse text-[#D946EF]"
                  aria-hidden="true"
                />
                <span>Listening live...</span>
              </div>
              <p className="text-sm italic leading-relaxed text-white/90">
                {liveTranscript}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Thinking Indicator with subtle shimmer wave */}
      <AnimatePresence>
        {isThinking && (
          <motion.div
            key="ai-thinking-bubble"
            initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="flex items-center justify-start gap-2.5"
          >
            <PersonaAvatar persona={persona} size={28} voiceStatus="thinking" />
            <div className="ascent-thinking-shimmer inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#C084FC]/25 bg-[#261845]/90 px-3.5 py-2.5 text-xs font-medium text-[#C4B5FD]">
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-[#D946EF]"
                aria-hidden="true"
              />
              <span>Analyzing explanation &amp; canvas...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-Chat Session Wrap-Up Card when the AI signals ready_to_grade */}
      <AnimatePresence>
        {readyToGrade && !isThinking && onFinishAndGrade && (
          <motion.div
            key="ready-to-grade-card"
            initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.24, ease: SMOOTH_EASE }}
            className="rounded-2xl border border-[#D946EF]/40 bg-gradient-to-br from-[#7C3AED]/20 via-[#1E1535] to-[#D946EF]/15 p-3.5 text-center shadow-[0_10px_30px_rgba(124,58,237,0.18)]"
          >
            <p className="text-xs font-bold text-[#F5D0FE]">
              Feynman Check Complete
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#CBD5E1]">
              You&apos;ve covered enough ground to get your Clarity Score, gap analysis, and whiteboard feedback.
            </p>
            <button
              type="button"
              disabled={isGrading}
              onClick={onFinishAndGrade}
              className="mt-2.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all hover:brightness-110 disabled:opacity-50"
            >
              {isGrading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Generating Clarity Report...</span>
                </>
              ) : (
                <>
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View My Clarity Score</span>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
