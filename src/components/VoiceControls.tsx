"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Gauge,
  Info,
  Mic,
  MicOff,
  Send,
  Square,
} from "lucide-react";
import type { VoiceStatus } from "@/lib/types";
import {
  SMOOTH_EASE,
  SNAPPY_SPRING,
} from "@/components/motion/MotionPrimitives";

interface VoiceControlsProps {
  topic: string;
  voiceStatus: VoiceStatus;
  isSpeechSupported: boolean;
  isMicActive: boolean;
  isAiSpeaking: boolean;
  autoRespond: boolean;
  onToggleAutoRespond: () => void;
  speechRate: 1 | 1.15;
  onToggleSpeechRate: () => void;
  liveTranscript: string;
  silenceCountdownActive: boolean;
  onToggleMic: () => void;
  onStopAiSpeaking: () => void;
  onManualCheckMe: () => void;
  onSendText: (text: string) => void;
  isBusy: boolean;
  voiceDisabledByAdmin?: boolean;
}

const STATUS_META: Record<
  VoiceStatus,
  { label: string; dotClass: string; pillClass: string }
> = {
  idle: {
    label: "Idle",
    dotClass: "bg-[#9CA3AF]",
    pillClass: "border-[#C084FC]/16 bg-[#0D0A14]/65 text-[#C4B5FD]",
  },
  listening: {
    label: "Listening",
    dotClass: "bg-[#D946EF]",
    pillClass: "border-[#D946EF]/60 bg-[#D946EF]/15 text-[#F5D0FE]",
  },
  thinking: {
    label: "Thinking",
    dotClass: "bg-[#A855F7]",
    pillClass: "border-[#7C3AED]/60 bg-[#7C3AED]/20 text-[#E9D5FF]",
  },
  speaking: {
    label: "AI Speaking",
    dotClass: "bg-[#D946EF]",
    pillClass: "border-[#D946EF]/55 bg-[#5F0099]/40 text-white",
  },
};

const EQUALIZER_PHASES = [
  { key: "b1", min: 0.28, max: 0.72, duration: 0.62, delay: 0 },
  { key: "b2", min: 0.38, max: 1.0, duration: 0.52, delay: 0.1 },
  { key: "b3", min: 0.32, max: 0.92, duration: 0.68, delay: 0.18 },
  { key: "b4", min: 0.36, max: 0.98, duration: 0.56, delay: 0.06 },
  { key: "b5", min: 0.26, max: 0.74, duration: 0.64, delay: 0.14 },
] as const;

/**
 * Optional, non-blocking Web Audio AnalyserNode volume meter.
 * Samples 5 frequency bands when mic stream is accessible; falls back seamlessly
 * to organic Framer Motion waves whenever unavailable or reduced-motion is set.
 */
function useMicEqualizerLevels(active: boolean): number[] | null {
  const prefersReduced = useReducedMotion();
  const [levels, setLevels] = useState<number[] | null>(null);

  useEffect(() => {
    if (!active || prefersReduced) return;
    if (
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;

    const cleanup = () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };

    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;

        audioCtx = new AudioCtx();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.75;
        const source = audioCtx.createMediaStreamSource(mediaStream);
        source.connect(analyser);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const bucketIndices = [2, 4, 7, 10, 14];
        let frameTick = 0;

        const sample = () => {
          if (cancelled) return;
          frameTick += 1;
          if (frameTick % 2 === 0) {
            analyser.getByteFrequencyData(freqData);
            const next = bucketIndices.map((idx) => {
              const raw = (freqData[idx] ?? 0) / 255;
              return Math.max(0.24, Math.min(1, 0.24 + raw * 1.15));
            });
            setLevels(next);
          }
          rafId = requestAnimationFrame(sample);
        };
        rafId = requestAnimationFrame(sample);
      })
      .catch(() => {
        // Silently fall back to smooth organic Framer Motion wave animation
      });

    return () => {
      cleanup();
      setLevels(null);
    };
  }, [active, prefersReduced]);

  return active && !prefersReduced ? levels : null;
}

function VoiceEqualizer({
  levels,
  barColorClass = "bg-white",
  heightClass = "h-3.5",
}: {
  levels: number[] | null;
  barColorClass?: string;
  heightClass?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${heightClass} items-center gap-[2px]`}
    >
      {EQUALIZER_PHASES.map((bar, idx) => {
        const liveLevel = levels?.[idx];
        return (
          <motion.span
            key={bar.key}
            className={`h-full w-[2.5px] origin-center rounded-full ${barColorClass}`}
            animate={
              prefersReduced
                ? { scaleY: 0.55 }
                : typeof liveLevel === "number"
                  ? { scaleY: liveLevel }
                  : { scaleY: [bar.min, bar.max, bar.min] }
            }
            transition={
              typeof liveLevel === "number"
                ? { duration: 0.08, ease: "linear" }
                : {
                    duration: bar.duration,
                    delay: bar.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }
            }
          />
        );
      })}
    </span>
  );
}

export function VoiceControls({
  topic,
  voiceStatus,
  isSpeechSupported,
  isMicActive,
  isAiSpeaking,
  autoRespond,
  onToggleAutoRespond,
  speechRate,
  onToggleSpeechRate,
  liveTranscript,
  silenceCountdownActive,
  onToggleMic,
  onStopAiSpeaking,
  onManualCheckMe,
  onSendText,
  isBusy,
  voiceDisabledByAdmin = false,
}: VoiceControlsProps) {
  const [draftText, setDraftText] = useState("");
  const prefersReduced = useReducedMotion();
  const statusInfo = STATUS_META[voiceStatus];
  const eqLevels = useMicEqualizerLevels(
    isMicActive && voiceStatus === "listening" && !voiceDisabledByAdmin,
  );

  const handleSubmitForm = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draftText.trim();
    if (!text || isBusy || !topic) return;
    setDraftText("");
    onSendText(text);
  };

  const canCheckMe =
    Boolean(topic) &&
    !isBusy &&
    (liveTranscript.trim().length > 0 || draftText.trim().length > 0);

  return (
    <div className="shrink-0 border-t border-white/[0.08] bg-[#130D20] px-4 pt-3 pb-4">
      {/* Status Row + Voice Settings */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all duration-300 ${statusInfo.pillClass}`}
          >
            {voiceStatus === "listening" ? (
              <VoiceEqualizer
                levels={eqLevels}
                barColorClass="bg-[#D946EF]"
                heightClass="h-3.5"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${statusInfo.dotClass} ${
                  voiceStatus !== "idle" ? "animate-pulse" : ""
                }`}
              />
            )}
            <span>{statusInfo.label}</span>
          </span>

          <AnimatePresence>
            {silenceCountdownActive && (
              <motion.span
                key="silence-countdown"
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -4 }}
                transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                className="text-[11px] font-medium text-[#F5D0FE]"
              >
                Sending after pause...
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Auto-Respond + Speech Speed Controls */}
        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SNAPPY_SPRING}
            role="switch"
            aria-checked={autoRespond}
            onClick={onToggleAutoRespond}
            title="Automatically submit after a 2.5s pause (6+ words)"
            className={`inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all duration-200 ${
              autoRespond
                ? "border-[#D946EF]/45 bg-[#D946EF]/15 text-white"
                : "border-[#C084FC]/16 bg-[#0D0A14]/65 text-[#9CA3AF] hover:text-white"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full transition-colors ${
                autoRespond ? "bg-[#D946EF]" : "bg-[#414361]"
              }`}
            />
            <span>Auto-Respond</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SNAPPY_SPRING}
            onClick={onToggleSpeechRate}
            aria-label={`AI speech speed ${speechRate}x. Click to toggle.`}
            title="Toggle AI voice speed (1x / 1.15x)"
            className="inline-flex min-h-7 items-center gap-1 rounded-full border border-[#C084FC]/16 bg-[#0D0A14]/65 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#C4B5FD] transition-colors hover:border-[#D946EF]/50 hover:text-white"
          >
            <Gauge className="h-3 w-3 text-[#D946EF]" aria-hidden="true" />
            <span>{speechRate}x</span>
          </motion.button>
        </div>
      </div>

      {/* Primary Voice Action Row */}
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <div className="relative flex flex-1">
          {/* Expanding concentric #D946EF pulse rings while Listening (GPU transform + opacity only) */}
          <AnimatePresence>
            {isMicActive && !voiceDisabledByAdmin && !prefersReduced && (
              <>
                <motion.span
                  key="mic-ring-1"
                  aria-hidden="true"
                  initial={{ scale: 1, opacity: 0.52 }}
                  animate={{ scale: 1.07, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 1.45,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                  className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#D946EF]"
                />
                <motion.span
                  key="mic-ring-2"
                  aria-hidden="true"
                  initial={{ scale: 1, opacity: 0.42 }}
                  animate={{ scale: 1.11, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 1.45,
                    delay: 0.72,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                  className="pointer-events-none absolute inset-0 rounded-xl border border-[#D946EF]/80"
                />
              </>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            whileTap={!topic || isBusy || voiceDisabledByAdmin ? undefined : { scale: 0.98 }}
            transition={SNAPPY_SPRING}
            disabled={!topic || isBusy || voiceDisabledByAdmin}
            onClick={onToggleMic}
            aria-pressed={isMicActive}
            className={`relative z-10 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${
              isMicActive
                ? "bg-gradient-to-r from-[#7C3AED] to-[#D946EF] text-white"
                : "border border-white/[0.08] bg-[#1a1229] text-[#F8FAFC] hover:border-purple-400/35 hover:bg-[#1E1833]"
            }`}
          >
            {voiceDisabledByAdmin ? (
              <>
                <MicOff className="h-4 w-4" aria-hidden="true" />
                <span>Voice Mode Paused by Admin</span>
              </>
            ) : isMicActive ? (
              <>
                <VoiceEqualizer
                  levels={eqLevels}
                  barColorClass="bg-white"
                  heightClass="h-4"
                />
                <span>Stop Mic</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>
                  {topic ? "Start Voice Teaching" : "Choose a Topic First"}
                </span>
              </>
            )}
          </motion.button>
        </div>

        {/* Manual Check Me button */}
        <motion.button
          type="button"
          whileTap={canCheckMe ? { scale: 0.96 } : undefined}
          transition={SNAPPY_SPRING}
          disabled={!canCheckMe}
          onClick={() => {
            if (draftText.trim()) {
              const txt = draftText.trim();
              setDraftText("");
              onSendText(txt);
            } else {
              onManualCheckMe();
            }
          }}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border border-[#C084FC]/28 bg-[#414361]/40 px-3.5 py-2 text-xs font-semibold text-[#E9D5FF] transition-all duration-200 hover:border-[#D946EF]/65 hover:bg-[#7C3AED]/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCircle2 className="h-4 w-4 text-[#D946EF]" aria-hidden="true" />
          <span>Check Me</span>
        </motion.button>

        {/* Stop AI Speaking Cut-In Button */}
        <AnimatePresence>
          {isAiSpeaking && (
            <motion.button
              key="stop-ai-speaking"
              type="button"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              whileTap={{ scale: 0.95 }}
              transition={SNAPPY_SPRING}
              onClick={onStopAiSpeaking}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-2xl border border-[#D946EF]/60 bg-[#5F0099]/55 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#7C3AED]/65"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Stop AI Speaking</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Non-blocking SpeechRecognition compatibility notice */}
      {!isSpeechSupported && (
        <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-[#C084FC]/16 bg-[#0D0A14]/70 px-3 py-2 text-[11px] text-[#9CA3AF]">
          <Info
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4B5FD]"
            aria-hidden="true"
          />
          <p>
            Live browser voice input isn&apos;t supported in this browser. Use
            Chrome or Edge for microphone mode — typing below works 100%.
          </p>
        </div>
      )}

      {/* Always-available Fallback Text Input */}
      <form onSubmit={handleSubmitForm} className="flex items-center gap-2">
        <label htmlFor="feynman-explanation-input" className="visually-hidden">
          Type your explanation
        </label>
        <input
          id="feynman-explanation-input"
          type="text"
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          disabled={!topic || isBusy}
          placeholder={
            topic
              ? `Explain "${topic}" simply, or answer the follow-up...`
              : "Pick a topic to start teaching..."
          }
          className="min-h-10 flex-1 rounded-2xl border border-[#C084FC]/18 bg-[#0D0A14]/80 px-3.5 py-2 text-sm text-white placeholder:text-[#9CA3AF] transition-all duration-200 focus:border-[#D946EF] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
        <motion.button
          type="submit"
          whileTap={!topic || isBusy || !draftText.trim() ? undefined : { scale: 0.95 }}
          transition={SNAPPY_SPRING}
          disabled={!topic || isBusy || !draftText.trim()}
          aria-label="Send explanation"
          className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#D946EF] px-4 py-2 text-xs font-semibold text-white transition-all duration-200 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Send</span>
        </motion.button>
      </form>
    </div>
  );
}
